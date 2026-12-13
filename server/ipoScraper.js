const YAHOO_BASE = 'https://query2.finance.yahoo.com';

const STATIC_CODES = new Set([
  'DSTKF','KLYPV','BALSU','BULGS','SERNT','AKFIS','BIGEN','ENDAE','MOPAS','ARMGD',
  'EGEGY','VSNMD','GLRMK','DOFRB','ECOGR','MARMR','VAKFA','PAHOL','ZERGY',
  'EMPAE','MEYSU','ARFYE','ZGYO','FRMPL','UCAYM','NETCD','AKHAN','ATATR','BESTE',
  'XAGTRYG','XAUTRYG','XPTTRYG','XPDTRYG','GLDTR','SLVTR',
  'THYAO','GARAN','AKBNK','SISE','EREGL','KCHOL','ASELS','BIMAS','TUPRS','SAHOL',
  'PGSUS','TCELL','TOASO','YKBNK','HALKB','VAKBN','SASA','FROTO','TAVHL','EKGYO',
  'KOZAL','KOZAA','PETKM','TTKOM','ARCLK','MGROS','DOHOL','VESTL','KRDMD','ENKAI',
]);

/**
 * Primary source: BigPara (Hürriyet) public API — returns all BIST stocks as JSON.
 */
async function fetchFromBigPara() {
  const res = await fetch('https://bigpara.hurriyet.com.tr/api/v1/hisse/list', {
    signal: AbortSignal.timeout(15000),
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json',
    },
  });

  if (!res.ok) throw new Error(`BigPara responded with ${res.status}`);
  const json = await res.json();

  if (!json.data || !Array.isArray(json.data)) {
    throw new Error('BigPara: unexpected response format');
  }

  return json.data
    .filter((item) => item.kod && item.tip === 'Hisse')
    .map((item) => ({
      code: item.kod.trim().toUpperCase(),
      name: titleCase(item.ad || ''),
    }));
}

function titleCase(str) {
  return str
    .toLowerCase()
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Validate that a symbol actually trades on BIST via Yahoo Finance.
 * Returns true if valid, false otherwise.
 */
async function validateViaYahoo(code) {
  try {
    const url = `${YAHOO_BASE}/v8/finance/chart/${code}.IS?range=5d&interval=1d`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return false;

    const json = await res.json();
    const result = json.chart?.result?.[0];
    return !!(result?.meta?.regularMarketPrice);
  } catch {
    return false;
  }
}

/**
 * Main scan: fetch current BIST symbols, compare with baseline, discover new IPOs.
 */
async function scanIPOs(db) {
  const tag = '[IPO Scanner]';
  console.log(`${tag} Tarama başlatılıyor...`);

  let allSymbols = [];

  try {
    allSymbols = await fetchFromBigPara();
    console.log(`${tag} BigPara'dan ${allSymbols.length} hisse alındı.`);
  } catch (err) {
    console.error(`${tag} BigPara hatası: ${err.message}`);
    db.prepare("INSERT INTO ipo_scan_log (status, new_count) VALUES (?, ?)").run('error: ' + err.message, 0);
    return { newCount: 0, error: err.message };
  }

  if (allSymbols.length === 0) {
    console.log(`${tag} Hiç sembol bulunamadı.`);
    db.prepare("INSERT INTO ipo_scan_log (status, new_count) VALUES (?, ?)").run('empty', 0);
    return { newCount: 0 };
  }

  // First-run: populate baseline without flagging anything as new
  const baselineCount = db.prepare('SELECT COUNT(*) as cnt FROM known_bist_symbols').get().cnt;

  if (baselineCount === 0) {
    console.log(`${tag} İlk çalıştırma — temel sembol listesi oluşturuluyor...`);

    const insert = db.prepare('INSERT OR IGNORE INTO known_bist_symbols (code, name) VALUES (?, ?)');
    const tx = db.transaction((items) => {
      for (const s of items) insert.run(s.code, s.name);
      for (const code of STATIC_CODES) insert.run(code, '');
    });
    tx(allSymbols);

    console.log(`${tag} Temel liste oluşturuldu (${allSymbols.length} sembol).`);
    db.prepare("INSERT INTO ipo_scan_log (status, new_count) VALUES (?, ?)").run('baseline_created', 0);
    return { newCount: 0, baseline: true };
  }

  // Compare with known symbols
  const knownCodes = new Set(
    db.prepare('SELECT code FROM known_bist_symbols').all().map((r) => r.code)
  );

  const newSymbols = allSymbols.filter(
    (s) => !knownCodes.has(s.code) && !STATIC_CODES.has(s.code)
  );

  if (newSymbols.length === 0) {
    console.log(`${tag} Yeni halka arz bulunamadı.`);
    db.prepare("INSERT INTO ipo_scan_log (status, new_count) VALUES (?, ?)").run('ok', 0);
    return { newCount: 0 };
  }

  console.log(`${tag} ${newSymbols.length} potansiyel yeni halka arz bulundu. Doğrulanıyor...`);

  const insertKnown = db.prepare('INSERT OR IGNORE INTO known_bist_symbols (code, name) VALUES (?, ?)');
  const insertIPO = db.prepare('INSERT OR IGNORE INTO dynamic_ipo_symbols (code, name, ipo_price) VALUES (?, ?, ?)');

  let confirmedCount = 0;

  for (const sym of newSymbols) {


    const valid = await validateViaYahoo(sym.code);
    if (valid) {
      const ipoPrice = null; // İlk açılış fiyatı, doğrulanmış halka arz fiyatı değildir.
      insertKnown.run(sym.code, sym.name);
      insertIPO.run(sym.code, sym.name || sym.code, ipoPrice);
      confirmedCount++;
      console.log(`${tag} ✓ Yeni halka arz: ${sym.code} (${sym.name}) — Halka arz fiyatı: ${ipoPrice ?? 'bilinmiyor'}`);
    }

    await sleep(300);
  }

  console.log(`${tag} Tarama tamamlandı: ${confirmedCount} yeni halka arz eklendi.`);
  db.prepare("INSERT INTO ipo_scan_log (status, new_count) VALUES (?, ?)").run('ok', confirmedCount);

  return { newCount: confirmedCount };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { scanIPOs };

