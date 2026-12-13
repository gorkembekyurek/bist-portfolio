import React from 'react';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButtons,
  IonButton,
  IonList,
  IonItem,
  IonLabel,
  IonIcon,
  IonToggle,
} from '@ionic/react';
import {
  sunnyOutline,
  moonOutline,
  phonePortraitOutline,
  refreshOutline,
  eyeOutline,
  gridOutline,
  colorPaletteOutline,
  arrowBackOutline,
} from 'ionicons/icons';
import {
  useAppSettings,
} from '../contexts/AppSettingsContext';
import { useHistory } from 'react-router';
import './AppSettingsPage.css';

const AppSettingsPage: React.FC = () => {
  const { settings, updateSettings, effectiveTheme } = useAppSettings();
  const history = useHistory();

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonButton onClick={() => history.goBack()} color="light">
              <IonIcon icon={arrowBackOutline} slot="icon-only" />
            </IonButton>
          </IonButtons>
          <IonTitle>Uygulama Ayarları</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent scrollEvents className="ion-padding">
        {/* Tema */}
        <div className="app-settings-section">
          <div className="app-settings-section-header">
            <IonIcon icon={colorPaletteOutline} />
            <span>Tema</span>
          </div>

          <div className="app-settings-theme-cards">
            <ThemeCard
              icon={sunnyOutline}
              label="Açık"
              active={settings.theme === 'light'}
              onClick={() => updateSettings({ theme: 'light' })}
            />
            <ThemeCard
              icon={moonOutline}
              label="Koyu"
              active={settings.theme === 'dark'}
              onClick={() => updateSettings({ theme: 'dark' })}
            />
            <ThemeCard
              icon={phonePortraitOutline}
              label="Sistem"
              active={settings.theme === 'system'}
              onClick={() => updateSettings({ theme: 'system' })}
            />
          </div>

          <div className="app-settings-theme-hint">
            Şu an aktif tema: <strong>{effectiveTheme === 'dark' ? 'Koyu' : 'Açık'}</strong>
            {settings.theme === 'system' && ' (Sistem teması takip ediliyor)'}
          </div>
        </div>

        {/* Görünüm */}
        <div className="app-settings-section">
          <div className="app-settings-section-header">
            <IonIcon icon={eyeOutline} />
            <span>Görünüm</span>
          </div>

          <IonList className="app-settings-list">
            <IonItem className="app-settings-toggle-item">
              <IonIcon icon={refreshOutline} slot="start" color="primary" />
              <IonLabel>
                <h2>Günlük Değişim Göster</h2>
                <p>Portföyde günlük fiyat değişimini göster</p>
              </IonLabel>
              <IonToggle
                slot="end"
                checked={settings.showDailyChange}
                onIonChange={(e) => updateSettings({ showDailyChange: e.detail.checked })}
              />
            </IonItem>

            <IonItem className="app-settings-toggle-item">
              <IonIcon icon={gridOutline} slot="start" color="primary" />
              <IonLabel>
                <h2>Kompakt Görünüm</h2>
                <p>Hisse kartlarını daha küçük göster</p>
              </IonLabel>
              <IonToggle
                slot="end"
                checked={settings.compactView}
                onIonChange={(e) => updateSettings({ compactView: e.detail.checked })}
              />
            </IonItem>
          </IonList>
        </div>
      </IonContent>
    </IonPage>
  );
};

interface ThemeCardProps {
  icon: string;
  label: string;
  active: boolean;
  onClick: () => void;
}

const ThemeCard: React.FC<ThemeCardProps> = ({ icon, label, active, onClick }) => (
  <div className={`theme-card ${active ? 'active' : ''}`} onClick={onClick}>
    <IonIcon icon={icon} className="theme-card-icon" />
    <span className="theme-card-label">{label}</span>
  </div>
);

export default AppSettingsPage;

