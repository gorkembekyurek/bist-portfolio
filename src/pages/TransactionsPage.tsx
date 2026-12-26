import React, { useCallback, useEffect, useRef, useState } from 'react';
import { IonPage, IonContent, IonButton, IonIcon, IonAlert, IonToast, useIonViewWillEnter } from '@ionic/react';
import { alertCircleOutline, arrowBackOutline, chevronForwardOutline, downloadOutline, refreshOutline, searchOutline } from 'ionicons/icons';
import { useHistory, useLocation } from 'react-router';
import TradeRow from '../components/TradeRow';
import { useSwipeBack } from '../components/useSwipeBack';
import { Portfolio } from '../models/Transaction';
import { downloadCsv, exportCsv } from '../services/csv';
import { deleteTransaction, loadPortfolio } from '../services/portfolioStorage';
import { formatSignedMoney, pnlClass } from '../utils/format';
import './TransactionsPage.css';

const SKELETON_ROWS = [0, 1, 2, 3, 4];

const TransactionsPage: React.FC = () => {
  const history = useHistory();
  const location = useLocation<{ fromPerformance?: boolean }>();
  const { goBack, swipeProps } = useSwipeBack();
  // Follows the address only while this page is the current one, so the button does not vanish while the page slides out.
  const isCurrent = location.pathname === '/transactions';
  const fromPerformance = location.state?.fromPerformance === true;
  const [showBack, setShowBack] = useState(isCurrent && fromPerformance);
  if (isCurrent && showBack !== fromPerformance) setShowBack(fromPerformance);

  const [data, setData] = useState<Portfolio | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState('');
  /** Trade waiting for confirmation. */
  const [target, setTarget] = useState<string | null>(null);
  /** Trade whose delete request is running. */
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<{ id: string; message: string } | null>(null);
  const [deletedCount, setDeletedCount] = useState(0);
  const [toastOpen, setToastOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLParagraphElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const busy = loading || deletingId !== null;

  const reload = useCallback(async () => {
    setLoading(true);
    try { setData(await loadPortfolio()); setLoadError(''); setDeleteError(null); }
    catch (e) { setLoadError((e as Error).message); }
    finally { setLoading(false); }
  }, []);
  useIonViewWillEnter(() => { void reload(); });

  // The row is already gone here, so focus that was inside it has dropped to the body. Focus anywhere else means the user
  // has moved on, e.g. to the search field. The summary is gone too when it was the last trade.
  useEffect(() => {
    if (!deletedCount || (document.activeElement && document.activeElement !== document.body)) return;
    (summaryRef.current ?? headingRef.current)?.focus({ preventScroll: true });
  }, [deletedCount]);

  const askDelete = (id: string) => { setToastOpen(false); setTarget(id); };
  const remove = async (id: string) => {
    if (busy) return;
    setDeletingId(id); setDeleteError(null);
    try { setData(await deleteTransaction(id)); setLoadError(''); setDeletedCount(count => count + 1); setToastOpen(true); }
    catch (e) { setDeleteError({ id, message: (e as Error).message }); }
    finally { setDeletingId(null); }
  };
  const clearFilter = () => { setFilter(''); searchRef.current?.focus(); };

  const query = filter.toUpperCase().trim();
  const filtered = [...(data?.transactions || [])].reverse().filter(t => t.symbol.includes(query));
  const isEmpty = data !== null && !data.transactions.length;
  const showSearch = data ? !isEmpty : !loadError;

  return (
    <IonPage>
      <IonContent scrollEvents className="tab-content transactions-content">
        <div className="ledger-page back-swipe-area" {...(showBack ? swipeProps : {})}>
          {showBack && <IonButton className="performance-back" fill="clear" onClick={goBack} aria-label="Önceki sayfaya dön" title="Geri"><IonIcon slot="icon-only" icon={arrowBackOutline} aria-hidden="true" /></IonButton>}
          <header className="tx-head">
            <span className="tab-eyebrow">İŞLEM GEÇMİŞİ</span>
            <button type="button" className={`tx-refresh${loading ? ' is-busy' : ''}`} aria-label="Yenile" disabled={busy} onClick={() => void reload()}><IonIcon icon={refreshOutline} aria-hidden="true" /></button>
            <h1 ref={headingRef} tabIndex={-1}>Alışların, satışların, maliyetin.</h1>
          </header>
          <div className="tx-actions">
            <IonButton className="tx-btn tx-btn-primary" routerLink="/add">Yeni işlem</IonButton>
            <IonButton className="tx-btn" routerLink="/transactions/import">CSV ile yükle</IonButton>
          </div>
          <div className="tx-links">
            <IonButton fill="clear" className="tx-link" routerLink="/performance">Performans<IonIcon slot="end" icon={chevronForwardOutline} aria-hidden="true" /></IonButton>
            <IonButton fill="clear" className="tx-link" disabled={!data?.transactions.length} onClick={() => { if (data) downloadCsv('islem-gecmisi.csv', exportCsv(data.transactions)); }}>CSV indir<IonIcon slot="end" icon={downloadOutline} aria-hidden="true" /></IonButton>
          </div>

          {loadError && (
            <div role="alert" className="tx-message tx-message-error">
              <IonIcon icon={alertCircleOutline} aria-hidden="true" />
              <div>
                <p>{loadError}{data && ' Gösterilen bilgiler son başarılı yüklemeden kalmış olabilir.'}</p>
                <button type="button" className="tx-btn" disabled={busy} onClick={() => void reload()}>Tekrar dene</button>
              </div>
            </div>
          )}

          {showSearch && (
            <div className="tx-search">
              <IonIcon icon={searchOutline} aria-hidden="true" />
              <input ref={searchRef} type="search" aria-label="Sembole göre filtrele" placeholder="Sembol ara, örn. THYAO" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="search" value={filter} onChange={e => setFilter(e.target.value)} />
            </div>
          )}

          {!data && !loadError && (
            <div className="tx-skeleton" role="status" aria-label="İşlemler yükleniyor">
              {SKELETON_ROWS.map(i => <div key={i}><span className="skeleton" /><span className="skeleton" /><span className="skeleton" /></div>)}
            </div>
          )}
          {isEmpty && <div className="tx-empty"><h2>Henüz işlem yok</h2><p>İlk işlemini ekle ya da geçmişini CSV dosyasından yükle.</p></div>}
          {data && !isEmpty && (
            <>
              <p ref={summaryRef} className="tx-summary" tabIndex={-1}>{filtered.length} işlem · {query ? 'tüm işlemlerde K/Z' : 'gerçekleşen toplam K/Z'}: <span className={pnlClass(data.realizedPnl)}>{formatSignedMoney(data.realizedPnl)}</span></p>
              {filtered.length > 0
                ? (
                  <ul className="tx-list" aria-label="İşlemler" aria-busy={busy}>
                    {filtered.map(t => (
                      <TradeRow
                        key={t.id}
                        trade={t}
                        realizedPnl={t.realizedPnl}
                        onEdit={() => history.push(`/edit/${t.id}`)}
                        onDelete={() => askDelete(t.id)}
                        busy={busy}
                        deleting={deletingId === t.id}
                        error={deleteError?.id === t.id ? deleteError.message : undefined}
                      />
                    ))}
                  </ul>
                )
                : <div className="tx-empty" role="status"><p>“{query}” ile eşleşen işlem yok.</p><button type="button" className="tx-btn" onClick={clearFilter}>Filtreyi temizle</button></div>}
              <p className="tx-note">Pozisyonlar ağırlıklı ortalama maliyetle hesaplanır. Açılış kayıtları eski portföy bakiyeleridir; alış tarihleri bilinmiyorsa aktarım tarihi kullanılır.</p>
            </>
          )}

          {/* The request starts once the dialog is gone: while open it traps the focus that must move to the summary. */}
          <IonAlert
            isOpen={!!target}
            header="İşlemi sil"
            message="Bu kayıt silinecek ve tüm maliyetler yeniden hesaplanacak. Sonraki satışların bakiyesi yetersiz kalırsa silme engellenir."
            buttons={[{ text: 'İptal', role: 'cancel' }, { text: 'Sil', role: 'destructive' }]}
            onDidDismiss={e => { setTarget(null); if (target && e.detail.role === 'destructive') void remove(target); }}
          />
          <IonToast className="tx-toast" position="top" duration={3500} isOpen={toastOpen} message="İşlem silindi ve portföy yeniden hesaplandı." onDidDismiss={() => setToastOpen(false)} />
        </div>
      </IonContent>
    </IonPage>
  );
};

export default TransactionsPage;
