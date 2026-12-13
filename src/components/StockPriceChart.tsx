import React, { useEffect, useId, useState } from 'react';
import { fetchPriceHistory, HistoryRange, PricePoint } from '../services/priceService';
import './StockPriceChart.css';

const ranges: [HistoryRange, string][] = [['5d', '1 hafta'], ['1mo', '1 ay'], ['3mo', '3 ay'], ['6mo', '6 ay'], ['1y', '1 yıl']];
const money = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = (t: number) => new Date(t * 1000).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' });

export default function StockPriceChart({ symbol, refreshKey, currentPrice }: { symbol: string; refreshKey: string; currentPrice: number | null }) {
  const gradientId = useId().replace(/:/g, '');
  const [range, setRange] = useState<HistoryRange>('5d');
  const [points, setPoints] = useState<PricePoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setPoints([]); setSelected(null);
    fetchPriceHistory(symbol, range, controller.signal).then(data => {
      if (!controller.signal.aborted) setPoints(data);
    }).catch(e => { if (!controller.signal.aborted) setError(e.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [symbol, range, refreshKey, retry]);
  const first = points[0], last = points[points.length - 1];
  const change = first && last ? last.price - first.price : 0;
  const low = points.length ? Math.min(...points.map(p => p.price)) : 0;
  const high = points.length ? Math.max(...points.map(p => p.price)) : 0;
  const padding = Math.max((high - low) * 0.12, high * 0.005, 0.01);
  const x = (p: PricePoint) => 12 + (last.timestamp === first.timestamp ? 0.5 : (p.timestamp - first.timestamp) / (last.timestamp - first.timestamp)) * 600;
  const y = (value: number) => 220 - (value - low + padding) / (high - low + 2 * padding) * 190;
  const active = points[selected ?? points.length - 1];
  const difference = active && currentPrice !== null && Number.isFinite(currentPrice) && currentPrice > 0
    ? (active.price - currentPrice) / currentPrice * 100 : null;
  const comparison = difference === null ? 'Güncel fiyat alınamadığı için karşılaştırılamıyor'
    : difference === 0 ? 'Güncel fiyatla aynı'
    : `Güncel fiyattan %${money(Math.abs(difference))} ${difference < 0 ? 'düşük' : 'yüksek'}`;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p)},${y(p.price)}`).join(' ');
  const selectPoint = (e: React.PointerEvent<SVGSVGElement>) => {
    const bounds = e.currentTarget.getBoundingClientRect();
    const target = (e.clientX - bounds.left) / bounds.width * 720;
    let nearest = 0;
    points.forEach((p, i) => { if (Math.abs(x(p) - target) < Math.abs(x(points[nearest]) - target)) nearest = i; });
    setSelected(nearest);
  };
  return <section className={`stock-chart ${change < 0 ? 'is-down' : ''}`} aria-label={`${symbol} fiyat geçmişi`}>
    <div className="stock-chart-header"><div><span className="stock-chart-eyebrow">PİYASA HAREKETİ</span><h2>Fiyat geçmişi</h2></div><span className="stock-chart-currency">TRY · Günlük</span></div>
    <div className="stock-chart-toolbar">
      <div className="stock-chart-value"><div className="stock-chart-price-row"><strong>{!loading && !error && active ? money(active.price) : '—'} <small>₺</small></strong>{selected !== null && !loading && !error && active && <span role="status" className={`stock-chart-comparison ${difference === null || difference === 0 ? '' : difference < 0 ? 'below-current' : 'above-current'}`}>{comparison}</span>}</div><span>{!loading && active ? `${selected === null ? 'Son fiyat · ' : ''}${date(active.timestamp)}` : 'Kapanış fiyatı'}</span>{selected !== null && difference !== null && <span>Güncel fiyat: {money(currentPrice!)} ₺</span>}</div>
    <div className="stock-chart-ranges" role="group" aria-label="Grafik dönemi">
      {ranges.map(([value, label]) => <button key={value} aria-pressed={range === value} onClick={() => setRange(value)}>{label}</button>)}
    </div>
    </div>
    {loading ? <div className="stock-chart-state" role="status"><span className="stock-chart-loader"/>Fiyat geçmişi yükleniyor…</div> : error ? <div className="stock-chart-state" role="alert"><p>{error}</p><button onClick={() => setRetry(n => n + 1)}>Tekrar dene</button></div> : points.length < 2 ? <div className="stock-chart-state">Bu döneme ait grafik için yeterli fiyat verisi yok.</div> : <>
      <div className="stock-chart-summary"><strong>{change >= 0 ? '↗' : '↘'} {change > 0 ? '+' : ''}{money(change / first.price * 100)}%</strong><span>{change > 0 ? '+' : ''}{money(change)} ₺ <span className="stock-chart-muted">· seçilen dönemde</span></span></div>
      <svg viewBox="0 0 720 265" preserveAspectRatio="none" role="slider" tabIndex={0} aria-label={`${symbol} grafiğinde tarih seç`} aria-valuemin={0} aria-valuemax={points.length - 1} aria-valuenow={selected ?? points.length - 1} aria-valuetext={`${date(active.timestamp)}, ${money(active.price)} Türk lirası, ${comparison}`} onKeyDown={e => {
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
          e.preventDefault();
          setSelected(e.key === 'Home' ? 0 : e.key === 'End' ? points.length - 1 : Math.max(0, Math.min(points.length - 1, (selected ?? points.length - 1) + (e.key === 'ArrowLeft' ? -1 : 1))));
        }
      }} onPointerDown={selectPoint} onPointerMove={selectPoint} onPointerLeave={() => setSelected(null)} onBlur={() => setSelected(null)}>
        <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-accent)" stopOpacity=".23"/><stop offset="100%" stopColor="var(--chart-accent)" stopOpacity="0"/></linearGradient></defs>
        {[low, (low + high) / 2, high].filter((v, i, a) => a.indexOf(v) === i).map(v => <g key={v}><line x1="12" x2="620" y1={y(v)} y2={y(v)} className="stock-chart-grid"/><text x="710" y={y(v) + 4} textAnchor="end">{money(v)}</text></g>)}
        <path d={`${path} L${x(last)},228 L${x(first)},228 Z`} fill={`url(#${gradientId})`}/>
        <path d={path} className="stock-chart-line"/>
        {active && <g>{selected !== null && <line x1={x(active)} x2={x(active)} y1="15" y2="228" className="stock-chart-crosshair"/>}<circle cx={x(active)} cy={y(active.price)} r="10" fill="var(--chart-accent)" opacity=".15"/><circle cx={x(active)} cy={y(active.price)} r="4" className="stock-chart-dot"/></g>}
        <text x="12" y="258">{date(first.timestamp)}</text><text x="612" y="258" textAnchor="end">{date(last.timestamp)}</text>
      </svg>
      <div className="stock-chart-footer"><span>Dönem içi <b>En düşük {money(low)} ₺</b><b>En yüksek {money(high)} ₺</b></span><span>Grafikte gezinerek fiyatları incele</span></div>
      <details className="stock-chart-note"><summary>Veri hakkında</summary><p>{range === '5d' ? 'Son 5 işlem günü. ' : ''}Değişim ilk ve son veri arasında hesaplanır. Günlük kapanış verileri; devam eden seansın son noktası gün içinde değişebilir. Temettü getirisi dahil değildir.</p></details>
    </>}
  </section>;
}
