// Run with the API stopped. Creates a consistent backup before migrating.
const Database = require('better-sqlite3');
const fs = require('node:fs');
const path = require('node:path');
const { createLedger } = require('./ledger');
const { createRecords } = require('./records');
require('dotenv').config({path:path.join(__dirname,'..','.env')});

async function main() {
  const filename=process.env.DB_PATH || path.join(__dirname,'portfolio.db');
  const db=new Database(filename,{fileMustExist:true});
  db.pragma('foreign_keys = ON');
  try {
    const folder=path.join(__dirname,'backups');fs.mkdirSync(folder,{recursive:true});
    const backup=path.join(folder,'before-records-'+new Date().toISOString().replace(/[:.]/g,'-')+'.db');
    await db.backup(backup);
    const result=db.transaction(()=>{
      const fields='sequence,id,user_id,symbol,type,date,quantity,price,fee,created_at';
      const hasTransactions=db.prepare("SELECT 1 FROM sqlite_master WHERE name='portfolio_transactions' AND type='table'").get();
      const before=hasTransactions ? db.prepare('SELECT '+fields+' FROM portfolio_transactions ORDER BY sequence').all() : [];
      const ledger=createLedger(db),records=createRecords(db,ledger);
      for(const user of db.prepare('SELECT id FROM users').all()) {
        ledger.get(user.id);records.list(user.id);records.watchlist(user.id);
      }
      const after=new Map(db.prepare('SELECT '+fields+' FROM portfolio_transactions ORDER BY sequence').all().map(row=>[row.id,row]));
      if(before.some(row=>JSON.stringify(row)!==JSON.stringify(after.get(row.id)))) throw new Error('Mevcut işlem kayıtları değişti; geçiş geri alındı.');
      if(db.pragma('foreign_key_check').length || db.pragma('integrity_check',{simple:true})!=='ok') throw new Error('Veritabanı bütünlüğü doğrulanamadı; geçiş geri alındı.');
      return {transactionsUnchanged:true,portfolios:db.prepare('SELECT count(*) n FROM portfolios').get().n,transactions:after.size,positions:db.prepare('SELECT count(*) n FROM portfolio_positions').get().n,alerts:db.prepare('SELECT count(*) n FROM price_alerts').get().n,watchlist:db.prepare('SELECT count(*) n FROM watchlist_items').get().n};
    })();
    console.log(JSON.stringify({backup,...result,integrity:'ok'}));
  } finally { db.close(); }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
