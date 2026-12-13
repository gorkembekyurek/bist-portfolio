const { randomUUID } = require('node:crypto');

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());
function fail(message) { const error = new Error(message); error.status = 400; throw error; }

function validateTrade(input, allowOpening = false) {
  if (!input || typeof input !== 'object') fail('İşlem bilgileri eksik.');
  const symbol = typeof input.symbol === 'string' ? input.symbol.trim().toUpperCase() : '';
  if (!/^[A-Z0-9]{2,12}$/.test(symbol)) fail('Geçerli bir sembol girin.');
  if (!['buy', 'sell', ...(allowOpening ? ['opening'] : [])].includes(input.type)) fail('İşlem türü geçersiz.');
  const date = input.date;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || date > today() || date < '1990-01-01') fail('Geçerli, gelecekte olmayan bir işlem tarihi girin.');
  for (const key of ['quantity', 'price', 'fee']) {
    if (typeof input[key] !== 'number' || !Number.isFinite(input[key]) || input[key] < 0 || input[key] > 1e12 || (key !== 'fee' && input[key] === 0)) fail('Adet ve fiyat pozitif, komisyon sıfır veya pozitif olmalıdır.');
  }
  if (input.quantity * input.price > 1e15) fail('İşlem tutarı çok büyük.');
  if (input.type === 'sell' && input.fee > input.quantity * input.price) fail('Komisyon satış tutarından büyük olamaz.');
  return { symbol, type: input.type, date, quantity: input.quantity, price: input.price, fee: input.fee };
}

function summarize(trades) {
  const positions = new Map();
  let realizedPnl = 0;
  let netInvested = 0;
  const ordered = [...trades].sort((a, b) => a.date.localeCompare(b.date) || a.sequence - b.sequence);
  const transactions = ordered.map(t => {
    const p = positions.get(t.symbol) || { id: t.symbol, symbol: t.symbol, quantity: 0, cost: 0 };
    let realized = 0;
    if (t.type === 'sell') {
      const tolerance = Math.max(p.quantity, t.quantity) * Number.EPSILON * 8;
      if (p.quantity <= 0 || t.quantity - p.quantity > tolerance) fail(`${t.date}: ${t.symbol} için eldeki adetten fazla satış yapılamaz (mevcut: ${p.quantity}).`);
      const removedCost = p.quantity ? p.cost * t.quantity / p.quantity : 0;
      realized = t.quantity * t.price - t.fee - removedCost;
      p.quantity -= t.quantity;
      p.cost -= removedCost;
      netInvested -= t.quantity * t.price - t.fee;
      realizedPnl += realized;
      if (Math.abs(p.quantity) <= tolerance) { p.quantity = 0; p.cost = 0; }
    } else {
      p.quantity += t.quantity;
      p.cost += t.quantity * t.price + t.fee;
      netInvested += t.quantity * t.price + t.fee;
    }
    positions.set(t.symbol, p);
    return { ...t, realizedPnl: realized };
  });
  return {
    holdings: [...positions.values()].filter(p => p.quantity > 0).map(p => ({ id: p.id, symbol: p.symbol, quantity: p.quantity, avgBuyPrice: p.cost / p.quantity })),
    transactions, realizedPnl, netInvested,
  };
}

function createLedger(db) {
  db.pragma('foreign_keys = ON');
  db.transaction(() => {
    db.exec("CREATE TABLE IF NOT EXISTS portfolios (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id), name TEXT NOT NULL DEFAULT 'Portföyüm', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(id,user_id));");
    for (const u of db.prepare('SELECT id FROM users').all()) db.prepare('INSERT OR IGNORE INTO portfolios(id,user_id) VALUES(?,?)').run(randomUUID(),u.id);
    db.exec("CREATE TABLE IF NOT EXISTS portfolio_migrations (user_id INTEGER PRIMARY KEY, migrated_at TEXT NOT NULL, original_json TEXT NOT NULL);");
    const old = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='portfolio_transactions'").get();
    const upgrade = old && !db.prepare('PRAGMA table_info(portfolio_transactions)').all().some(c => c.name === 'portfolio_id');
    if (!old || upgrade) {
      db.exec("CREATE TABLE portfolio_transactions_v2 (sequence INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,user_id INTEGER NOT NULL REFERENCES users(id),portfolio_id TEXT NOT NULL,symbol TEXT NOT NULL,type TEXT NOT NULL CHECK(type IN ('buy','sell','opening')),date TEXT NOT NULL,quantity REAL NOT NULL CHECK(quantity>0),price REAL NOT NULL CHECK(price>0),fee REAL NOT NULL CHECK(fee>=0),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(portfolio_id,user_id) REFERENCES portfolios(id,user_id));");
      if (upgrade) {
        db.exec('INSERT INTO portfolio_transactions_v2 SELECT t.sequence,t.id,t.user_id,p.id,t.symbol,t.type,t.date,t.quantity,t.price,t.fee,t.created_at FROM portfolio_transactions t JOIN portfolios p ON p.user_id=t.user_id');
        const before = db.prepare('SELECT count(*) AS n FROM portfolio_transactions').get().n;
        if (before !== db.prepare('SELECT count(*) AS n FROM portfolio_transactions_v2').get().n) throw new Error('İşlem taşıma sayısı uyuşmuyor.');
        db.exec('DROP TABLE portfolio_transactions');
      }
      db.exec('ALTER TABLE portfolio_transactions_v2 RENAME TO portfolio_transactions');
    }
    db.exec("CREATE INDEX IF NOT EXISTS portfolio_transactions_user ON portfolio_transactions(user_id,date,sequence); CREATE INDEX IF NOT EXISTS portfolio_transactions_symbol ON portfolio_transactions(user_id,symbol,date,sequence); CREATE TABLE IF NOT EXISTS portfolio_positions (portfolio_id TEXT NOT NULL REFERENCES portfolios(id),symbol TEXT NOT NULL,quantity REAL NOT NULL,cost REAL NOT NULL,realized_pnl REAL NOT NULL,net_invested REAL NOT NULL,PRIMARY KEY(portfolio_id,symbol)); CREATE TABLE IF NOT EXISTS model_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);");
    if (!db.prepare("SELECT 1 FROM model_migrations WHERE name='positions_v2'").get()) {
      for (const p of db.prepare('SELECT id,user_id FROM portfolios').all()) {
        const trades = db.prepare('SELECT * FROM portfolio_transactions WHERE user_id=? ORDER BY date,sequence').all(p.user_id);
        for (const symbol of new Set(trades.map(t => t.symbol))) savePosition(p.id,symbol,summarize(trades.filter(t => t.symbol === symbol)));
      }
      db.prepare('INSERT INTO model_migrations(name) VALUES(?)').run('positions_v2');
    }
  })();
  function ensurePortfolio(userId) {
    const existing=db.prepare('SELECT id,name,created_at AS createdAt FROM portfolios WHERE user_id=?').get(userId);
    if(existing)return existing;
    db.prepare('INSERT INTO portfolios(id,user_id) VALUES(?,?)').run(randomUUID(),userId);
    return db.prepare('SELECT id,name,created_at AS createdAt FROM portfolios WHERE user_id=?').get(userId);
  }
  function savePosition(portfolioId, symbol, state) {
    const h = state.holdings[0];
    db.prepare('INSERT INTO portfolio_positions VALUES(?,?,?,?,?,?) ON CONFLICT(portfolio_id,symbol) DO UPDATE SET quantity=excluded.quantity,cost=excluded.cost,realized_pnl=excluded.realized_pnl,net_invested=excluded.net_invested').run(portfolioId,symbol,h?.quantity || 0,h ? h.quantity*h.avgBuyPrice : 0,state.realizedPnl,state.netInvested);
  }
  const fields = 'id,sequence,symbol,type,date,quantity,price,fee';
  const read = userId => db.prepare('SELECT '+fields+' FROM portfolio_transactions WHERE user_id=? ORDER BY date,sequence').all(userId);
  const readSymbol = (userId,symbol) => db.prepare('SELECT '+fields+' FROM portfolio_transactions WHERE user_id=? AND symbol=? ORDER BY date,sequence').all(userId,symbol);
  const refreshSymbol = (userId,symbol) => savePosition(ensurePortfolio(userId).id,symbol,summarize(readSymbol(userId,symbol)));
  const insert = db.prepare('INSERT INTO portfolio_transactions(id,user_id,portfolio_id,symbol,type,date,quantity,price,fee) VALUES(?,?,?,?,?,?,?,?,?)');
  const put = (userId,t) => { const id=randomUUID(); insert.run(id,userId,ensurePortfolio(userId).id,t.symbol,t.type,t.date,t.quantity,t.price,t.fee); return id; };
  const migrate = db.transaction(userId => {
    ensurePortfolio(userId);
    if (db.prepare('SELECT 1 FROM portfolio_migrations WHERE user_id=?').get(userId)) return;
    const raw = db.prepare("SELECT data_value FROM user_data WHERE user_id=? AND data_key='holdings'").get(userId)?.data_value || '[]';
    const old = JSON.parse(raw);
    if (!Array.isArray(old)) fail('Eski portföy verisi geçersiz; taşıma durduruldu.');
    for (const h of old) put(userId,validateTrade({symbol:h.symbol,type:'opening',date:today(),quantity:h.quantity,price:h.avgBuyPrice,fee:0},true));
    for (const symbol of new Set(old.map(h => h.symbol))) refreshSymbol(userId,symbol);
    db.prepare('INSERT INTO portfolio_migrations VALUES(?,?,?)').run(userId,today(),raw);
  });
  const get = userId => { migrate(userId); return { ...summarize(read(userId)), portfolio:ensurePortfolio(userId) }; };
  const positions = userId => {
    migrate(userId);
    return db.prepare('SELECT symbol AS id,symbol,quantity,cost/quantity AS avgBuyPrice FROM portfolio_positions WHERE portfolio_id=? AND quantity>0 ORDER BY symbol').all(ensurePortfolio(userId).id);
  };
  const getTransaction = (userId,id) => {
    migrate(userId);
    const row=db.prepare('SELECT '+fields+' FROM portfolio_transactions WHERE user_id=? AND id=?').get(userId,id);
    if (!row) { const e=new Error('İşlem bulunamadı.'); e.status=404; throw e; }
    return row;
  };
  const append = db.transaction((userId,inputs,importing=false,recordsOnly=false) => {
    migrate(userId);
    if (!Array.isArray(inputs) || !inputs.length || inputs.length>2000) fail('Bir seferde 1–2000 işlem eklenebilir.');
    let trades=inputs.map(t => validateTrade(t,importing));
    const symbols=new Set(trades.map(t => t.symbol));
    if (importing) {
      const key=t => [t.date,t.symbol,t.type,t.quantity,t.price,t.fee].join('|');
      const counts=new Map();
      for (const symbol of symbols) readSymbol(userId,symbol).forEach(t => counts.set(key(t),(counts.get(key(t))||0)+1));
      trades=trades.filter(t => {const count=counts.get(key(t))||0; if(!count)return true;counts.set(key(t),count-1);return false;});
    }
    const ids=trades.map(t => put(userId,t));
    for (const symbol of new Set(trades.map(t => t.symbol))) refreshSymbol(userId,symbol);
    return recordsOnly ? { transactions:ids.map(id => getTransaction(userId,id)), imported:ids.length, skipped:inputs.length-ids.length } : get(userId);
  });
  const remove = db.transaction((userId,id,recordsOnly=false) => {
    const old=getTransaction(userId,id);
    db.prepare('DELETE FROM portfolio_transactions WHERE user_id=? AND id=?').run(userId,id);
    refreshSymbol(userId,old.symbol);
    return recordsOnly ? {id,deleted:true} : get(userId);
  });
  const update = db.transaction((userId,id,input,recordsOnly=false) => {
    const old=getTransaction(userId,id);
    if (old.type==='opening' && input?.type!=='opening') fail('Açılış kaydının türü değiştirilemez.');
    const trade=validateTrade(input,old.type==='opening');
    db.prepare('UPDATE portfolio_transactions SET symbol=?,type=?,date=?,quantity=?,price=?,fee=? WHERE user_id=? AND id=?').run(trade.symbol,trade.type,trade.date,trade.quantity,trade.price,trade.fee,userId,id);
    for (const symbol of new Set([old.symbol,trade.symbol])) refreshSymbol(userId,symbol);
    return recordsOnly ? getTransaction(userId,id) : get(userId);
  });
  const portfolio = userId => { migrate(userId); return ensurePortfolio(userId); };
  const renamePortfolio=(userId,id,name) => {
    if (typeof name!=='string' || !name.trim() || name.trim().length>100) fail('Portföy adı 1–100 karakter olmalıdır.');
    const result=db.prepare('UPDATE portfolios SET name=? WHERE user_id=? AND id=?').run(name.trim(),userId,id);
    if(!result.changes){const e=new Error('Portföy bulunamadı.');e.status=404;throw e;}
    return ensurePortfolio(userId);
  };
  return {get,append,remove,update,positions,getTransaction,portfolio,renamePortfolio};
}
module.exports = { createLedger, summarize, validateTrade, today };
