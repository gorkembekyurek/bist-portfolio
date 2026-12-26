import React from 'react';
import {
  IonPage,
  IonContent,
  IonList,
  IonItem,
  IonLabel,
  IonIcon,
  IonNote,
  IonButton,
  IonSegment,
  IonSegmentButton,
} from '@ionic/react';
import {
  personCircleOutline,
  logOutOutline,
  chevronForwardOutline,
  colorPaletteOutline,
  timerOutline,
} from 'ionicons/icons';
import { useAuth } from '../contexts/AuthContext';
import { useAppSettings, RefreshInterval } from '../contexts/AppSettingsContext';
import './SettingsPage.css';

const THEME_LABELS: Record<string, string> = {
  light: 'Açık',
  dark: 'Koyu',
  system: 'Sistem',
};

const SettingsPage: React.FC = () => {
  const { user, logout } = useAuth();
  const { settings, updateSettings } = useAppSettings();

  return (
    <IonPage>
      

      <IonContent scrollEvents className="tab-content settings-content"><header className="tab-page-heading"><div><span className="tab-eyebrow">SANA ÖZEL</span><h1>Ayarlar</h1><p>Hesabını ve uygulama tercihlerini yönet.</p></div></header>
        {/* Kullanıcı Özeti */}
        <div className="settings-profile-card">
          <div className="settings-avatar">
            <IonIcon icon={personCircleOutline} />
          </div>
          <div className="settings-profile-info">
            <span className="settings-display-name">{user?.firstName} {user?.lastName}</span>
            <span className="settings-username">{user?.email}</span>
          </div>
        </div>

        {/* Hesap Kategorisi */}
        <div className="settings-section">
          <div className="settings-section-title">Hesap</div>
          <IonList lines="full" className="settings-list">
            <IonItem
              button
              detail={false}
              routerLink="/profile-settings"
              className="settings-item"
            >
              <IonIcon icon={personCircleOutline} slot="start" color="primary" />
              <IonLabel>
                <h2>Kullanıcı Bilgileri</h2>
                <p>E-posta, isim, soyisim ve şifre değiştir</p>
              </IonLabel>
              <IonIcon icon={chevronForwardOutline} slot="end" color="medium" />
            </IonItem>
          </IonList>
        </div>

        {/* Otomatik Yenileme */}
        <div className="settings-section">
          <div className="settings-section-title">
            <IonIcon icon={timerOutline} className="settings-section-title-icon" />
            Otomatik Yenileme
          </div>
          <div className="settings-refresh-segment-wrapper">
            <IonSegment
              mode="ios"
              value={settings.refreshInterval}
              onIonChange={(e) =>
                updateSettings({ refreshInterval: e.detail.value as RefreshInterval })
              }
            >
              <IonSegmentButton value="10s">
                <IonLabel>Sürekli</IonLabel>
              </IonSegmentButton>
              <IonSegmentButton value="1m">
                <IonLabel>1 dk</IonLabel>
              </IonSegmentButton>
              <IonSegmentButton value="5m">
                <IonLabel>5 dk</IonLabel>
              </IonSegmentButton>
              <IonSegmentButton value="manual">
                <IonLabel>Manuel</IonLabel>
              </IonSegmentButton>
            </IonSegment>
            <p className="settings-refresh-hint">
              Portföy ve takip listesi fiyatlarının ne sıklıkta güncelleneceğini belirler.
            </p>
          </div>
        </div>

        {/* Uygulama Ayarları Kategorisi */}
        <div className="settings-section">
          <div className="settings-section-title">Uygulama</div>
          <IonList lines="full" className="settings-list">
            <IonItem
              button
              detail={false}
              routerLink="/app-settings"
              className="settings-item"
            >
              <IonIcon icon={colorPaletteOutline} slot="start" color="primary" />
              <IonLabel>
                <h2>Uygulama Ayarları</h2>
                <p>Tema: {THEME_LABELS[settings.theme]}</p>
              </IonLabel>
              <IonIcon icon={chevronForwardOutline} slot="end" color="medium" />
            </IonItem>
            <IonItem className="settings-item">
              <IonLabel>
                <h2>Versiyon</h2>
              </IonLabel>
              <IonNote slot="end">1.0.0</IonNote>
            </IonItem>
          </IonList>
        </div>

        {/* Çıkış */}
        <div className="settings-logout-section">
          <IonButton
            expand="block"
            color="danger"
            fill="outline"
            className="settings-logout-btn"
            onClick={logout}
          >
            <IonIcon slot="start" icon={logOutOutline} />
            Çıkış Yap
          </IonButton>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default SettingsPage;
