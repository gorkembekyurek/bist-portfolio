const { randomUUID } = require('node:crypto');
function reject(message, status=400) { const e=new Error(message); e.status=status; throw e; }
function symbolOf(value) {
  if(typeof value!=='string' || !/^[A-Z0-9]{2,12}$/.test(value.trim().toUpperCase())) reject('Geçersiz sembol.');
  return value.trim().toUpperCase();
}
function validAlert(input) {
  if(!input || typeof input!=='object' || Array.isArray(input)) reject('Geçersiz alarm.');
  if(typeof input.id!=='string' || !/^[A-Za-z0-9_-]{1,100}$/.test(input.id)) reject('Geçersiz alarm kimliği.');
  const symbol=symbolOf(input.symbol);
  if(!['price_target','daily_change'].includes(input.type) || !['above','below'].includes(input.direction)) reject('Geçersiz alarm türü veya yönü.');
  if(typeof input.targetValue!=='number' || !Number.isFinite(input.targetValue) || input.targetValue<=0 || input.targetValue>1e12) reject('Geçersiz alarm hedefi.');
  if(typeof input.enabled!=='boolean' || typeof input.fired!=='boolean') reject('Alarm durumları boolean olmalıdır.');
  if(input.fired && input.enabled) reject('Tetiklenmiş alarm etkin olamaz; önce sıfırlayın.');
  if(typeof input.createdAt!=='string' || !Number.isFinite(Date.parse(input.createdAt))) reject('Geçersiz alarm tarihi.');
  return {...input,symbol};
}
function createRecords(db, ledger) {
  db.pragma('foreign_keys = ON');
  db.exec(`CREATE TABLE IF NOT EXISTS price_alerts (
    user_id INTEGER NOT NULL REFERENCES users(id), id TEXT NOT NULL, portfolio_id TEXT NOT NULL,
    symbol TEXT NOT NULL,type TEXT NOT NULL CHECK(type IN ('price_target','daily_change')),
    direction TEXT NOT NULL CHECK(direction IN ('above','below')),target_value REAL NOT NULL CHECK(target_value>0),
    enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),fired INTEGER NOT NULL CHECK(fired IN (0,1)),
    created_at TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY(user_id,id),FOREIGN KEY(portfolio_id,user_id) REFERENCES portfolios(id,user_id),CHECK(NOT(fired=1 AND enabled=1)));
    CREATE INDEX IF NOT EXISTS price_alerts_active ON price_alerts(user_id,enabled,fired,symbol);
    CREATE TABLE IF NOT EXISTS watchlist_items (user_id INTEGER NOT NULL REFERENCES users(id),symbol TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user_id,symbol));
    CREATE TABLE IF NOT EXISTS record_migrations (user_id INTEGER NOT NULL REFERENCES users(id),data_key TEXT NOT NULL,original_json TEXT NOT NULL,migrated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user_id,data_key));`);
  const fields='id,symbol,type,direction,target_value AS targetValue,enabled,fired,created_at AS createdAt,version';
  const decode=row=>row ? {...row,enabled:!!row.enabled,fired:!!row.fired} : null;
  const insert=db.prepare('INSERT INTO price_alerts(user_id,id,portfolio_id,symbol,type,direction,target_value,enabled,fired,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)');
  const migrate=db.transaction((userId,key)=>{
    if(db.prepare('SELECT 1 FROM record_migrations WHERE user_id=? AND data_key=?').get(userId,key))return;
    const raw=db.prepare('SELECT data_value FROM user_data WHERE user_id=? AND data_key=?').get(userId,key)?.data_value || '[]';
    const items=JSON.parse(raw);
    if(!Array.isArray(items))reject('Eski liste geçersiz; taşıma durduruldu.');
    if(key==='alerts') {
      const portfolio=ledger.portfolio(userId);
      for(const item of items) {
        const a=validAlert(item);
        insert.run(userId,a.id,portfolio.id,a.symbol,a.type,a.direction,a.targetValue,+a.enabled,+a.fired,a.createdAt);
      }
    } else {
      for(const symbol of items)db.prepare('INSERT OR IGNORE INTO watchlist_items(user_id,symbol) VALUES(?,?)').run(userId,symbolOf(symbol));
    }
    db.prepare('INSERT INTO record_migrations(user_id,data_key,original_json) VALUES(?,?,?)').run(userId,key,raw);
  });
  const get=(userId,id)=>{
    migrate(userId,'alerts');
    const row=decode(db.prepare('SELECT '+fields+' FROM price_alerts WHERE user_id=? AND id=?').get(userId,id));
    if(!row)reject('Alarm bulunamadı.',404);
    return row;
  };
  const list=userId=>{migrate(userId,'alerts');return db.prepare('SELECT '+fields+' FROM price_alerts WHERE user_id=? ORDER BY created_at,id').all(userId).map(decode);};
  const add=db.transaction((userId,input)=>{
    migrate(userId,'alerts');
    const a=validAlert({...input,id:input?.id || randomUUID(),enabled:true,fired:false,createdAt:new Date().toISOString()});
    if(db.prepare('SELECT 1 FROM price_alerts WHERE user_id=? AND id=?').get(userId,a.id))reject('Bu alarm kimliği zaten kayıtlı.',409);
    insert.run(userId,a.id,ledger.portfolio(userId).id,a.symbol,a.type,a.direction,a.targetValue,1,0,a.createdAt);
    return get(userId,a.id);
  });
  const update=db.transaction((userId,id,patch)=>{
    const old=get(userId,id);
    const columns={symbol:'symbol',type:'type',direction:'direction',targetValue:'target_value',enabled:'enabled',fired:'fired'};
    if(!patch || typeof patch!=='object' || Array.isArray(patch))reject('Geçersiz alarm güncellemesi.');
    const keys=Object.keys(patch).filter(k=>k!=='version');
    if(!keys.length || keys.some(k=>!Object.hasOwn(columns,k)))reject('Geçersiz alarm alanı.');
    if(patch.version!==undefined && patch.version!==old.version)reject('Alarm başka bir oturumda değişti. Yenileyip tekrar deneyin.',409);
    const next=validAlert({...old,...patch});
    db.prepare('UPDATE price_alerts SET '+keys.map(k=>columns[k]+'=?').join(',')+',version=version+1 WHERE user_id=? AND id=?').run(...keys.map(k=>typeof next[k]==='boolean' ? +next[k] : next[k]),userId,id);
    return get(userId,id);
  });
  const remove=db.transaction((userId,id)=>{get(userId,id);db.prepare('DELETE FROM price_alerts WHERE user_id=? AND id=?').run(userId,id);return {id,deleted:true};});
  const fire=db.transaction((userId,id)=>{
    get(userId,id);
    const result=db.prepare('UPDATE price_alerts SET fired=1,enabled=0,version=version+1 WHERE user_id=? AND id=? AND enabled=1 AND fired=0').run(userId,id);
    return {claimed:result.changes===1,alert:get(userId,id)};
  });
  const watchlist=userId=>{migrate(userId,'watchlist');return db.prepare('SELECT symbol FROM watchlist_items WHERE user_id=? ORDER BY created_at,symbol').all(userId).map(r=>r.symbol);};
  const watch=db.transaction((userId,symbol)=>{migrate(userId,'watchlist');symbol=symbolOf(symbol);db.prepare('INSERT OR IGNORE INTO watchlist_items(user_id,symbol) VALUES(?,?)').run(userId,symbol);return {symbol};});
  const unwatch=db.transaction((userId,symbol)=>{migrate(userId,'watchlist');symbol=symbolOf(symbol);db.prepare('DELETE FROM watchlist_items WHERE user_id=? AND symbol=?').run(userId,symbol);return {symbol,deleted:true};});
  return {get,list,add,update,remove,fire,watchlist,watch,unwatch};
}
module.exports={createRecords};
