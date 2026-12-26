import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { IonPage, IonContent, IonButton, IonIcon, IonRefresher, IonRefresherContent } from '@ionic/react';
import { arrowDownOutline, chevronForwardOutline, searchOutline } from 'ionicons/icons';
import { Holding, HoldingWithMarket } from '../models/Holding';
import { loadPerformance, loadPortfolio } from '../services/portfolioStorage';
import { PerformancePoint } from '../models/Transaction';
import Sparkline from '../components/Sparkline';
import { fetchPrices, fetchPriceHistory, PriceMap } from '../services/priceService';
import { NAME_MAP } from '../data/symbols';
import { logoColor } from '../utils/logoColor';
import { useAuth } from '../contexts/AuthContext';
import { useAppSettings, RefreshInterval } from '../contexts/AppSettingsContext';


import { useHistory } from 'react-router';
import './PortfolioPage.css';
import './TransactionsPage.css';

const REFRESH_INTERVALS: Record<RefreshInterval, number | null> = {
  '10s': 10_000,
  '1m': 60_000,
  '5m': 300_000,
  'manual': null,
};

  const safeNum = (val: number | null | undefined): number | null => {
    if (val == null || !isFinite(val) || isNaN(val)) return null;
    return val;
  };

  const enrichHolding = (h: Holding, priceData: PriceMap): HoldingWithMarket => {
    const data = priceData[h.symbol.toUpperCase().trim()];
    const empty: HoldingWithMarket = {
      ...h,
      currentPrice: null,
      previousClose: null,
      dailyChange: null,
      dailyChangePct: null,
      pnlAbs: null,
      pnlPct: null,
      marketValue: null,
    };

    if (!data) return empty;

    const price = safeNum(data.price);
    const previousClose = safeNum(data.previousClose);
    if (price == null) return empty;

    const pnlAbs = safeNum((price - h.avgBuyPrice) * h.quantity);
    const pnlPct = h.avgBuyPrice > 0 ? safeNum(((price - h.avgBuyPrice) / h.avgBuyPrice) * 100) : null;

    const dailyChange = previousClose != null ? safeNum(price - previousClose) : null;
    const dailyChangePct =
      previousClose != null && previousClose > 0
        ? safeNum(((price - previousClose) / previousClose) * 100)
        : null;

    const marketValue = safeNum(price * h.quantity);

    return {
      ...h,
      currentPrice: price,
      previousClose,
      dailyChange,
      dailyChangePct,
      pnlAbs,
      pnlPct,
      marketValue,
    };
  };

const PortfolioPage: React.FC = () => {
  const [holdingQuery, setHoldingQuery] = useState('');
  const [holdingSort, setHoldingSort] = useState('value');
  const { user } = useAuth();
  const { settings } = useAppSettings();
  const refreshMode = settings.refreshInterval;
  const [holdings, setHoldings] = useState<HoldingWithMarket[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<string>('');

  const [error, setError] = useState('');
  const [realizedPnl, setRealizedPnl] = useState(0);
  const refreshing = useRef(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const history = useHistory();

  const loadAndRefresh = useCallback(async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    setLoading(true);
    setError('');
    try {
      const portfolio = await loadPortfolio();
      const baseHoldings = portfolio.holdings;
      setRealizedPnl(portfolio.realizedPnl);

      const symbols = Array.from(new Set(baseHoldings.map(h => h.symbol.toUpperCase().trim())));
      const prices = await fetchPrices(symbols);
      const enriched = baseHoldings.map(h => enrichHolding(h, prices));
      setHoldings(enriched);

      const now = new Date();
      setLastUpdate(
        now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );

    } catch (err) {
      console.error('Portföy yüklenirken hata:', err);
      setError((err as Error).message);
    } finally {
      setLoading(false);
      refreshing.current = false;
    }
  }, []);

  useEffect(() => {
    loadAndRefresh();
  }, [loadAndRefresh]);

  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    const ms = REFRESH_INTERVALS[refreshMode];
    if (ms) {
      intervalRef.current = setInterval(loadAndRefresh, ms);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [refreshMode, loadAndRefresh]);

  useEffect(() => {
    const unlisten = history.listen(() => {
      loadAndRefresh();
    });
    return () => unlisten();
  }, [history, loadAndRefresh]);


  const totalCost = holdings.reduce((sum, h) => sum + h.avgBuyPrice * h.quantity, 0);
  const completePrices = !error && holdings.every(h => h.marketValue !== null);
  const completeDaily = completePrices && holdings.every(h => h.dailyChange !== null);
  const totalValue = holdings.reduce((sum, h) => sum + (h.marketValue ?? 0), 0);
  const totalPnl = holdings.reduce((sum, h) => sum + (h.pnlAbs ?? 0), 0);
  const totalPnlPct = totalCost > 0 ? ((totalValue - totalCost) / totalCost) * 100 : 0;
  const visibleHoldings = holdings.filter(h => `${h.symbol} ${NAME_MAP[h.symbol] || ''}`.toLocaleLowerCase('tr-TR').includes(holdingQuery.toLocaleLowerCase('tr-TR'))).sort((a, b) => {
    if (holdingSort === 'symbol') return a.symbol.localeCompare(b.symbol, 'tr');
    const av = holdingSort === 'pnl' ? a.pnlAbs : a.marketValue;
    const bv = holdingSort === 'pnl' ? b.pnlAbs : b.marketValue;
    return av === null ? (bv === null ? 0 : 1) : bv === null ? -1 : bv - av;
  });
  const totalDailyChange = holdings.reduce(
    (sum, h) => sum + ((h.dailyChange ?? 0) * h.quantity),
    0
  );
  // Yesterday's closing value is today's value minus today's change.
  const previousValue = totalValue - totalDailyChange;
  const totalDailyChangePct = previousValue > 0 ? (totalDailyChange / previousValue) * 100 : null;

  // ----- Home chart: total profit/loss over the selected period. Profit/loss (not asset value)
  // is plotted so that new purchases do not show up as jumps that look like gains. -----
  const [performance, setPerformance] = useState<PerformancePoint[] | null>(null);
  const [performanceError, setPerformanceError] = useState(false);
  const [range, setRange] = useState('365');
  const loadChart = useCallback(async () => {
    setPerformanceError(false);
    try { setPerformance((await loadPerformance()).points); }
    catch { setPerformanceError(true); setPerformance([]); }
  }, []);
  useEffect(() => { void loadChart(); }, [loadChart]);
  const chartValues = useMemo(() => {
    const all = (performance || []).filter(p => p.pnl !== null);
    if (!all.length) return [];
    const cutoff = range === 'all' ? -Infinity : Date.parse(all[all.length - 1].date) - Number(range) * 86400000;
    return all.filter(p => Date.parse(p.date) >= cutoff).map(p => p.pnl as number);
  }, [performance, range]);

  // ----- Row sparklines: last month of closing prices per holding -----
  const [trends, setTrends] = useState<Record<string, number[]>>({});
  const symbolsKey = holdings.map(h => h.symbol.toUpperCase()).sort().join(',');
  useEffect(() => {
    const controller = new AbortController();
    const missing = symbolsKey.split(',').filter(sym => sym && !(sym in trends));
    missing.forEach(sym => {
      fetchPriceHistory(sym, '1mo', controller.signal)
        .then(points => setTrends(t => ({ ...t, [sym]: points.map(p => p.price) })))
        .catch(() => setTrends(t => ({ ...t, [sym]: [] })));
    });
    return () => controller.abort();
    // trends is intentionally left out: each symbol is fetched once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolsKey]);

  const handleRefresh = async (event: CustomEvent) => {
    await Promise.all([loadAndRefresh(), loadChart()]);
    (event.target as HTMLIonRefresherElement).complete();
  };

  const money = (val: number, digits = 2) =>
    val.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const signed = (val: number, digits = 2) => `${val > 0 ? '+' : val < 0 ? '−' : ''}${money(Math.abs(val), digits)}`;
  const signedPct = (val: number) => `${val > 0 ? '+' : val < 0 ? '−' : ''}%${money(Math.abs(val))}`;
  const tone = (val: number | null) => (val == null || val === 0 ? '' : val > 0 ? 'pnl-profit' : 'pnl-loss');
  const [whole, fraction] = money(totalValue).split(',');
  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toLocaleUpperCase('tr-TR') || '•';
  const RANGES = [{ value: '7', label: '1H', name: 'Son 1 hafta' }, { value: '30', label: '1A', name: 'Son 1 ay' }, { value: '90', label: '3A', name: 'Son 3 ay' }, { value: '365', label: '1Y', name: 'Son 1 yıl' }, { value: 'all', label: 'Tümü', name: 'Tüm dönem' }];

  return (
    <IonPage>
      <IonContent scrollEvents fullscreen className={`tab-content home-content ${settings.compactView ? 'compact' : ''}`}>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent pullingIcon={arrowDownOutline} pullingText="Yenilemek için aşağı çek" refreshingText="Güncelleniyor…" refreshingSpinner="crescent" />
        </IonRefresher>

        <header className="home-top">
          <h1>{user?.firstName ? `Merhaba, ${user.firstName}` : 'Portföy'}</h1>
          <button type="button" className="home-icon-btn" aria-label="Hisse ara" onClick={() => history.push('/search')}><IonIcon icon={searchOutline} /></button>
          <button type="button" className="home-avatar" aria-label="Ayarlar" onClick={() => history.push('/settings')}>{initials}</button>
        </header>

        {error && <p role="alert" className="error-message home-notice">{error} Gösterilen bilgiler son başarılı yüklemeden kalmış olabilir.</p>}
        {!completePrices && !error && holdings.length > 0 && <p role="status" className="notice home-notice">Bazı varlıkların fiyatı alınamadı. Toplam değer ve kâr/zarar eksik veriyle hesaplanmadı.</p>}

        <section className="home-total" aria-label="Portföy özeti">
          <span className="home-label">Toplam değer{lastUpdate && <> · {lastUpdate}</>}</span>
          <div className="home-amount">{completePrices ? <>{whole}<span>,{fraction} ₺</span></> : '—'}</div>
          <div className="home-change">
            {settings.showDailyChange && <span className={tone(totalDailyChange)}>
              {completeDaily ? `${signed(totalDailyChange)} ₺${totalDailyChangePct !== null ? ` (${signedPct(totalDailyChangePct)})` : ''}` : '—'}<em>bugün</em>
            </span>}
            <span className={tone(totalPnl)}>{completePrices ? `${signed(totalPnl, 0)} ₺` : '—'}<em>toplam getiri</em></span>
          </div>
        </section>

        <div className="home-chart">
          {performance === null
            ? <div className="home-chart-empty skeleton" aria-label="Grafik yükleniyor" />
            : chartValues.length > 1
              ? <Sparkline values={chartValues} fill strokeWidth={2.2} label={`Toplam kâr/zarar, ${RANGES.find(r => r.value === range)?.name.toLocaleLowerCase('tr-TR')}`} />
              : <div className="home-chart-empty">{performanceError ? 'Grafik şu an yüklenemedi.' : 'Grafik için yeterli geçmiş fiyat yok.'}</div>}
        </div>
        <div className="range-chips" role="group" aria-label="Grafik dönemi">
          {RANGES.map(r => <button key={r.value} type="button" aria-pressed={range === r.value} aria-label={r.name} onClick={() => setRange(r.value)}>{r.label}</button>)}
        </div>
        <div className="home-links">
          <IonButton fill="clear" size="small" onClick={() => history.push('/performance', { fromPortfolio: true })}>Performans grafiği <IonIcon slot="end" icon={chevronForwardOutline} /></IonButton>
          <IonButton fill="clear" size="small" routerLink="/transactions">İşlem geçmişi <IonIcon slot="end" icon={chevronForwardOutline} /></IonButton>
        </div>

        <div className="home-stats">
          <div className="home-stat"><span>Maliyet</span><strong>{money(totalCost)} ₺</strong></div>
          <div className="home-stat"><span>Açık pozisyon K/Z</span><strong className={tone(totalPnl)}>{completePrices ? `${signed(totalPnl)} ₺` : '—'}</strong>{completePrices && <small className={tone(totalPnlPct)}>{signedPct(totalPnlPct)}</small>}</div>
          <div className="home-stat"><span>Satışlardan gerçekleşen K/Z</span><strong className={tone(realizedPnl)}>{signed(realizedPnl)} ₺</strong></div>
        </div>

        <div className="home-list-head">
          <h2>Varlıklar</h2>
          <select className="home-sort" aria-label="Varlıkları sırala" value={holdingSort} onChange={e => setHoldingSort(e.target.value)}>
            <option value="value">Değere göre</option><option value="pnl">Kâr/zarara göre</option><option value="symbol">A–Z</option>
          </select>
        </div>
        {holdings.length > 8 && <input className="home-filter" type="search" aria-label="Portföyde ara" placeholder="Hisse veya şirket ara" value={holdingQuery} onChange={e => setHoldingQuery(e.target.value)} />}
        {holdings.length > 0 && visibleHoldings.length === 0 && <p className="home-empty" role="status">Aramana uygun varlık bulunamadı.</p>}

        {holdings.length > 0 && (
          <ul className="home-rows">
            {visibleHoldings.map(h => (
              <li key={h.id}>
                <button type="button" className="home-row" onClick={() => history.push(`/stock/${h.symbol.toUpperCase()}`)}
                  aria-label={`${NAME_MAP[h.symbol] || h.symbol}, ${h.marketValue != null ? `${money(h.marketValue)} lira` : 'fiyat yok'}`}>
                  <span className="home-logo" style={{ background: logoColor(h.symbol) }} aria-hidden="true">{h.symbol.slice(0, 2)}</span>
                  <span className="home-name"><b>{NAME_MAP[h.symbol] || h.symbol}</b><span>{h.symbol} · {h.quantity} lot</span></span>
                  <span className="home-spark">{(trends[h.symbol.toUpperCase()]?.length ?? 0) > 1 && <Sparkline values={trends[h.symbol.toUpperCase()]} />}</span>
                  <span className="home-value">
                    <b>{h.marketValue != null ? `${money(h.marketValue)} ₺` : '—'}</b>
                    <span className={tone(h.pnlAbs)}>{h.pnlAbs != null ? `${signed(h.pnlAbs, 0)} ₺` : '—'}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {holdings.length === 0 && !loading && (
          <div className="home-empty">
            <h2>Portföyün boş</h2>
            <p>Alttaki + butonuyla ilk işlemini ekle.</p>
          </div>
        )}
        {loading && holdings.length === 0 && <div className="home-empty" role="status">Fiyatlar yükleniyor…</div>}
      </IonContent>
    </IonPage>
  );
};

export default PortfolioPage;


