const {test}=require('node:test');
const assert=require('node:assert/strict');
const Database=require('better-sqlite3');
const {createLedger}=require('./ledger');
const {createRecords}=require('./records');
const alert=(extra={})=>({id:'alert-1',symbol:'THYAO',type:'price_target',direction:'above',targetValue:300,enabled:true,fired:false,createdAt:'2026-01-01T00:00:00Z',...extra});
const trade=(extra={})=>({symbol:'THYAO',type:'buy',date:'2026-01-05',quantity:10,price:100,fee:0,...extra});
function setup(t,alerts=[]) {
  const db=new Database(':memory:');t.after(()=>db.close());
  db.exec('CREATE TABLE users(id INTEGER PRIMARY KEY); INSERT INTO users VALUES(1),(2); CREATE TABLE user_data(user_id INTEGER,data_key TEXT,data_value TEXT,PRIMARY KEY(user_id,data_key));');
  db.prepare('INSERT INTO user_data VALUES(?,?,?)').run(1,'alerts',JSON.stringify(alerts));
  db.prepare('INSERT INTO user_data VALUES(?,?,?)').run(1,'watchlist',JSON.stringify(['THYAO','GARAN']));
  const ledger=createLedger(db),records=createRecords(db,ledger);
  return {db,ledger,records};
}
test('legacy alerts migrate exactly once with IDs, state, timestamps and JSON backup preserved',t=>{
  const original=[alert(),alert({id:'fired',enabled:false,fired:true})];
  const {db,records}=setup(t,original);
  const result=records.list(1);
  assert.equal(result.length,2);
  assert.deepEqual(result[0],{...original[0],version:1});
  assert.equal(result[1].fired,true);
  records.remove(1,'alert-1');
  assert.equal(records.list(1).length,1);
  assert.equal(db.prepare("SELECT original_json FROM record_migrations WHERE data_key='alerts'").get().original_json,JSON.stringify(original));
  assert.equal(db.prepare("SELECT data_value FROM user_data WHERE data_key='alerts'").get().data_value,JSON.stringify(original));
});
test('invalid legacy alert rolls back every row and migration marker',t=>{
  const {db,records}=setup(t,[alert(),alert({id:'bad',targetValue:-1})]);
  assert.throws(()=>records.list(1));
  assert.equal(db.prepare('SELECT count(*) AS n FROM price_alerts').get().n,0);
  assert.equal(db.prepare("SELECT count(*) AS n FROM record_migrations WHERE data_key='alerts'").get().n,0);
});
test('patch touches one alert only; invalid fields and stale versions are rejected',t=>{
  const {db,records}=setup(t,[alert(),alert({id:'other'})]);
  records.list(1);
  db.exec("CREATE TRIGGER protect_other BEFORE UPDATE ON price_alerts WHEN OLD.id='other' BEGIN SELECT RAISE(ABORT,'unrelated row touched'); END");
  const updated=records.update(1,'alert-1',{targetValue:350,version:1});
  assert.equal(updated.targetValue,350);
  assert.equal(updated.version,2);
  assert.throws(()=>records.update(1,'alert-1',{enabled:false,version:1}),/başka bir oturum/);
  assert.throws(()=>records.update(1,'alert-1',{enabled:'false'}));
  assert.throws(()=>records.update(1,'alert-1',{user_id:2}));
  assert.equal(records.get(1,'other').version,1);
});
test('ownership is enforced on every mutation and an alert can only be claimed once',t=>{
  const {records}=setup(t,[alert()]);
  for(const action of [()=>records.get(2,'alert-1'),()=>records.update(2,'alert-1',{enabled:false}),()=>records.remove(2,'alert-1'),()=>records.fire(2,'alert-1')]) assert.throws(action,/bulunamadı/);
  assert.equal(records.fire(1,'alert-1').claimed,true);
  assert.equal(records.fire(1,'alert-1').claimed,false);
  records.update(1,'alert-1',{enabled:true,fired:false});
  assert.equal(records.fire(1,'alert-1').claimed,true);
});
test('watchlist updates individual rows and never writes legacy JSON',t=>{
  const {db,records}=setup(t);
  records.watchlist(1);
  db.exec("CREATE TRIGGER forbid_json_write BEFORE UPDATE ON user_data BEGIN SELECT RAISE(ABORT,'JSON changed'); END");
  records.watch(1,'ASELS');records.watch(1,'ASELS');records.unwatch(1,'GARAN');
  assert.deepEqual(records.watchlist(1).sort(),['ASELS','THYAO']);
  assert.deepEqual(records.watchlist(2),[]);
});
test('transaction changes refresh only affected symbols and oversells roll back SQL and positions',t=>{
  const {db,ledger}=setup(t);
  ledger.append(1,[trade(),trade({symbol:'GARAN'})]);
  const buy=ledger.get(1).transactions[0];
  db.exec("CREATE TRIGGER protect_garan BEFORE UPDATE ON portfolio_positions WHEN OLD.symbol='GARAN' BEGIN SELECT RAISE(ABORT,'unrelated position touched'); END");
  ledger.update(1,buy.id,trade({price:120}),true);
  assert.equal(ledger.positions(1).find(h=>h.symbol==='THYAO').avgBuyPrice,120);
  assert.throws(()=>ledger.append(1,[trade({type:'sell',quantity:11})],false,true));
  assert.equal(ledger.get(1).transactions.length,2);
  assert.equal(ledger.positions(1).find(h=>h.symbol==='THYAO').quantity,10);
});
test('portfolio metadata and foreign keys prevent cross-user associations',t=>{
  const {db,ledger}=setup(t);
  const p=ledger.portfolio(1);
  assert.equal(ledger.renamePortfolio(1,p.id,'Uzun vadeli').name,'Uzun vadeli');
  assert.throws(()=>ledger.renamePortfolio(2,p.id,'Other'),/bulunamadı/);
  assert.throws(()=>db.prepare("INSERT INTO portfolio_transactions(id,user_id,portfolio_id,symbol,type,date,quantity,price,fee) VALUES('bad',2,?,'THYAO','buy','2026-01-05',1,1,0)").run(p.id),/FOREIGN KEY/);
});
test('v1 transaction table upgrades without changing IDs, sequence, dates or amounts',t=>{
  const db=new Database(':memory:');t.after(()=>db.close());
  db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY); INSERT INTO users VALUES(1); CREATE TABLE user_data(user_id INTEGER,data_key TEXT,data_value TEXT); CREATE TABLE portfolio_migrations(user_id INTEGER PRIMARY KEY,migrated_at TEXT,original_json TEXT); INSERT INTO portfolio_migrations VALUES(1,'2026-01-05','[]'); CREATE TABLE portfolio_transactions(sequence INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE,user_id INTEGER,symbol TEXT,type TEXT,date TEXT,quantity REAL,price REAL,fee REAL,created_at TEXT); INSERT INTO portfolio_transactions VALUES(42,'preserve',1,'THYAO','buy','2026-01-05',10,100,1,'2026-01-05 12:00:00');");
  const ledger=createLedger(db);
  assert.equal(ledger.get(1).transactions[0].id,'preserve');
  assert.equal(ledger.get(1).transactions[0].sequence,42);
  assert.equal(ledger.positions(1)[0].avgBuyPrice,100.1);
  assert.deepEqual(db.pragma('foreign_key_check'),[]);
  createLedger(db);
  assert.equal(ledger.get(1).transactions.length,1);
});
