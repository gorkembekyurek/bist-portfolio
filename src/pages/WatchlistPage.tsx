import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  IonPage,
  IonContent,
  IonSearchbar,
  IonChip,
  IonIcon,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonAlert,
  IonBadge,
  IonButton,
} from '@ionic/react';
import {
  eyeOutline,
  closeCircleOutline,
  addCircleOutline,
  trendingUpOutline,
  trendingDownOutline,
  refreshOutline,
  rocketOutline,
  flameOutline,
  diamondOutline,
  timeOutline,
} from 'ionicons/icons';
import { loadWatchlist, addToWatchlist, removeFromWatchlist } from '../services/watchlistStorage';
import { fetchPrices, PriceMap } from '../services/priceService';
import { useAppSettings, RefreshInterval } from '../contexts/AppSettingsContext';
import './WatchlistPage.css';
import { ALL_SYMBOLS, NAME_MAP, IPO_2025, IPO_2026, COMMODITIES, POPULAR_SYMBOLS, SymbolCategory, SymbolEntry } from '../data/symbols';
const allSearchable = ALL_SYMBOLS;
const categoryMap: Record<SymbolCategory, SymbolEntry[]> = { ipo_dynamic: ALL_SYMBOLS.filter(s => s.category === 'ipo_dynamic'), ipo2025: IPO_2025, ipo2026: IPO_2026, commodities: COMMODITIES, popular: POPULAR_SYMBOLS };

const REFRESH_INTERVALS: Record<RefreshInterval, number | null> = {
  '10s': 10_000,
  '1m': 60_000,
  '5m': 300_000,
  'manual': null,
};

function safeNum(n: number | null | undefined): number | null {
  if (n == null || !isFinite(n) || isNaN(n)) return null;
  return n;
}

interface WatchItem {
  symbol: string;
  name: string;
  price: number | null;
  previousClose: number | null;
  dailyChange: number | null;
  dailyChangePct: number | null;
}

const WatchlistPage: React.FC = () => {
  const { settings } = useAppSettings();
  const refreshMs = useMemo(() => REFRESH_INTERVALS[settings.refreshInterval], [settings.refreshInterval]);
  const [error, setError] = useState('');
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [items, setItems] = useState<WatchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<SymbolCategory>('ipo2026');
  const [showAdd, setShowAdd] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<string>('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadList = useCallback(async () => {
    const list = await loadWatchlist();
    setWatchlist(list);
  }, []);

  useEffect(() => {
    loadList().catch(e => setError(e.message));
  }, [loadList]);

  const fetchData = useCallback(async () => {
    if (watchlist.length === 0) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const prices: PriceMap = await fetchPrices(watchlist);
      const enriched: WatchItem[] = watchlist.map((sym) => {
        const p = prices[sym];
        const price = safeNum(p?.price ?? null);
        const previousClose = safeNum(p?.previousClose ?? null);
        let dailyChange: number | null = null;
        let dailyChangePct: number | null = null;
        if (price != null && previousClose != null && previousClose > 0) {
          dailyChange = safeNum(price - previousClose);
          dailyChangePct = safeNum(((price - previousClose) / previousClose) * 100);
        }
        return {
          symbol: sym,
          name: NAME_MAP[sym] || sym,
          price,
          previousClose,
          dailyChange,
          dailyChangePct,
        };
      });
      setItems(enriched);
      setLastUpdate(new Date().toLocaleTimeString('tr-TR'));
    } catch {
      /* keep old data */
    } finally {
      setLoading(false);
    }
  }, [watchlist]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (watchlist.length > 0 && refreshMs != null) {
      timerRef.current = setInterval(fetchData, refreshMs);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [fetchData, watchlist, refreshMs]);

  const handleRefresh = async (e: CustomEvent) => {
    await fetchData();
    (e.target as HTMLIonRefresherElement).complete();
  };

  const handleAdd = async (code: string) => {
    setError('');
    try { await addToWatchlist(code);
    await loadList(); } catch (e) { setError((e as Error).message); }
  };

  const handleRemove = async (sym: string) => {
    setError('');
    try { await removeFromWatchlist(sym);
    await loadList(); } catch (e) { setError((e as Error).message); }
  };

  const filteredSymbols = searchTerm
    ? allSearchable.filter(
        (s) =>
          s.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
          s.name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : categoryMap[category] || [];

  const fmt = (n: number | null) =>
    n != null
      ? n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : '—';

  return (
    <IonPage>
      

      <IonContent scrollEvents className={`tab-content ${settings.compactView ? 'compact' : ''}`}>{error && <p role="alert" className="error-message">{error}</p>}
        <header className="tab-page-heading"><div><span className="tab-eyebrow">TAKİP LİSTESİ</span><h1>Takip ettiklerim</h1><p>İlgilendiğin varlıklar, tek bir yerde.</p></div><div className="tab-heading-actions"><IonButton onClick={() => setShowAdd(!showAdd)} aria-expanded={showAdd}><IonIcon slot="start" icon={showAdd ? closeCircleOutline : addCircleOutline}/>{showAdd ? "Kapat" : "Hisse ekle"}</IonButton><IonButton fill="outline" onClick={fetchData} disabled={loading} aria-label="Takip listesini yenile"><IonIcon slot="start" icon={refreshOutline}/>Yenile</IonButton></div></header><IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        {/* Hisse Ekleme Paneli */}
        {showAdd && (
          <div className="watchlist-add-panel">
            <IonSearchbar
              placeholder="Hisse kodu veya şirket adı ara..."
              value={searchTerm}
              onIonInput={(e) => setSearchTerm(e.detail.value || '')}
              className="watchlist-search"
            />

            {!searchTerm && (
              <IonSegment
                value={category}
                onIonChange={(e) => setCategory(e.detail.value as SymbolCategory)}
                className="watchlist-category-segment"
              >
                <IonSegmentButton value="ipo2026">
                  <IonIcon icon={rocketOutline} />
                  <IonLabel>2026</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="ipo2025">
                  <IonIcon icon={flameOutline} />
                  <IonLabel>2025</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="commodities">
                  <IonIcon icon={diamondOutline} />
                  <IonLabel>Emtia</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="popular">
                  <IonIcon icon={timeOutline} />
                  <IonLabel>Popüler</IonLabel>
                </IonSegmentButton>
              </IonSegment>
            )}

            <div className="watchlist-add-chips">
              {filteredSymbols.map((s) => {
                const inList = watchlist.includes(s.code);
                return (
                  <IonChip
                    key={s.code}
                    color={inList ? 'success' : 'medium'}
                    outline={!inList}
                    onClick={() => {
                      if (inList) {
                        handleRemove(s.code);
                      } else {
                        handleAdd(s.code);
                      }
                    }}
                    className="watchlist-chip-item"
                  >
                    <IonIcon icon={inList ? closeCircleOutline : addCircleOutline} />
                    <IonLabel>{s.code}</IonLabel>
                  </IonChip>
                );
              })}
            </div>
          </div>
        )}

        {/* Takip Listesi */}
        {watchlist.length === 0 && !showAdd ? (
          <div className="watchlist-empty">
            <IonIcon icon={eyeOutline} className="watchlist-empty-icon" />
            <h2>Takip Listeniz Boş</h2>
            <p>Hisse ekle butonuyla takip listeni oluşturmaya başla.</p>
          </div>
        ) : (
          <>
            {lastUpdate && watchlist.length > 0 && (
              <div className="watchlist-update-bar">
                <span>Son güncelleme: {lastUpdate}</span>
                {loading && <IonSpinner name="crescent" className="watchlist-spinner" />}
              </div>
            )}
            <div className="watchlist-items">
              {items.map((item) => {
                const trend =
                  item.dailyChange != null
                    ? item.dailyChange > 0
                      ? 'profit'
                      : item.dailyChange < 0
                      ? 'loss'
                      : ''
                    : '';
                return (
                  <div className="watchlist-card" key={item.symbol}>
                    <div className="watchlist-card-top">
                      <div className="watchlist-card-left">
                        <IonChip
                          className={`watchlist-symbol-chip ${trend}`}
                          color="medium"
                        >
                          {item.symbol}
                        </IonChip>
                        <span className="watchlist-name">{item.name}</span>
                      </div>
                      <IonButton
                        fill="clear"
                        size="small"
                        color="danger"
                        onClick={() => setDeleteTarget(item.symbol)}
                      >
                        <IonIcon icon={closeCircleOutline} slot="icon-only" />
                      </IonButton>
                    </div>

                    <div className="watchlist-card-bottom">
                      <div className="watchlist-price-col">
                        <span className="watchlist-price-label">Güncel Fiyat</span>
                        <span className="watchlist-price-value">
                          {item.price != null ? `${fmt(item.price)} ₺` : '—'}
                        </span>
                      </div>
                      <div className="watchlist-price-col">
                        <span className="watchlist-price-label">Önceki Kapanış</span>
                        <span className="watchlist-price-value">
                          {item.previousClose != null ? `${fmt(item.previousClose)} ₺` : '—'}
                        </span>
                      </div>
                      {settings.showDailyChange && <div className="watchlist-price-col watchlist-change-col">
                        <span className="watchlist-price-label">Günlük Değişim</span>
                        {item.dailyChange != null ? (
                          <div className={`watchlist-change-badge ${trend}`}>
                            <IonIcon
                              icon={trend === 'profit' ? trendingUpOutline : trendingDownOutline}
                              className="watchlist-change-icon"
                            />
                            <span>
                              {item.dailyChange > 0 ? '+' : ''}
                              {fmt(item.dailyChange)} ₺
                            </span>
                            <IonBadge className={`watchlist-pct-badge ${trend}`}>
                              {item.dailyChangePct != null
                                ? `${item.dailyChangePct > 0 ? '+' : ''}${item.dailyChangePct.toFixed(2)}%`
                                : ''}
                            </IonBadge>
                          </div>
                        ) : (
                          <span className="watchlist-price-value">—</span>
                        )}
                      </div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Silme onayı */}
        <IonAlert
          isOpen={!!deleteTarget}
          header="Takipten Çıkar"
          message={`${deleteTarget} sembolünü takip listenizden çıkarmak istiyor musunuz?`}
          buttons={[
            { text: 'İptal', role: 'cancel', handler: () => setDeleteTarget(null) },
            {
              text: 'Çıkar',
              role: 'destructive',
              handler: () => {
                if (deleteTarget) handleRemove(deleteTarget);
                setDeleteTarget(null);
              },
            },
          ]}
          onDidDismiss={() => setDeleteTarget(null)}
        />
      </IonContent>
    </IonPage>
  );
};

export default WatchlistPage;


