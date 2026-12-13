const { today } = require('./ledger');
const cache = new Map();
const commodities = {
  XAGTRYG: ['SI=F', 31.1035], XAUTRYG: ['GC=F', 31.1035], XPTTRYG: ['PL=F', 31.1035], XPDTRYG: ['PA=F', 31.1035],
  XAGTRY: ['SI=F', 1], XAUTRY: ['GC=F', 1], XPTTRY: ['PL=F', 1], XPDTRY: ['PA=F', 1],
};
async function yahooChart(symbol, params) {
  if (!/^[A-Z0-9.^=\-]{1,25}$/.test(symbol)) throw new Error('Geçersiz fiyat sembolü.');
  const query = new URLSearchParams(params).toString();
  const key = `${symbol}?${query}`;
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return cached.value;
  const response = await fetch(`https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?${query}`, {
    headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`${symbol} fiyat kaynağına erişilemedi (${response.status}).`);
  const data = await response.json();
  if (!data.chart?.result?.[0]) throw new Error(`${symbol} için fiyat verisi bulunamadı.`);
  if (cache.size >= 300) cache.delete(cache.keys().next().value);
  cache.set(key, { value: data, expires: Date.now() + 60000 });
  return data;
}
const localDate = stamp => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(stamp * 1000));
async function history(symbol, start) {
  const period1 = Math.floor(Date.parse(start) / 1000) - 10 * 86400;
  const json = await yahooChart(symbol, { period1, period2: Math.floor(Date.now() / 1000) + 86400, interval: '1d', events: 'splits' });
  const result = json.chart.result[0];
  const closes = result.indicators?.quote?.[0]?.close || [];
  return {
    prices: (result.timestamp || []).map((stamp, i) => ({ date: localDate(stamp), price: closes[i] })).filter(p => Number.isFinite(p.price) && p.price > 0),
    splits: Object.values(result.events?.splits || {}).map(s => localDate(s.date)),
  };
}
function priceAt(prices, date) {
  // Carry a prior close across weekends, but never backfill with a future quote.
  let left = 0, right = prices.length - 1, p;
  while (left <= right) {
    const middle = Math.floor((left + right) / 2);
    if (prices[middle].date <= date) { p = prices[middle]; left = middle + 1; }
    else right = middle - 1;
  }
  return p && Date.parse(date) - Date.parse(p.date) <= 7 * 86400000 ? p.price : null;
}
function buildPerformance(transactions, histories, end = today()) {
  if (!transactions.length) return [];
  const ordered = [...transactions].sort((a, b) => a.date.localeCompare(b.date) || a.sequence - b.sequence);
  const dates = new Set([end, ...ordered.map(t => t.date)]);
  Object.values(histories).forEach(h => h.prices.forEach(p => { if (p.date >= ordered[0].date && p.date <= end) dates.add(p.date); }));
  const quantities = new Map();
  let netInvested = 0;
  let index = 0;
  return [...dates].sort().map(date => {
    while (index < ordered.length && ordered[index].date <= date) {
      const t = ordered[index++];
      const sign = t.type === 'sell' ? -1 : 1;
      const previous = quantities.get(t.symbol) || 0;
      const remaining = previous + sign * t.quantity;
      const tolerance = Math.max(previous, t.quantity) * Number.EPSILON * 8;
      quantities.set(t.symbol, Math.abs(remaining) <= tolerance ? 0 : remaining);
      netInvested += sign * t.quantity * t.price + t.fee;
    }
    let value = 0;
    const missing = [];
    for (const [symbol, quantity] of quantities) {
      if (quantity <= 0) continue;
      const price = priceAt(histories[symbol]?.prices || [], date);
      if (price === null) missing.push(symbol);
      else value += quantity * price;
    }
    return { date, value: missing.length ? null : value, netInvested, pnl: missing.length ? null : value - netInvested, missing };
  });
}
async function performance(transactions) {
  if (!transactions.length) return { points: [], warnings: [] };
  const start = transactions[0].date;
  const histories = {};
  const warnings = [];
  const symbols = [...new Set(transactions.map(t => t.symbol))];
  const deadline = Date.now() + 120000;
  let next = 0;
  async function worker() {
    while (next < symbols.length) {
      const symbol = symbols[next++];
    try {
      if (Date.now() > deadline) throw new Error(`${symbol}: fiyat isteği zaman sınırına ulaştı; yenilemeyi tekrar deneyin.`);
      const def = commodities[symbol];
      if (def) {
        const metal = await history(def[0], start);
        const fx = await history('USDTRY=X', start);
        histories[symbol] = { prices: metal.prices.map(p => ({ date: p.date, price: p.price * (priceAt(fx.prices, p.date) || NaN) / def[1] })).filter(p => Number.isFinite(p.price)), splits: [] };
      } else {
        const h = await history(`${symbol}.IS`, start);
        if (h.splits.some(date => date >= transactions.find(t => t.symbol === symbol).date)) {
          warnings.push(`${symbol}: bölünme/sermaye işlemi bulundu. Otomatik düzeltme desteklenmediğinden bu sembolün tarihsel değeri gösterilmedi.`);
          histories[symbol] = { prices: [], splits: h.splits };
        } else histories[symbol] = h;
      }
    } catch (error) {
      warnings.push(error.message);
      histories[symbol] = { prices: [], splits: [] };
    }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, symbols.length) }, worker));
  return { points: buildPerformance(transactions, histories), warnings };
}
module.exports = { yahooChart, performance, buildPerformance };
