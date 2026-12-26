import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IonPage, IonContent, IonButton, IonIcon, useIonViewWillEnter } from '@ionic/react';
import { alertCircleOutline, arrowBackOutline, checkmarkCircleOutline, chevronDownOutline, cloudUploadOutline, documentTextOutline, downloadOutline } from 'ionicons/icons';
import TradeRow from '../components/TradeRow';
import { useSwipeBack } from '../components/useSwipeBack';
import { Portfolio, TradeInput } from '../models/Transaction';
import { csvTemplate, downloadCsv, parseCsv } from '../services/csv';
import { importTransactions, loadPortfolio } from '../services/portfolioStorage';
import './TransactionsPage.css';

const VISIBLE_ERRORS = 5;
const tradeFingerprint = (t: TradeInput) => [t.date, t.symbol, t.type, t.quantity, t.price, t.fee].join('|');

/** Counts rows the server will skip: each saved trade cancels out one identical row, not all of them. */
const countDuplicates = (rows: TradeInput[], saved: TradeInput[]) => {
  const remaining = new Map<string, number>();
  saved.forEach(t => remaining.set(tradeFingerprint(t), (remaining.get(tradeFingerprint(t)) ?? 0) + 1));
  return rows.filter(t => {
    const count = remaining.get(tradeFingerprint(t)) ?? 0;
    if (count) remaining.set(tradeFingerprint(t), count - 1);
    return count > 0;
  }).length;
};

const MoreErrors: React.FC<{ errors: string[] }> = ({ errors }) => {
  const [open, setOpen] = useState(false);
  return (
    <details open={open} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>{open ? 'Diğer hataları gizle' : `${errors.length} hatayı daha göster`}<IonIcon icon={chevronDownOutline} aria-hidden="true" /></summary>
      <ul>{errors.map((text, i) => <li key={i}>{text}</li>)}</ul>
    </details>
  );
};

const CsvImportPage: React.FC = () => {
  const { goBack, swipeProps } = useSwipeBack('/transactions');
  // The saved ledger is only needed to tell which rows of the file already exist.
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<TradeInput[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [message, setMessage] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLIonContentElement>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try { setPortfolio(await loadPortfolio()); setLoadFailed(false); }
    catch { setLoadFailed(true); }
    finally { setLoading(false); }
  }, []);
  useIonViewWillEnter(() => { void reload(); });

  useEffect(() => { if (message) messageRef.current?.focus({ preventScroll: true }); }, [message]);

  // Leaving would unmount the page and lose the result. Ionic's own edge swipe listens on the outlet above, so touches must not reach it.
  useEffect(() => {
    const content = contentRef.current;
    if (!importing || !content) return;
    const stop = (event: Event) => event.stopPropagation();
    content.addEventListener('touchstart', stop, { passive: true });
    content.addEventListener('mousedown', stop);
    return () => { content.removeEventListener('touchstart', stop); content.removeEventListener('mousedown', stop); };
  }, [importing]);

  const readFile = async (file?: File) => {
    setPreview([]); setCsvErrors([]); setMessage(''); setImportError(''); setFileName(file?.name || '');
    if (!file) return;
    if (file.size > 1024 * 1024) { setCsvErrors(['Dosya 1 MB sınırını aşıyor.']); return; }
    try { const parsed = parseCsv(await file.text()); setPreview(parsed.trades); setCsvErrors(parsed.errors); }
    catch (e) { setCsvErrors([(e as Error).message]); }
  };
  const selectFile = async (input: HTMLInputElement) => {
    await readFile(input.files?.[0]);
    // Lets a corrected file with the same name be chosen again; browsers fire no change event otherwise.
    input.value = '';
  };
  const cancel = () => {
    setPreview([]); setCsvErrors([]); setImportError(''); setFileName('');
    fileRef.current?.focus();
  };

  const duplicateCount = useMemo(() => countDuplicates(preview, portfolio?.transactions ?? []), [preview, portfolio]);
  const canImport = !importing && !loading && !loadFailed && !!portfolio && !csvErrors.length;
  const commit = async () => {
    if (!canImport) return;
    setImporting(true); setImportError('');
    try {
      setPortfolio(await importTransactions(preview));
      setPreview([]); setFileName('');
      setMessage('Aktarım tamamlandı. Önceden kayıtlı birebir aynı işlemler tekrar eklenmedi.');
    } catch (e) { setImportError((e as Error).message); }
    finally { setImporting(false); }
    void contentRef.current?.scrollToTop(200);
  };

  const hiddenErrors = csvErrors.slice(VISIBLE_ERRORS);

  return (
    <IonPage>
      <IonContent scrollEvents ref={contentRef} className="tab-content csv-import-content">
        <div className="ledger-page back-swipe-area" {...(importing ? {} : swipeProps)}>
          <IonButton className="performance-back" fill="clear" disabled={importing} onClick={goBack} aria-label="Önceki sayfaya dön" title="Geri"><IonIcon slot="icon-only" icon={arrowBackOutline} aria-hidden="true" /></IonButton>
          <header className="tx-head">
            <span className="tab-eyebrow">TOPLU AKTARIM</span>
            <h1>CSV ile yükle</h1>
            <p>Geçmiş işlemlerini tek dosyayla ekle. Sen onaylamadan hiçbiri kaydedilmez.</p>
          </header>

          {/* The real file input covers the whole area, so taps and drops both work. */}
          <label className={`csv-file${dragging ? ' is-dragging' : ''}${importing ? ' is-disabled' : ''}`} onDragEnter={() => setDragging(true)} onDragLeave={() => setDragging(false)} onDrop={() => setDragging(false)}>
            <span className="csv-file-icon"><IonIcon icon={fileName ? documentTextOutline : cloudUploadOutline} aria-hidden="true" /></span>
            <span id="csv-file-text">
              <span className="csv-file-title">{fileName || 'CSV dosyası seç'}</span>
              <span className="csv-file-hint">{fileName ? 'Değiştirmek için dokun' : 'En fazla 1 MB ve 2000 işlem'}</span>
            </span>
            <input ref={fileRef} type="file" accept=".csv,text/csv" disabled={importing} aria-label="CSV dosyası seç" aria-describedby="csv-file-text" onChange={e => void selectFile(e.currentTarget)} />
          </label>
          <div className="tx-links">
            <IonButton fill="clear" className="tx-link" onClick={() => downloadCsv('islem-sablonu.csv', csvTemplate)}>Örnek şablonu indir<IonIcon slot="end" icon={downloadOutline} aria-hidden="true" /></IonButton>
          </div>

          {loadFailed && (
            <div role="alert" className="tx-message tx-message-error">
              <IonIcon icon={alertCircleOutline} aria-hidden="true" />
              <div>
                <p>Kayıtlı işlemlerin yüklenemedi. Aktarım yapabilmen için yeniden denemen gerekiyor.</p>
                <button type="button" className="tx-btn" disabled={loading} onClick={() => void reload()}>Tekrar dene</button>
              </div>
            </div>
          )}
          {!!csvErrors.length && (
            <div role="alert" className="tx-message tx-message-error">
              <IonIcon icon={alertCircleOutline} aria-hidden="true" />
              <div>
                <p><strong>Hiçbir satır kaydedilmedi.</strong></p>
                <ul>{csvErrors.slice(0, VISIBLE_ERRORS).map((text, i) => <li key={i}>{text}</li>)}</ul>
                {!!hiddenErrors.length && <MoreErrors errors={hiddenErrors} />}
              </div>
            </div>
          )}
          {importError && <div role="alert" className="tx-message tx-message-error"><IonIcon icon={alertCircleOutline} aria-hidden="true" /><p>{importError}</p></div>}
          {message && (
            <div ref={messageRef} role="status" tabIndex={-1} className="tx-message">
              <IonIcon icon={checkmarkCircleOutline} aria-hidden="true" />
              <div>
                <p>{message}</p>
                <button type="button" className="tx-btn tx-btn-primary" onClick={goBack}>İşlemleri gör</button>
              </div>
            </div>
          )}

          {(!preview.length || !!csvErrors.length) && (
            <section className="csv-section">
              <h2>Dosyayı hazırlarken</h2>
              <ul className="csv-rules">
                <li><b>Başlıklar</b> şablondaki gibi kalsın, sütun sırasını değiştirme.</li>
                <li><b>Tarih</b> YYYY-AA-GG biçiminde olsun, örneğin <span className="tx-nowrap">2026-01-05</span>.</li>
                <li><b>Tür</b> alis, satis veya acilis olsun. Açılış, eski portföy bakiyesi demek.</li>
                <li><b>Sayılarda</b> ondalık için virgül veya nokta kullan, binlik ayırıcı kullanma.</li>
                <li><b>Sıra</b> korunur: aynı günün işlemleri dosyadaki sırayla hesaplanır.</li>
                <li><b>Açılış kayıtların</b> varsa, aynı alışları aktarmadan önce onları düzenle; yoksa iki kez sayılırlar.</li>
              </ul>
            </section>
          )}
          {!!preview.length && (
            <section className="csv-section">
              <h2>Aktarılacak işlemlerin önizlemesi</h2>
              <p>{preview.length} geçerli işlem.{duplicateCount > 0 && ` ${duplicateCount} kayıt zaten mevcut; tekrar eklenmeyecek.`}{loading && ' Kayıtlı işlemlerin kontrol ediliyor…'}</p>
              <div className="csv-actions">
                <button type="button" className="tx-btn tx-btn-primary" disabled={!canImport} onClick={() => void commit()}>{importing ? 'Aktarılıyor…' : 'Önizlemeyi onayla ve aktar'}</button>
                <button type="button" className="tx-btn" disabled={importing} onClick={cancel}>İptal</button>
              </div>
              <ul className="csv-preview-list" aria-label="Aktarılacak işlemler">{preview.map((trade, i) => <TradeRow key={i} trade={trade} />)}</ul>
            </section>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default CsvImportPage;
