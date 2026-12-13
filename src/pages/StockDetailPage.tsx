import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButtons,
  IonButton,
  IonIcon,
  IonSpinner,
  IonBadge,
  IonChip,
  IonList,
  IonItem,
  IonLabel,
  IonToggle,
  IonSelect,
  IonSelectOption,
  IonInput,
  IonText,
  IonAlert,
  IonRefresher,
  IonRefresherContent,
  useIonViewWillEnter,
} from '@ionic/react';
import {
  arrowBackOutline,
  refreshOutline,
  trendingUpOutline,
  trendingDownOutline,
  addOutline,
  trashOutline,
  createOutline,
  walletOutline,
  notificationsOutline,
  notificationsOffOutline,
  pricetagOutline,
  statsChartOutline,
  timeOutline,
} from 'ionicons/icons';
import { useHistory, useParams } from 'react-router';
import { fetchPrice } from '../services/priceService';
import { NAME_MAP, CATEGORY_LABELS, ALL_SYMBOLS } from '../data/symbols';
import { Holding } from '../models/Holding';
import { loadHoldings } from '../services/portfolioStorage';
import { PriceAlert, AlertDirection } from '../models/Alert';
import { loadAlerts, addAlert, removeAlert, updateAlert } from '../services/alertStorage';
import './StockDetailPage.css';
import StockPriceChart from '../components/StockPriceChart';

interface RouteParams {
  symbol: string;
}

type SymbolAlertType = 'price_target' | 'daily_change';

const StockDetailPage: React.FC = () => {
  const history = useHistory();
  const { symbol } = useParams<RouteParams>();
  const upperSymbol = symbol?.toUpperCase() ?? '';
  const stockName = NAME_MAP[upperSymbol] || upperSymbol;
  const entry = ALL_SYMBOLS.find((s) => s.code === upperSymbol);

  const [price, setPrice] = useState<number | null>(null);
  const [prevClose, setPrevClose] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState('');

  const [holding, setHolding] = useState<Holding | null>(null);
  const [error, setError] = useState('');

  const [allAlerts, setAllAlerts] = useState<PriceAlert[]>([]);
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [formType, setFormType] = useState<SymbolAlertType>('price_target');
  const [formDirection, setFormDirection] = useState<AlertDirection>('above');
  const [formValue, setFormValue] = useState('');
  const [formError, setFormError] = useState('');

  const loadPrice = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchPrice(upperSymbol);
      if (result) {
        setPrice(result.price);
        setPrevClose(result.previousClose);
        setError('');
        setLastUpdate(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      } else {
        setError('Güncel fiyat alınamadı. Önceki fiyat gösterilmiyor; tekrar deneyin.');
        setPrice(null); setPrevClose(null);
      }
    } catch {
      // keep old data
    } finally {
      setLoading(false);
    }
  }, [upperSymbol]);

  const loadAlertData = useCallback(async () => {
    const data = await loadAlerts();
    setAllAlerts(data);
  }, []);

  const loadHoldingData = useCallback(async () => {
    const all = await loadHoldings();
    const match = all.find((h) => h.symbol.toUpperCase() === upperSymbol);
    setHolding(match || null);
  }, [upperSymbol]);

  useEffect(() => {
    loadPrice();
    loadAlertData().catch(e => setError(e.message));
    loadHoldingData().catch(e => setError(e.message));
  }, [loadPrice, loadAlertData, loadHoldingData]);
  useIonViewWillEnter(() => {
    loadHoldingData().catch(e => setError(e.message));
    loadAlertData().catch(e => setError(e.message));
  }, [loadHoldingData, loadAlertData]);

  const dailyChange = price != null && prevClose != null ? price - prevClose : null;
  const dailyChangePct = price != null && prevClose != null && prevClose > 0
    ? ((price - prevClose) / prevClose) * 100
    : null;

  const pnlClass = (val: number | null) => {
    if (val == null || val === 0) return '';
    return val > 0 ? 'profit' : 'loss';
  };

  const formatMoney = (val: number) =>
    val.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // --- Alarm bölümü ---
  const alerts = useMemo(
    () => allAlerts.filter((a) => a.symbol?.toUpperCase() === upperSymbol),
    [allAlerts, upperSymbol]
  );

  const handleAddAlert = async () => {
    setFormError('');
    const val = parseFloat(formValue);
    if (isNaN(val) || val === 0) {
      setFormError('Geçerli bir değer girin.');
      return;
    }
    const newAlert: PriceAlert = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      type: formType,
      symbol: upperSymbol,
      direction: formDirection,
      targetValue: Math.abs(val),
      enabled: true,
      fired: false,
      createdAt: new Date().toISOString(),
    };
    try { await addAlert(newAlert);
    await loadAlertData();
    setShowAlertForm(false);
    setFormValue('');
    setFormError(''); } catch (e) { setFormError((e as Error).message); }
  };

  const handleDeleteAlert = async () => {
    if (deleteTarget) {
      await removeAlert(deleteTarget);
      setDeleteTarget(null);
      await loadAlertData();
    }
  };

  const handleToggleAlert = async (id: string, enabled: boolean) => {
    await updateAlert(id, { enabled });
    await loadAlertData();
  };

  const handleResetFired = async () => {
    for (const a of alerts.filter((x) => x.fired)) {
      await updateAlert(a.id, { fired: false, enabled: true });
    }
    await loadAlertData();
  };

  const firedCount = alerts.filter((a) => a.fired).length;

  const formatAlertDesc = (a: PriceAlert): string => {
    if (a.type === 'price_target') {
      return `${a.direction === 'above' ? '≥' : '≤'} ${a.targetValue.toFixed(2)} ₺`;
    }
    return `${a.direction === 'above' ? '↑ ≥' : '↓ ≥'} %${a.targetValue.toFixed(1)}`;
  };

  const holdingPnl = holding && price != null
    ? (price - holding.avgBuyPrice) * holding.quantity
    : null;
  const holdingPnlPct = holding && holding.avgBuyPrice > 0 && price != null
    ? ((price - holding.avgBuyPrice) / holding.avgBuyPrice) * 100
    : null;
  const holdingValue = holding && price != null
    ? price * holding.quantity
    : null;

  const handlePullRefresh = async (e: CustomEvent) => {
    await loadPrice();
    (e.target as HTMLIonRefresherElement).complete();
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonButton onClick={() => history.goBack()} color="light">
              <IonIcon icon={arrowBackOutline} slot="icon-only" />
            </IonButton>
          </IonButtons>
          <IonTitle>{upperSymbol}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={loadPrice} color="light" disabled={loading}>
              {loading ? <IonSpinner name="crescent" color="light" /> : <IonIcon icon={refreshOutline} slot="icon-only" />}
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent scrollEvents>{error && <p role="alert" className="error-message">{error}</p>}<IonButton fill="clear" routerLink="/transactions">İşlem geçmişi</IonButton>
        <IonRefresher slot="fixed" onIonRefresh={handlePullRefresh}>
          <IonRefresherContent pullingText="Yenilemek için aşağı çek" refreshingSpinner="crescent" />
        </IonRefresher>

        {/* Fiyat Kartı */}
        <div className="sd-price-card">
          <div className="sd-name-row">
            <span className="sd-stock-name">{stockName}</span>
            {entry && (
              <IonChip className="sd-category-chip" outline>
                {CATEGORY_LABELS[entry.category]}
              </IonChip>
            )}
          </div>

          <div className="sd-price-row">
            <span className="sd-current-price">
              {price != null ? `${formatMoney(price)} ₺` : '—'}
            </span>
            {dailyChangePct != null && (
              <IonBadge className={`sd-change-badge ${pnlClass(dailyChange)}`}>
                <IonIcon icon={dailyChange! >= 0 ? trendingUpOutline : trendingDownOutline} />
                {dailyChange! > 0 ? '+' : ''}{formatMoney(dailyChange!)} ₺ ({dailyChangePct > 0 ? '+' : ''}{dailyChangePct.toFixed(2)}%)
              </IonBadge>
            )}
          </div>

          <div className="sd-info-grid">
            <div className="sd-info-item">
              <span className="sd-info-label">Önceki Kapanış</span>
              <span className="sd-info-value">{prevClose != null ? `${formatMoney(prevClose)} ₺` : '—'}</span>
            </div>
            <div className="sd-info-item">
              <span className="sd-info-label">Günlük Değişim</span>
              <span className={`sd-info-value ${pnlClass(dailyChangePct)}`}>
                {dailyChangePct != null ? `${dailyChangePct > 0 ? '+' : ''}%${dailyChangePct.toFixed(2)}` : '—'}
              </span>
            </div>
            {entry?.ipoPrice != null && (
              <div className="sd-info-item">
                <span className="sd-info-label">Halka Arz Fiyatı</span>
                <span className="sd-info-value">{formatMoney(entry.ipoPrice)} ₺</span>
              </div>
            )}
            {entry?.ipoPrice != null && price != null && (
              <div className="sd-info-item">
                <span className="sd-info-label">Halka Arzdan K/Z</span>
                <span className={`sd-info-value ${pnlClass(price - entry.ipoPrice)}`}>
                  {price - entry.ipoPrice > 0 ? '+' : ''}{formatMoney(price - entry.ipoPrice)} ₺ ({(((price - entry.ipoPrice) / entry.ipoPrice) * 100).toFixed(2)}%)
                </span>
              </div>
            )}
          </div>
          {lastUpdate && (
            <div className="sd-last-update">
              <IonIcon icon={timeOutline} />
              Son güncelleme: {lastUpdate}
            </div>
          )}
        </div>

        <StockPriceChart key={upperSymbol} symbol={upperSymbol} refreshKey={lastUpdate} currentPrice={price} />

        {/* Portföy Bölümü */}
        {holding && (
          <div className="sd-section">
            <div className="sd-section-header">
              <IonIcon icon={walletOutline} />
              <span>Portföydeki Pozisyon</span>
            </div>
            <div className="sd-holding-card">
              <div className="sd-holding-grid">
                <div className="sd-holding-item">
                  <span className="sd-holding-label">Adet</span>
                  <span className="sd-holding-value">{holding.quantity} lot</span>
                </div>
                <div className="sd-holding-item">
                  <span className="sd-holding-label">Maliyet</span>
                  <span className="sd-holding-value">{formatMoney(holding.avgBuyPrice)} ₺</span>
                </div>
                <div className="sd-holding-item">
                  <span className="sd-holding-label">Piyasa Değeri</span>
                  <span className="sd-holding-value">
                    {holdingValue != null ? `${formatMoney(holdingValue)} ₺` : '—'}
                  </span>
                </div>
                <div className="sd-holding-item">
                  <span className="sd-holding-label">Kâr/Zarar</span>
                  <span className={`sd-holding-value ${pnlClass(holdingPnl)}`}>
                    {holdingPnl != null
                      ? `${holdingPnl > 0 ? '+' : ''}${formatMoney(holdingPnl)} ₺ (${holdingPnlPct! > 0 ? '+' : ''}${holdingPnlPct!.toFixed(2)}%)`
                      : '—'}
                  </span>
                </div>
              </div>
              <div className="sd-holding-actions">
                <IonButton
                  size="small"
                  fill="outline"
                  onClick={() => history.push(`/add?symbol=${upperSymbol}&type=buy`)}
                >
                  <IonIcon slot="start" icon={createOutline} />
                  Alış ekle
                </IonButton>
                <IonButton
                  size="small"
                  fill="outline"
                  color="danger"
                  onClick={() => history.push(`/add?symbol=${upperSymbol}&type=sell`)}
                >
                  <IonIcon slot="start" icon={trashOutline} />
                  Satış ekle
                </IonButton>
              </div>
            </div>
          </div>
        )}

        {/* Alarm Bölümü */}
        <div className="sd-section">
          <div className="sd-section-header">
            <IonIcon icon={notificationsOutline} />
            <span>Alarmlar</span>
            <IonButton
              size="small"
              fill="outline"
              className="sd-add-alert-btn"
              onClick={() => setShowAlertForm(!showAlertForm)}
            >
              <IonIcon slot="start" icon={addOutline} />
              Alarm Ekle
            </IonButton>
          </div>

          {firedCount > 0 && (
            <IonButton
              expand="block"
              fill="outline"
              color="warning"
              size="small"
              className="sd-reset-btn"
              onClick={() => { handleResetFired().catch(e => setError(e.message)); }}
            >
              <IonIcon slot="start" icon={refreshOutline} />
              Tetiklenenleri Sıfırla ({firedCount})
            </IonButton>
          )}

          {showAlertForm && (
            <div className="alerts-form-card">
              <div className="alerts-form-field">
                <label className="alerts-form-label">Alarm Türü</label>
                <IonSelect
                  value={formType}
                  onIonChange={(e) => setFormType(e.detail.value)}
                  interface="popover"
                  className="alerts-form-select"
                >
                  <IonSelectOption value="price_target">Fiyat Hedefi (₺)</IonSelectOption>
                  <IonSelectOption value="daily_change">Günlük Değişim (%)</IonSelectOption>
                </IonSelect>
              </div>

              <div className="alerts-form-field">
                <label className="alerts-form-label">Yön</label>
                <div className="alerts-direction-cards">
                  <div
                    className={`alerts-direction-card ${formDirection === 'above' ? 'active' : ''}`}
                    onClick={() => setFormDirection('above')}
                  >
                    <IonIcon icon={trendingUpOutline} />
                    <span>{formType === 'price_target' ? 'Üstüne Çıkınca' : 'Artış'}</span>
                  </div>
                  <div
                    className={`alerts-direction-card ${formDirection === 'below' ? 'active' : ''}`}
                    onClick={() => setFormDirection('below')}
                  >
                    <IonIcon icon={trendingDownOutline} />
                    <span>{formType === 'price_target' ? 'Altına Düşünce' : 'Düşüş'}</span>
                  </div>
                </div>
              </div>

              <div className="alerts-form-field">
                <label className="alerts-form-label">
                  {formType === 'price_target' ? 'Hedef Fiyat (₺)' : 'Eşik Değer (%)'}
                </label>
                <IonInput
                  type="number"
                  value={formValue}
                  placeholder={formType === 'daily_change' ? 'Ör: 5' : 'Ör: 100'}
                  onIonInput={(e) => setFormValue(e.detail.value || '')}
                  className="alerts-form-input"
                />
              </div>

              {formError && (
                <IonText color="danger" className="alerts-form-error">
                  <p>{formError}</p>
                </IonText>
              )}

              <div className="alerts-form-actions">
                <IonButton fill="outline" color="medium" onClick={() => setShowAlertForm(false)}>
                  İptal
                </IonButton>
                <IonButton onClick={handleAddAlert}>
                  <IonIcon slot="start" icon={addOutline} />
                  Ekle
                </IonButton>
              </div>
            </div>
          )}

          {alerts.length > 0 ? (
            <IonList className="alerts-list">
              {alerts.map((a) => (
                <IonItem key={a.id} className={`alerts-item ${a.fired ? 'fired' : ''}`} lines="full">
                  <IonIcon
                    icon={a.type === 'price_target' ? pricetagOutline : statsChartOutline}
                    slot="start"
                    color={a.fired ? 'warning' : a.enabled ? 'primary' : 'medium'}
                    className="alerts-item-icon"
                  />
                  <IonLabel>
                    <h2 className="alerts-item-title">
                      {a.type === 'price_target' ? 'Fiyat Hedefi' : 'Günlük Değişim'}
                      {a.fired && (
                        <IonBadge color="warning" className="alerts-fired-badge">Tetiklendi</IonBadge>
                      )}
                    </h2>
                    <p className="alerts-item-desc">{formatAlertDesc(a)}</p>
                  </IonLabel>
                  <IonToggle
                    slot="end"
                    checked={a.enabled}
                    disabled={a.fired}
                    onIonChange={(e) => { handleToggleAlert(a.id, e.detail.checked).catch(err => setError(err.message)); }}
                    className="alerts-toggle"
                  />
                  <IonButton
                    slot="end"
                    fill="clear"
                    color="danger"
                    size="small"
                    onClick={() => setDeleteTarget(a.id)}
                  >
                    <IonIcon icon={trashOutline} slot="icon-only" />
                  </IonButton>
                </IonItem>
              ))}
            </IonList>
          ) : (
            !showAlertForm && (
              <div className="sd-no-alerts">
                <IonIcon icon={notificationsOffOutline} />
                <span>Bu hisse için henüz alarm yok.</span>
              </div>
            )
          )}
        </div>

        <IonAlert
          isOpen={!!deleteTarget}
          header="Alarm Sil"
          message="Bu alarmı silmek istediğine emin misin?"
          buttons={[
            { text: 'İptal', role: 'cancel', handler: () => setDeleteTarget(null) },
            { text: 'Sil', role: 'destructive', handler: () => { handleDeleteAlert().catch(e => setError(e.message)); } },
          ]}
          onDidDismiss={() => setDeleteTarget(null)}
        />


      </IonContent>
    </IonPage>
  );
};

export default StockDetailPage;


