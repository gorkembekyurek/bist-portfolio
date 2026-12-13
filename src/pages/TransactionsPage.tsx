import { useSwipeBack } from '../components/useSwipeBack';
import { arrowBackOutline } from 'ionicons/icons';
import React, { useCallback, useRef, useState } from 'react';
import { IonPage, IonContent, IonButton, IonIcon, IonSpinner, IonAlert, useIonViewWillEnter } from '@ionic/react';
import { useHistory, useLocation } from 'react-router';
import { Portfolio, TradeInput } from '../models/Transaction';
import { loadPortfolio, deleteTransaction, importTransactions } from '../services/portfolioStorage';
import { parseCsv, exportCsv, csvTemplate, downloadCsv } from '../services/csv';
import './TransactionsPage.css';
const fmt = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 4 });
const labels = { buy: 'Alış', sell: 'Satış', opening: 'Açılış' };
const tradeFingerprint = (t: TradeInput) => [t.date, t.symbol, t.type, t.quantity, t.price, t.fee].join('|');
const TransactionsPage: React.FC = () => {
  const history = useHistory();
  const location = useLocation<{ fromPerformance?: boolean }>();
  const showBack = location.pathname === '/transactions' && location.state?.fromPerformance === true;
  const { goBack, swipeProps } = useSwipeBack();
  const [data, setData] = useState<Portfolio | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<TradeInput[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [target, setTarget] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [message, setMessage] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLIonContentElement>(null);
  const reload = useCallback(async () => {
    setBusy(true); setError('');
    try { setData(await loadPortfolio()); } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }, []);
  useIonViewWillEnter(() => { void reload(); });
  const readFile = async (file?: File) => {
    setPreview([]); setCsvErrors([]); setMessage(''); setError('');
    if (!file) return;
    if (file.size > 1024 * 1024) { setCsvErrors(['Dosya 1 MB sınırını aşıyor.']); return; }
    try { const parsed = parseCsv(await file.text()); setPreview(parsed.trades); setCsvErrors(parsed.errors); }
    catch (e) { setCsvErrors([(e as Error).message]); }
  };
  const existing = new Set(data?.transactions.map(tradeFingerprint));
  const duplicateCount = preview.filter(t => existing.has(tradeFingerprint(t))).length;
  const commit = async () => {
    if (busy || csvErrors.length) return;
    setBusy(true); setError('');
    try {
      const result = await importTransactions(preview);
      setData(result); setPreview([]); if (fileRef.current) fileRef.current.value = '';
      setMessage('Aktarım tamamlandı. Önceden kayıtlı birebir aynı işlemler tekrar eklenmedi.');
      void contentRef.current?.scrollToTop(200);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!target || busy) return;
    setBusy(true); setError('');
    try { setData(await deleteTransaction(target)); setMessage('İşlem silindi ve portföy yeniden hesaplandı.'); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); setTarget(null); }
  };
  const filtered = [...(data?.transactions || [])].reverse().filter(t => t.symbol.includes(filter.toUpperCase().trim()));
  return <IonPage><IonContent scrollEvents ref={contentRef} className="tab-content transactions-content"><div className="ledger-page back-swipe-area" {...(showBack ? swipeProps : {})}>
    {showBack && <IonButton className="performance-back" fill="clear" onClick={goBack} aria-label="Önceki sayfaya dön" title="Geri"><IonIcon slot="icon-only" icon={arrowBackOutline}/></IonButton>}
    <header className="tab-page-heading"><div><span className="tab-eyebrow">İŞLEM GEÇMİŞİ</span><h1>Alışların, satışların, maliyetin.</h1></div></header><p className="muted">Pozisyonlar ağırlıklı ortalama maliyetle hesaplanır. Açılış kayıtları eski portföy bakiyeleridir; alış tarihleri bilinmiyorsa aktarım tarihi kullanılır.</p>
    <div className="ledger-actions"><IonButton routerLink="/add">Yeni işlem</IonButton><IonButton fill="outline" routerLink="/performance">Performans</IonButton><button disabled={busy} onClick={reload}>Yenile</button><button disabled={!data?.transactions.length} onClick={() => downloadCsv('islem-gecmisi.csv', exportCsv(data!.transactions))}>CSV indir</button></div>
    {error && <p role="alert" className="error-message">{error}</p>}{message && <p role="status" className="notice">{message}</p>}
    <div className="ledger-card"><h2>CSV ile toplu aktarım</h2><p className="muted">Tarih YYYY-AA-GG biçiminde olmalı. Ondalık ayırıcı virgül veya nokta olabilir; binlik ayırıcı kullanma. Aynı gündeki satır sırası korunur. Açılış kayıtları “acilis” türüyle aktarılabilir. Eski açılış bakiyelerini içeren portföye aynı alışları tekrar aktarmadan önce açılış kayıtlarını düzenle.</p>
      <div className="ledger-actions"><button onClick={() => downloadCsv('islem-sablonu.csv', csvTemplate)}>Örnek şablonu indir</button><label className="csv-picker">CSV dosyası seç<input ref={fileRef} type="file" accept=".csv,text/csv" disabled={busy} onChange={e => void readFile(e.target.files?.[0])} /></label></div>
      {!!csvErrors.length && <p role="alert" className="error-message">{csvErrors.join('\n')} Hiçbir satır kaydedilmedi.</p>}
      {!!preview.length && <><p>{preview.length} geçerli işlem. {duplicateCount > 0 && `${duplicateCount} kayıt zaten mevcut; tekrar eklenmeyecek.`}</p>
        <div className="table-scroll csv-preview"><table className="ledger-table"><caption>Aktarılacak işlemlerin önizlemesi</caption><thead><tr><th>Tarih</th><th>Sembol</th><th>Tür</th><th>Adet</th><th>Fiyat</th><th>Komisyon</th></tr></thead><tbody>{preview.map((t, i) => <tr key={i}><td>{t.date}</td><td>{t.symbol}</td><td>{labels[t.type]}</td><td>{fmt(t.quantity)}</td><td>{fmt(t.price)}</td><td>{fmt(t.fee)}</td></tr>)}</tbody></table></div>
        <div className="ledger-actions"><button className="primary-button" disabled={busy || !!csvErrors.length || !data} onClick={commit}>Önizlemeyi onayla ve aktar</button><button disabled={busy} onClick={() => { setPreview([]); setCsvErrors([]); if (fileRef.current) fileRef.current.value = ''; }}>İptal</button></div></>}
    </div>
    {busy && <IonSpinner aria-label="Yükleniyor" />}
    <label>Sembole göre filtrele<input className="ledger-filter" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Örn. THYAO" /></label>
    <div className="table-scroll"><table className="ledger-table"><caption>{filtered.length} işlem · gerçekleşen toplam K/Z: {data ? fmt(data.realizedPnl) : '—'} ₺</caption><thead><tr><th>Tarih</th><th>Sembol</th><th>Tür</th><th>Adet</th><th>Fiyat (₺)</th><th>Komisyon (₺)</th><th>Gerçekleşen K/Z (₺)</th><th>İşlemler</th></tr></thead><tbody>{filtered.map(t => <tr key={t.id}><td>{t.date}</td><td>{t.symbol}</td><td>{labels[t.type]}</td><td>{fmt(t.quantity)}</td><td>{fmt(t.price)}</td><td>{fmt(t.fee)}</td><td>{t.type === 'sell' ? fmt(t.realizedPnl) : '—'}</td><td><button disabled={busy} onClick={() => history.push(`/edit/${t.id}`)}>Düzenle</button><button disabled={busy} onClick={() => setTarget(t.id)}>Sil</button></td></tr>)}</tbody></table></div>
    {!busy && data && !data.transactions.length && <p className="notice">Henüz işlem yok. İlk alışını ekle veya CSV ile işlem geçmişini aktar.</p>}
    <IonAlert isOpen={!!target} header="İşlemi sil" message="Bu kayıt silinecek ve tüm maliyetler yeniden hesaplanacak. Sonraki satışların bakiyesi yetersiz kalırsa silme engellenir." onDidDismiss={() => setTarget(null)} buttons={[{ text: 'İptal', role: 'cancel' }, { text: 'Sil', role: 'destructive', handler: () => { void remove(); } }]} />
  </div></IonContent></IonPage>;
};
export default TransactionsPage;

