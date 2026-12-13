const { test } = require('node:test');
const assert = require('node:assert/strict');
const Database = require('better-sqlite3');
const { createLedger, summarize, validateTrade, today } = require('./ledger');
const { buildPerformance } = require('./market');
const trade = (overrides = {}) => ({ symbol: 'THYAO', type: 'buy', date: '2026-01-05', quantity: 10, price: 100, fee: 10, ...overrides });
function setup(t, holdings = []) {
  const db = new Database(':memory:');
  t.after(() => db.close());
  db.exec('CREATE TABLE users(id INTEGER PRIMARY KEY); INSERT INTO users VALUES(1),(2); CREATE TABLE user_data(user_id INTEGER,data_key TEXT,data_value TEXT,PRIMARY KEY(user_id,data_key));');
  db.prepare('INSERT INTO user_data VALUES(?,?,?)').run(1, 'holdings', JSON.stringify(holdings));
  return { db, ledger: createLedger(db) };
}
test('migration preserves duplicate holdings and original JSON, exactly once', t => {
  const old = [{ symbol: 'THYAO', quantity: 10, avgBuyPrice: 100 }, { symbol: 'THYAO', quantity: 10, avgBuyPrice: 200 }];
  const { db, ledger } = setup(t, old);
  const result = ledger.get(1);
  assert.equal(result.holdings.length, 1);
  assert.equal(result.holdings[0].avgBuyPrice, 150);
  assert.equal(result.transactions[0].type, 'opening');
  assert.equal(result.transactions[0].date, today());
  assert.equal(ledger.get(1).transactions.length, 2);
  assert.equal(db.prepare('SELECT data_value FROM user_data').get().data_value, JSON.stringify(old));
  assert.equal(db.prepare('SELECT original_json FROM portfolio_migrations').get().original_json, JSON.stringify(old));
});
test('bad legacy data rolls back the entire migration', t => {
  const { db, ledger } = setup(t, [{ symbol: 'THYAO', quantity: 10, avgBuyPrice: 100 }, { symbol: 'BAD', quantity: -1, avgBuyPrice: 2 }]);
  assert.throws(() => ledger.get(1));
  assert.equal(db.prepare('SELECT count(*) AS n FROM portfolio_transactions').get().n, 0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM portfolio_migrations').get().n, 0);
});
test('weighted average and partial sale include both commissions', t => {
  const { ledger } = setup(t);
  const result = ledger.append(1, [trade(), trade({ price: 200 }), trade({ type: 'sell', quantity: 5, price: 180, fee: 5 })]);
  assert.equal(result.holdings[0].quantity, 15);
  assert.equal(result.holdings[0].avgBuyPrice, 151);
  assert.equal(result.realizedPnl, 140);
  assert.equal(result.netInvested, 2125);
});
test('oversell and bad batch are atomic; backdated sell cannot borrow future holdings', t => {
  const { ledger } = setup(t);
  assert.throws(() => ledger.append(1, [trade(), trade({ type: 'sell', quantity: 11 })]), /fazla satış/);
  assert.equal(ledger.get(1).transactions.length, 0);
  ledger.append(1, [trade()]);
  assert.throws(() => ledger.append(1, [trade({ type: 'sell', date: '2026-01-04' })]));
  assert.equal(ledger.get(1).transactions.length, 1);
});
test('delete/edit replay later trades and enforce account isolation', t => {
  const { ledger } = setup(t);
  const state = ledger.append(1, [trade(), trade({ type: 'sell', quantity: 5 })]);
  const buy = state.transactions[0];
  assert.throws(() => ledger.remove(1, buy.id));
  assert.throws(() => ledger.update(1, buy.id, trade({ quantity: 2 })));
  assert.throws(() => ledger.remove(2, buy.id), /bulunamadı/);
  assert.equal(ledger.get(2).transactions.length, 0);
  assert.equal(ledger.update(1, buy.id, trade({ price: 90 })).holdings[0].avgBuyPrice, 91);
});
test('CSV re-import is idempotent and preserves legitimate same-file duplicate trades', t => {
  const { ledger } = setup(t);
  const batch = [trade(), trade(), trade({ type: 'sell', quantity: 5 })];
  assert.equal(ledger.append(1, batch, true).transactions.length, 3);
  assert.equal(ledger.append(1, batch, true).transactions.length, 3);
  assert.equal(ledger.append(1, [trade({ type: 'opening' })], true).transactions.length, 4);
});
test('full sale leaves no holding; repurchase has a new average cost', () => {
  const result = summarize([trade({ sequence: 1 }), trade({ sequence: 2, type: 'sell' }), trade({ sequence: 3, quantity: 2, price: 50, fee: 0 })]);
  assert.equal(result.holdings[0].avgBuyPrice, 50);
  assert.equal(result.realizedPnl, -20);
});
test('fractional quantities cannot sell from zero or silently lose a small remainder', () => {
  assert.throws(() => summarize([trade({ type: 'sell', quantity: 1e-9, sequence: 1 })]));
  const state = summarize([trade({ quantity: 2e-9, sequence: 1 }), trade({ quantity: 1e-9, type: 'sell', sequence: 2 })]);
  assert.equal(state.holdings[0].quantity, 1e-9);
  const closed = summarize([trade({ quantity: 0.1, sequence: 1 }), trade({ quantity: 0.2, sequence: 2 }), trade({ quantity: 0.3, type: 'sell', sequence: 3 })]);
  assert.equal(closed.holdings.length, 0);
});
test('reject invalid numeric values and impossible/future dates', () => {
  for (const patch of [{ price: Infinity }, { quantity: NaN }, { fee: -1 }, { date: '2026-02-30' }, { date: '2999-01-01' }, { symbol: '=CMD' }]) assert.throws(() => validateTrade(trade(patch)));
});
test('performance excludes fresh capital and includes sale proceeds and fees', () => {
  const ts = [trade({ sequence: 1 }), trade({ sequence: 2, date: '2026-01-06', quantity: 10 }), trade({ sequence: 3, date: '2026-01-07', type: 'sell', quantity: 5, price: 120, fee: 5 })];
  const points = buildPerformance(ts, { THYAO: { prices: [{ date: '2026-01-05', price: 100 }, { date: '2026-01-06', price: 100 }, { date: '2026-01-07', price: 120 }] } }, '2026-01-07');
  assert.equal(points[0].pnl, -10);
  assert.equal(points[1].pnl, -20);
  assert.equal(points[2].pnl, 375);
});
test('missing history is never zero or filled with future prices', () => {
  const points = buildPerformance([trade({ sequence: 1 })], { THYAO: { prices: [{ date: '2026-01-06', price: 100 }] } }, '2026-01-20');
  assert.equal(points[0].pnl, null);
  assert.equal(points.at(-1).pnl, null);
  assert.deepEqual(points[0].missing, ['THYAO']);
});
test('fully sold portfolio still has realized performance without market data', () => {
  const points = buildPerformance([trade({ sequence: 1 }), trade({ sequence: 2, type: 'sell', date: '2026-01-06', price: 120 })], {}, '2026-01-07');
  assert.equal(points.at(-1).value, 0);
  assert.equal(points.at(-1).pnl, 180);
});
