import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  IonPage,
  IonContent,
  IonList,
  IonItem,
  IonButton,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonChip,
  IonBadge,
  IonText,
  IonNote,
} from '@ionic/react';
import { add, arrowDownOutline, trendingUpOutline, trendingDownOutline, chevronForwardOutline } from 'ionicons/icons';
import { Holding, HoldingWithMarket } from '../models/Holding';
import { loadPortfolio } from '../services/portfolioStorage';
import { fetchPrices, PriceMap } from '../services/priceService';
import { NAME_MAP } from '../data/symbols';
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

  const handlePullRefresh = async (event: CustomEvent) => {
    await loadAndRefresh();
    (event.target as HTMLIonRefresherElement).complete();
  };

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

  const formatMoney = (val: number) =>
    val.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const pnlClass = (val: number | null) => {
    if (val == null || val === 0) return '';
    return val > 0 ? 'profit' : 'loss';
  };

  const pnlSign = (val: number | null) => {
    if (val == null) return '';
    return val > 0 ? '+' : '';
  };

  return (
    <IonPage>
      <IonContent scrollEvents fullscreen className={settings.compactView ? 'compact' : ''}>
        {error && <p role="alert" className="error-message">{error} Gösterilen bilgiler son başarılı yüklemeden kalmış olabilir.</p>}
        {!completePrices && !error && <p role="status" className="notice">Bazı varlıkların fiyatı alınamadı. Toplam değer ve kâr/zarar eksik veriyle hesaplanmadı.</p>}
        <div className="portfolio-welcome"><div><span>GENEL BAKIŞ</span><h1>{user?.firstName ? `Merhaba, ${user.firstName}` : 'Yatırımların bir arada'}</h1><p>Portföyünün bugünkü görünümü.</p></div><IonButton routerLink="/add"><IonIcon slot="start" icon={add} />İşlem ekle</IonButton></div>
        <IonRefresher slot="fixed" onIonRefresh={handlePullRefresh}>
          <IonRefresherContent pullingIcon={arrowDownOutline} pullingText="Yenilemek için aşağı çek" refreshingText="Güncelleniyor…" refreshingSpinner="crescent" />
        </IonRefresher>

        {/* Özet Kartı */}
        <div className="summary-card portfolio-overview">
          <div className="summary-header">
            <span className="summary-title">Toplam portföy değeri</span>
            {lastUpdate && <IonNote className="last-update">Son: {lastUpdate}</IonNote>}
          </div>

          <div className="portfolio-total">{completePrices ? formatMoney(totalValue) : '—'} <small>₺</small></div>
          <div className="portfolio-overview-meta">{holdings.length} varlık <span>·</span> Türk lirası</div>
          <div className="summary-row portfolio-cost">
            <div className="summary-item">
              <span className="summary-label">Toplam Maliyet</span>
              <span className="summary-value">{formatMoney(totalCost)} ₺</span>
            </div>
          </div>

          <div className="summary-row">
            <div className="summary-item">
              <span className="summary-label">Açık Pozisyon Kâr/Zarar</span>
              <span className={`summary-value-big ${pnlClass(totalPnl)}`}>
                {completePrices ? `${pnlSign(totalPnl)}${formatMoney(totalPnl)} ₺` : '—'}
              </span>
              <span className={`summary-pct ${pnlClass(totalPnlPct)}`}>
                {completePrices ? `(${pnlSign(totalPnlPct)}${totalPnlPct.toFixed(2)}%)` : ''}
              </span>
            </div>
            {settings.showDailyChange && <div className="summary-item">
              <span className="summary-label">Günlük Değişim</span>
              <span className={`summary-value-big ${pnlClass(totalDailyChange)}`}>
                {completeDaily ? `${pnlSign(totalDailyChange)}${formatMoney(totalDailyChange)} ₺` : '—'}
              </span>
              <span className={`summary-pct ${pnlClass(totalDailyChange)}`}>
                {completeDaily && totalDailyChangePct !== null ? `(${pnlSign(totalDailyChangePct)}${totalDailyChangePct.toFixed(2)}%)` : ''}
              </span>
            </div>}
          </div>
          <div className="summary-row"><div className="summary-item"><span className="summary-label">Satışlardan gerçekleşen K/Z</span><span className={`summary-value ${pnlClass(realizedPnl)}`}>{pnlSign(realizedPnl)}{formatMoney(realizedPnl)} ₺</span></div></div>
        </div>
        <div className="portfolio-shortcuts"><IonButton fill="clear" onClick={() => history.push('/performance', { fromPortfolio: true })}>Performans grafiği <IonIcon slot="end" icon={chevronForwardOutline}/></IonButton><IonButton fill="clear" routerLink="/transactions">İşlem geçmişi / CSV <IonIcon slot="end" icon={chevronForwardOutline}/></IonButton></div>

        {/* Hisse Listesi */}
        <div className="portfolio-list-heading"><h2>Varlıklarım <span>{holdings.length}</span></h2><div className="portfolio-list-controls"><input type="search" aria-label="Portföyde ara" placeholder="Hisse veya şirket ara" value={holdingQuery} onChange={e => setHoldingQuery(e.target.value)}/><select aria-label="Varlıkları sırala" value={holdingSort} onChange={e => setHoldingSort(e.target.value)}><option value="value">Değer: yüksekten düşüğe</option><option value="pnl">Kâr/zarar: yüksekten düşüğe</option><option value="symbol">Sembol: A–Z</option></select></div></div>
        {holdings.length > 0 && visibleHoldings.length === 0 && <p className="portfolio-no-match" role="status">Aramana uygun varlık bulunamadı.</p>}
        {holdings.length > 0 ? (
          <IonList className="holdings-list">
            {visibleHoldings.map((h) => (
              <IonItem
                key={h.id}
                className="holding-item"
                lines="full"
                button
                detail={false}
                onClick={() => history.push(`/stock/${h.symbol.toUpperCase()}`)}
              >
                <div className="holding-row-wrapper">
                <div className="holding-content">
                  <div className="holding-top-row">
                    <div className="holding-symbol-area">
                      <IonChip
                        className={`symbol-chip ${pnlClass(h.pnlAbs)}`}
                        outline={false}
                      >
                        {h.symbol}
                      </IonChip>
                      <div className="holding-identity"><span className="holding-company">{NAME_MAP[h.symbol] || h.symbol}</span><span className="holding-qty">{h.quantity} lot</span></div>
                    </div>
                    <div className="holding-price-area">
                      <span className="current-price">
                        {h.currentPrice != null ? `${formatMoney(h.currentPrice)} ₺` : '—'}
                      </span>
                      {settings.showDailyChange && h.dailyChangePct != null && (
                        <IonBadge className={`daily-badge ${pnlClass(h.dailyChange)}`}>
                          <IonIcon
                            icon={h.dailyChange! >= 0 ? trendingUpOutline : trendingDownOutline}
                            className="badge-icon"
                          />
                          {pnlSign(h.dailyChangePct)}{h.dailyChangePct.toFixed(2)}%
                        </IonBadge>
                      )}
                    </div>
                  </div>

                  <div className="holding-detail-row">
                    <div className="detail-col">
                      <span className="detail-label">Maliyet</span>
                      <span className="detail-value">{formatMoney(h.avgBuyPrice)} ₺</span>
                    </div>
                    <div className="detail-col">
                      <span className="detail-label">Değer</span>
                      <span className="detail-value">
                        {h.marketValue != null ? `${formatMoney(h.marketValue)} ₺` : '—'}
                      </span>
                    </div>
                    <div className="detail-col">
                      <span className="detail-label">Kâr/Zarar</span>
                      <IonText className={pnlClass(h.pnlAbs)}>
                        <span className="detail-value-pnl">
                          {h.pnlAbs != null
                            ? `${pnlSign(h.pnlAbs)}${formatMoney(h.pnlAbs)} ₺`
                            : '—'}
                        </span>
                      </IonText>
                      {h.pnlPct != null && (
                        <span className={`detail-pct ${pnlClass(h.pnlPct)}`}>
                          ({pnlSign(h.pnlPct)}{h.pnlPct.toFixed(2)}%)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <IonIcon icon={chevronForwardOutline} className="holding-chevron" />
                </div>
              </IonItem>
            ))}
          </IonList>
        ) : (
          !loading && (
            <div className="empty-state">
              <IonIcon icon={trendingUpOutline} className="empty-icon" />
              <h2>Portföyün Boş</h2>
              <p>İşlem ekle butonuyla ilk yatırımını kaydet.</p>
            </div>
          )
        )}

        {loading && holdings.length === 0 && (
          <div className="loading-state">
            <IonSpinner name="crescent" />
            <p>Fiyatlar yükleniyor...</p>
          </div>
        )}


      </IonContent>
    </IonPage>
  );
};

export default PortfolioPage;


