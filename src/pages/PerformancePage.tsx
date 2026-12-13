import { useHistory, useLocation } from 'react-router';
import { useSwipeBack } from '../components/useSwipeBack';
import React, { useCallback, useMemo, useState } from 'react';
import { IonPage, IonContent, IonButton, IonIcon, IonSpinner, IonSegment, IonSegmentButton, IonLabel, useIonViewWillEnter } from '@ionic/react';
import { arrowBackOutline } from 'ionicons/icons';
import { Performance, PerformancePoint } from '../models/Transaction';
import { loadPerformance } from '../services/portfolioStorage';
import { formatDate, formatMoney, formatSignedMoney, pnlClass } from '../utils/format';
import './TransactionsPage.css';
const RANGES = [{ value: '30', label: '30G', name: 'Son 30 gün' }, { value: '90', label: '90G', name: 'Son 90 gün' }, { value: '365', label: '1Y', name: 'Son 1 yıl' }, { value: 'all', label: 'Tümü', name: 'Tüm dönem' }];

export function PerformanceChart({ points }: { points: PerformancePoint[] }) {
  const available = points.filter(p => p.pnl !== null);
  if (!available.length) return <p className="notice">Grafik için yeterli fiyat verisi yok. Eksik fiyatlar sıfır kabul edilmez.</p>;
  const values = available.map(p => p.pnl!);
  const low = Math.min(0, ...values), high = Math.max(0, ...values);
  const span = high - low || 1;
  const start = Date.parse(points[0].date), end = Date.parse(points[points.length - 1].date);
  const x = (date: string) => 85 + (Date.parse(date) - start) / (end - start || 1) * 605;
  const y = (value: number) => 25 + (high - value) / span * 190;
  let penDown = false;
  const path = points.map(p => {
    if (p.pnl === null) { penDown = false; return ''; }
    const segment = `${penDown ? 'L' : 'M'} ${x(p.date)} ${y(p.pnl)}`;
    penDown = true; return segment;
  }).join(' ');
  return <svg className="performance-chart" viewBox="0 0 720 270" role="img" aria-label="Tarihe göre komisyon dahil toplam kâr zarar, Türk lirası">
    <title>Toplam kâr/zarar (₺)</title><desc>Eksik fiyat olan tarihlerde çizgi kesilir. Ayrıntılar aşağıdaki veri tablosunda bulunur.</desc>
    {[high, (high + low) / 2, low].map((v, i) => <g key={i}><line x1="85" x2="690" y1={y(v)} y2={y(v)} className="chart-grid" /><text x="78" y={y(v) + 4} textAnchor="end" className="chart-label">{v.toLocaleString('tr-TR', { maximumFractionDigits: 0 })}</text></g>)}
    <path d={path} className="chart-line" />
    {available.map(p => <circle key={p.date} cx={x(p.date)} cy={y(p.pnl!)} r={available.length === 1 ? 5 : 2.5} className="chart-dot"><title>{formatDate(p.date)}: {formatSignedMoney(p.pnl)}</title></circle>)}
    <text x="85" y="249" className="chart-label">{formatDate(points[0].date)}</text><text x="690" y="249" textAnchor="end" className="chart-label">{formatDate(points[points.length - 1].date)}</text>
  </svg>;
}
const PerformancePage: React.FC = () => {
  const { goBack, swipeProps } = useSwipeBack();
  const history = useHistory();
  const location = useLocation<{ fromPortfolio?: boolean }>();
  const [data, setData] = useState<Performance | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [range, setRange] = useState('all');
  const reload = useCallback(async () => {
    setLoading(true); setError(''); setData(null);
    try { setData(await loadPerformance()); } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, []);
  useIonViewWillEnter(() => { void reload(); });
  const points = useMemo(() => {
    const all = data?.points || [];
    if (range === 'all' || !all.length) return all;
    const cutoff = Date.parse(all[all.length - 1].date) - Number(range) * 86400000;
    return all.filter(p => Date.parse(p.date) >= cutoff);
  }, [data, range]);
  const latest = data?.points[data.points.length - 1];
  return <IonPage><IonContent scrollEvents className="tab-content performance-content"><div className="ledger-page performance-swipe-area" {...swipeProps}>
    <IonButton className="performance-back" fill="clear" onClick={goBack} aria-label="Önceki sayfaya dön" title="Geri"><IonIcon slot="icon-only" icon={arrowBackOutline}/></IonButton>
    <header className="tab-page-heading"><div><span className="tab-eyebrow">PORTFÖY PERFORMANSI</span><h1>Portföyünün zaman içindeki sonucu</h1></div></header>
    <p className="muted">Toplam K/Z = eldeki varlıkların değeri + net satış gelirleri − alış maliyetleri. Komisyon dahildir. Yeni alımların ana parası kazanç sayılmaz. Nakit bakiye, temettü ve enflasyon bu sürümde hesaba katılmaz.</p>
    <div className="ledger-actions"><IonButton fill="outline" onClick={() => history.push('/transactions', { fromPerformance: location.state?.fromPortfolio === true })}>İşlem geçmişi</IonButton><IonButton disabled={loading} onClick={reload}>Yenile</IonButton></div>
    {loading && <p role="status"><IonSpinner /> Tarihsel fiyatlar alınıyor…</p>}{error && <p role="alert" className="error-message">{error}</p>}
    {latest && <div className="ledger-grid"><div className="ledger-card"><span>Varlık değeri</span><strong>{formatMoney(latest.value)}</strong></div><div className="ledger-card"><span>Alışlar − net satış gelirleri</span><strong>{formatMoney(latest.netInvested)}</strong></div><div className="ledger-card"><span>Toplam K/Z · {formatDate(latest.date)}</span><strong className={pnlClass(latest.pnl)}>{formatSignedMoney(latest.pnl)}</strong></div></div>}
    {data && !data.points.length && <p className="notice">Performansı görmek için bir alış işlemi ekle veya işlem geçmişini aktar.</p>}
    {data?.warnings.map((w, i) => <p className="error-message" key={i}>{w}</p>)}
    {!!points.length && <div className="ledger-card"><div className="ledger-actions chart-heading"><h2>Toplam kâr/zarar (₺)</h2><IonSegment mode="ios" className="range-segment" value={range} onIonChange={e => setRange(String(e.detail.value ?? 'all'))} aria-label="Grafik dönemi">{RANGES.map(r => <IonSegmentButton key={r.value} value={r.value} aria-label={r.name}><IonLabel>{r.label}</IonLabel></IonSegmentButton>)}</IonSegment></div><PerformanceChart points={points} />
      <p className="muted">Grafik günlük fiyatlarla hesaplanır; bugünün noktası gün içi olabilir. Tatillerde en son bilinen kapanış kullanılır (en fazla 7 gün). Açılış kayıtları kendi tarihinden başlar. Eksik fiyatlar çizgide boşluk bırakır. Emtia değerleri vadeli fiyat ve kurdan türetilen yaklaşık değerlerdir.</p>
      <details><summary>Grafik verilerini göster</summary><div className="table-scroll csv-preview"><table className="ledger-table"><thead><tr><th>Tarih</th><th className="num">Varlık değeri</th><th className="num">Toplam K/Z</th><th>Eksik fiyat</th></tr></thead><tbody>{[...points].reverse().map(p => <tr key={p.date}><td>{formatDate(p.date)}</td><td className="num">{formatMoney(p.value)}</td><td className={`num ${pnlClass(p.pnl)}`}>{formatSignedMoney(p.pnl)}</td><td>{p.missing.join(', ') || '—'}</td></tr>)}</tbody></table></div></details>
    </div>}
  </div></IonContent></IonPage>;
};
export default PerformancePage;
