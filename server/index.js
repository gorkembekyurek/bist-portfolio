const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const { createLedger } = require('./ledger');
const { createRecords } = require('./records');
const { yahooChart, performance } = require('./market');
const cron = require('node-cron');
const { OAuth2Client } = require('google-auth-library');
const { scanIPOs } = require('./ipoScraper');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const app = express();
const PORT = Number(process.env.PORT || 3001);
function getSecret() {
  if (process.env.JWT_SECRET?.length >= 32) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET en az 32 karakter olmalıdır.');
  const file = path.join(__dirname, '.jwt-secret');
  if (!fs.existsSync(file)) fs.writeFileSync(file, randomBytes(48).toString('hex'), { mode: 0o600, flag: 'wx' });
  return fs.readFileSync(file, 'utf8').trim();
}
const JWT_SECRET = getSecret();
const GOOGLE_CLIENT_ID = process.env.VITE_GOOGLE_CLIENT_ID || '';

const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);

app.use(cors({ origin: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:8100,capacitor://localhost,http://localhost').split(',') }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/auth', (req, res, next) => {
  for (const key of ['email', 'firstName', 'lastName', 'password', 'currentPassword', 'newPassword', 'credential']) {
    if (req.body?.[key] !== undefined && (typeof req.body[key] !== 'string' || req.body[key].length > 10000)) return res.status(400).json({ error: 'Geçersiz hesap bilgileri.' });
  }
  next();
});
const attempts = new Map();
app.use('/api/auth', (req, res, next) => {
  if (req.method !== 'POST') return next();
  const now = Date.now();
  for (const [key, value] of attempts) if (value.until < now) attempts.delete(key);
  const record = attempts.get(req.ip) || { count: 0, until: now + 15 * 60000 };
  attempts.set(req.ip, record);
  if (++record.count > 40) return res.status(429).json({ error: 'Çok fazla giriş denemesi. 15 dakika sonra tekrar deneyin.' });
  next();
});

const db = new Database(process.env.DB_PATH || path.join(__dirname, 'portfolio.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    password_hash TEXT,
    google_id TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS user_data (
    user_id INTEGER NOT NULL,
    data_key TEXT NOT NULL,
    data_value TEXT NOT NULL DEFAULT '[]',
    PRIMARY KEY (user_id, data_key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS known_bist_symbols (
    code TEXT PRIMARY KEY,
    name TEXT DEFAULT '',
    first_seen TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS dynamic_ipo_symbols (
    code TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    ipo_price REAL,
    discovered_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS ipo_scan_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scan_date TEXT DEFAULT (datetime('now')),
    status TEXT,
    new_count INTEGER DEFAULT 0
  );
`);
if (!db.prepare('PRAGMA table_info(users)').all().some(c => c.name === 'token_version')) db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0');
const ledger = createLedger(db);
const records = createRecords(db, ledger);
function signUser(user) {
  const row = db.prepare('SELECT token_version FROM users WHERE id = ?').get(user.id);
  return jwt.sign({ ...user, version: row.token_version }, JWT_SECRET, { expiresIn: '7d', algorithm: 'HS256' });
}

function buildUserPayload(row) {
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    hasPassword: !!row.password_hash,
  };
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Giriş yapmanız gerekiyor.' });

  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    const row = db.prepare('SELECT token_version FROM users WHERE id = ?').get(payload.id);
    if (!row || payload.version !== row.token_version) throw new Error('Invalid session');
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Oturum süresi dolmuş. Lütfen tekrar giriş yapın.' });
  }
}

// ─── Auth Routes ─────────────────────────────────────────

app.post('/api/auth/register', (req, res) => {
  const { email, firstName, lastName, password } = req.body;

  if (!email || !firstName || !lastName || !password) {
    return res.status(400).json({ error: 'Tüm alanlar zorunludur.' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: 'Geçerli bir e-posta adresi girin.' });
  }

  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Şifre en az 8 karakter, en fazla 72 UTF-8 bayt olmalıdır.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase().trim());
  if (existing) {
    return res.status(409).json({ error: 'Bu e-posta adresi zaten kayıtlı.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db.prepare(
    'INSERT INTO users (email, first_name, last_name, password_hash) VALUES (?, ?, ?, ?)'
  ).run(email.toLowerCase().trim(), firstName.trim(), lastName.trim(), passwordHash);

  const user = buildUserPayload({
    id: result.lastInsertRowid,
    email: email.toLowerCase().trim(),
    first_name: firstName.trim(),
    last_name: lastName.trim(),
    password_hash: passwordHash,
  });
  const token = signUser(user);

  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'E-posta ve şifre gereklidir.' });
  }

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
  if (!row) {
    return res.status(401).json({ error: 'E-posta veya şifre hatalı.' });
  }

  if (!row.password_hash) {
    return res.status(401).json({ error: 'Bu hesap Google ile oluşturulmuş. Lütfen Google ile giriş yapın.' });
  }

  if (!bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ error: 'E-posta veya şifre hatalı.' });
  }

  const user = buildUserPayload(row);
  const token = signUser(user);

  res.json({ token, user });
});

app.post('/api/auth/google', async (req, res) => {
  const { credential } = req.body;

  if (!credential) {
    return res.status(400).json({ error: 'Google credential gereklidir.' });
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.email || !payload.email_verified) {
      return res.status(400).json({ error: 'Google hesabından e-posta alınamadı.' });
    }

    const googleId = payload.sub;
    const email = payload.email.toLowerCase().trim();
    const firstName = payload.given_name || '';
    const lastName = payload.family_name || '';

    let row = db.prepare('SELECT * FROM users WHERE google_id = ?').get(googleId);

    if (!row) {
      row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

      if (row) {
        return res.status(409).json({ error: 'Bu e-posta ile mevcut bir hesap var. Lütfen hesabınızın mevcut giriş yöntemini kullanın.' });
      } else {
        const result = db.prepare(
          'INSERT INTO users (email, first_name, last_name, google_id) VALUES (?, ?, ?, ?)'
        ).run(email, firstName, lastName, googleId);

        row = {
          id: result.lastInsertRowid,
          email,
          first_name: firstName,
          last_name: lastName,
          password_hash: null,
          google_id: googleId,
        };
      }
    }

    const user = buildUserPayload(row);
    const token = signUser(user);

    res.json({ token, user });
  } catch (err) {
    console.error('Google auth error:', err.message);
    return res.status(401).json({ error: 'Google doğrulaması başarısız oldu.' });
  }
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!row) return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
  res.json({ user: buildUserPayload(row) });
});

app.put('/api/auth/profile', authenticateToken, (req, res) => {
  const { email, firstName, lastName } = req.body;

  if (!email || !firstName || !lastName) {
    return res.status(400).json({ error: 'Tüm alanlar zorunludur.' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: 'Geçerli bir e-posta adresi girin.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email.toLowerCase().trim(), req.user.id);
  if (existing) {
    return res.status(409).json({ error: 'Bu e-posta adresi zaten kullanılıyor.' });
  }

  db.prepare('UPDATE users SET email = ?, first_name = ?, last_name = ? WHERE id = ?').run(
    email.toLowerCase().trim(), firstName.trim(), lastName.trim(), req.user.id
  );

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  const user = buildUserPayload(row);
  const token = signUser(user);

  res.json({ token, user });
});

app.put('/api/auth/password', authenticateToken, (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Mevcut şifre ve yeni şifre zorunludur.' });
  }

  if (newPassword.length < 8 || Buffer.byteLength(newPassword, 'utf8') > 72) {
    return res.status(400).json({ error: 'Yeni şifre en az 8 karakter, en fazla 72 UTF-8 bayt olmalıdır.' });
  }

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!row) return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });

  if (!row.password_hash) {
    return res.status(400).json({ error: 'Google ile giriş yapan hesaplarda şifre değiştirilemez.' });
  }

  if (!bcrypt.compareSync(currentPassword, row.password_hash)) {
    return res.status(401).json({ error: 'Mevcut şifre hatalı.' });
  }

  const newHash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?').run(newHash, req.user.id);

  res.json({ ok: true, token: signUser(buildUserPayload(row)), message: 'Şifre başarıyla değiştirildi.' });
});

app.get('/api/portfolio', authenticateToken, (req, res) => res.json(ledger.get(req.user.id)));
app.post('/api/portfolio/transactions', authenticateToken, (req, res) => res.status(201).json(ledger.append(req.user.id, [req.body])));
app.post('/api/portfolio/import', authenticateToken, (req, res) => res.status(201).json(ledger.append(req.user.id, req.body.transactions, true)));
app.put('/api/portfolio/transactions/:id', authenticateToken, (req, res) => res.json(ledger.update(req.user.id, req.params.id, req.body)));
app.delete('/api/portfolio/transactions/:id', authenticateToken, (req, res) => res.json(ledger.remove(req.user.id, req.params.id)));
app.get('/api/portfolio/performance', authenticateToken, async (req, res, next) => {
  try { res.json(await performance(ledger.get(req.user.id).transactions)); } catch (error) { next(error); }
});
app.get('/api/yahoo/v8/finance/chart/:symbol', authenticateToken, async (req, res) => {
  const range = req.query.range || '5d';
  if (!['5d', '1mo', '3mo', '6mo', '1y'].includes(range) || (req.query.interval && req.query.interval !== '1d')) {
    return res.status(400).json({ error: 'Desteklenmeyen grafik dönemi.' });
  }
  try { res.json(await yahooChart(req.params.symbol, { interval: '1d', range })); }
  catch (error) { res.status(502).json({ error: error.message }); }
});
// Canonical record APIs. Existing clients retain compatibility aliases below.
app.get('/api/portfolios', authenticateToken, (req,res)=>res.json({data:[ledger.portfolio(req.user.id)]}));
app.patch('/api/portfolios/:id', authenticateToken, (req,res)=>res.json(ledger.renamePortfolio(req.user.id,req.params.id,req.body.name)));
app.get('/api/positions', authenticateToken, (req,res)=>res.json({data:ledger.positions(req.user.id)}));
app.get('/api/transactions', authenticateToken, (req,res)=>res.json({data:ledger.get(req.user.id).transactions}));
app.get('/api/transactions/:id', authenticateToken, (req,res)=>res.json(ledger.getTransaction(req.user.id,req.params.id)));
app.post('/api/transactions', authenticateToken, (req,res)=>res.status(201).json(ledger.append(req.user.id,[req.body],false,true).transactions[0]));
app.post('/api/transactions/import', authenticateToken, (req,res)=>res.status(201).json(ledger.append(req.user.id,req.body.transactions,true,true)));
app.put('/api/transactions/:id', authenticateToken, (req,res)=>res.json(ledger.update(req.user.id,req.params.id,req.body,true)));
app.delete('/api/transactions/:id', authenticateToken, (req,res)=>res.json(ledger.remove(req.user.id,req.params.id,true)));
app.get(['/api/alerts','/api/data/alerts'], authenticateToken, (req,res)=>res.json({data:records.list(req.user.id)}));
app.get('/api/alerts/:id', authenticateToken, (req,res)=>res.json(records.get(req.user.id,req.params.id)));
app.post(['/api/alerts','/api/data/alerts/items'], authenticateToken, (req,res)=>res.status(201).json(records.add(req.user.id,req.body)));
app.patch(['/api/alerts/:id','/api/data/alerts/items/:id'], authenticateToken, (req,res)=>res.json(records.update(req.user.id,req.params.id,req.body)));
app.delete(['/api/alerts/:id','/api/data/alerts/items/:id'], authenticateToken, (req,res)=>res.json(records.remove(req.user.id,req.params.id)));
app.post('/api/alerts/:id/fire', authenticateToken, (req,res)=>res.json(records.fire(req.user.id,req.params.id)));
app.get(['/api/watchlist','/api/data/watchlist'], authenticateToken, (req,res)=>res.json({data:records.watchlist(req.user.id)}));
app.post(['/api/watchlist','/api/data/watchlist/items'], authenticateToken, (req,res)=>res.status(201).json(records.watch(req.user.id,req.body.symbol)));
app.delete(['/api/watchlist/:symbol','/api/data/watchlist/items/:symbol'], authenticateToken, (req,res)=>res.json(records.unwatch(req.user.id,req.params.symbol)));
app.get('/api/data/holdings', authenticateToken, (req,res)=>res.json({data:ledger.positions(req.user.id)}));

app.put('/api/data/:key', authenticateToken, (req, res) => {
  res.status(409).json({ error: 'Veriler artık kayıt bazında yönetiliyor. Sayfayı yenileyin.' });
});

// ─── IPO Scanner Routes ──────────────────────────────────

app.get('/api/ipo-symbols', (req, res) => {
  const rows = db.prepare('SELECT code, name, ipo_price, discovered_at FROM dynamic_ipo_symbols ORDER BY discovered_at DESC').all();
  res.json({ data: rows });
});

app.get('/api/ipo-scan-log', authenticateToken, (req, res) => {
  const rows = db.prepare('SELECT * FROM ipo_scan_log ORDER BY scan_date DESC LIMIT 20').all();
  res.json({ data: rows });
});

app.post('/api/ipo-scan', authenticateToken, async (req, res) => {
  try {
    const result = await scanIPOs(db);
    res.json({ ok: true, ...result });
  } catch (err) {
    console.error('Manual IPO scan error:', err.message);
    res.status(500).json({ error: 'Tarama sırasında hata oluştu.' });
  }
});

// ─── Cron: Weekly IPO scan (every Thursday at 23:00) ────

if (process.env.DISABLE_IPO_SCAN !== '1') cron.schedule('0 23 * * 4', async () => {
  console.log('[Cron] Haftalık halka arz taraması başlıyor...');
  try {
    await scanIPOs(db);
  } catch (err) {
    console.error('[Cron] Tarama hatası:', err.message);
  }
}, { timezone: 'Europe/Istanbul' });

// Run initial scan 10 seconds after startup
if (process.env.DISABLE_IPO_SCAN !== '1') setTimeout(async () => {
  console.log('[Startup] İlk halka arz taraması başlıyor...');
  try {
    await scanIPOs(db);
  } catch (err) {
    console.error('[Startup] Tarama hatası:', err.message);
  }
}, 10_000);

// ─── Start ───────────────────────────────────────────────

app.use('/api', (_req, res) => res.status(404).json({ error: 'API adresi bulunamadı.' }));
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', 'dist')));
  app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'dist', 'index.html')));
}
app.use((error, _req, res, _next) => {
  console.error(error.message);
  res.status(error.status || 500).json({ error: error.status ? error.message : 'İşlem tamamlanamadı. Verileriniz değiştirilmedi; tekrar deneyin.' });
});
const listener = app.listen(PORT, process.env.HOST || '127.0.0.1', () => {
  console.log(`BİST Portfolio API running on http://localhost:${listener.address().port}`);
});
