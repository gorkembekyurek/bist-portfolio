import { useEffect, useState } from 'react';
import { Redirect, Route } from 'react-router-dom';
import {
  IonApp,
  IonRouterOutlet,
  IonTabs,
  IonTabBar,
  IonTabButton,
  IonIcon,
  IonLabel,
  IonSpinner,
  setupIonicReact,
} from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { add, homeOutline, eyeOutline, receiptOutline, personCircleOutline } from 'ionicons/icons';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AppSettingsProvider } from './contexts/AppSettingsContext';
import { addDynamicSymbols } from './data/symbols';
import { fetchDynamicIPOs } from './services/ipoService';
import PortfolioPage from './pages/PortfolioPage';
import EditHoldingPage from './pages/EditHoldingPage';
import WatchlistPage from './pages/WatchlistPage';
import SettingsPage from './pages/SettingsPage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';
import AppSettingsPage from './pages/AppSettingsPage';
import StockDetailPage from './pages/StockDetailPage';
import SearchPage from './pages/SearchPage';
import LoginPage from './pages/LoginPage';
import TransactionsPage from './pages/TransactionsPage';
import CsvImportPage from './pages/CsvImportPage';
import PerformancePage from './pages/PerformancePage';
import AlertMonitor from './components/AlertMonitor';
import TabBarScrollBehavior from './components/TabBarScrollBehavior';
import TabTransition from './components/TabTransition';
import TabPressQueue from './components/TabPressQueue';
import AppRouter from './components/AppRouter';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

/**
 * Ionic Dark Mode
 * -----------------------------------------------------
 * For more info, please see:
 * https://ionicframework.com/docs/theming/dark-mode
 */

/* import '@ionic/react/css/palettes/dark.always.css'; */
import '@ionic/react/css/palettes/dark.class.css';
/* import '@ionic/react/css/palettes/dark.system.css'; */

/* Theme variables */
import '@fontsource-variable/inter';
import './theme/variables.css';
import './theme/design.css';

// The iOS look is used on every platform: the app is designed for phones only.
setupIonicReact({ mode: 'ios' });

const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [symbolsLoaded, setSymbolsLoaded] = useState(false);

  useEffect(() => {
    fetchDynamicIPOs().then(addDynamicSymbols).finally(() => setSymbolsLoaded(true));
  }, []);

  if (loading || (user && !symbolsLoaded)) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          background: 'var(--bg)',
        }}
      >
        <IonSpinner name="crescent" style={{ width: 40, height: 40, color: 'var(--ink)' }} />
      </div>
    );
  }

  if (!user) {
    return (
      <IonReactRouter>
        <IonRouterOutlet>
          <Route path="/login">
            <LoginPage />
          </Route>
          <Route>
            <Redirect to="/login" />
          </Route>
        </IonRouterOutlet>
      </IonReactRouter>
    );
  }

  return (
    <AppRouter>
      <TabBarScrollBehavior />
      <TabTransition />
      <TabPressQueue />
      <IonRouterOutlet>
        <Route
          path="/"
          render={() => (
            <IonTabs>
              <IonRouterOutlet>
                <Route exact path="/profile-settings"><ProfileSettingsPage /></Route>
                <Route exact path="/app-settings"><AppSettingsPage /></Route>
                <Route exact path="/transactions"><TransactionsPage /></Route>
                <Route exact path="/transactions/import"><CsvImportPage /></Route>
                <Route exact path="/performance"><PerformancePage /></Route>
                <Route exact path="/portfolio">
                  <PortfolioPage />
                </Route>
                <Route exact path="/watchlist">
                  <WatchlistPage />
                </Route>
                <Route exact path="/search">
                  <SearchPage />
                </Route>
                <Route exact path="/settings">
                  <SettingsPage />
                </Route>
                <Route exact path="/stock/:symbol">
                  <StockDetailPage />
                </Route>
                <Route exact path="/add">
                  <EditHoldingPage />
                </Route>
                <Route exact path="/edit/:id">
                  <EditHoldingPage />
                </Route>
                <Redirect exact from="/" to="/portfolio" />
              </IonRouterOutlet>

              {/* Floating dock: four destinations around a central "new trade" button. Search lives in the page headers. */}
              <IonTabBar slot="bottom" className="floating-tab-bar">
                <IonTabButton tab="portfolio" href="/portfolio">
                  <IonIcon icon={homeOutline} />
                  <IonLabel>Portföy</IonLabel>
                </IonTabButton>
                <IonTabButton tab="watchlist" href="/watchlist">
                  <IonIcon icon={eyeOutline} />
                  <IonLabel>Takip</IonLabel>
                </IonTabButton>
                <IonTabButton tab="add" href="/add" className="dock-add" aria-label="Yeni işlem">
                  <IonIcon icon={add} />
                </IonTabButton>
                <IonTabButton tab="transactions" href="/transactions">
                  <IonIcon icon={receiptOutline} />
                  <IonLabel>İşlemler</IonLabel>
                </IonTabButton>
                <IonTabButton tab="settings" href="/settings">
                  <IonIcon icon={personCircleOutline} />
                  <IonLabel>Ayarlar</IonLabel>
                </IonTabButton>
              </IonTabBar>
            </IonTabs>
          )}
        />
      </IonRouterOutlet>
    </AppRouter>
  );
};

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

const App: React.FC = () => (
  <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
    <IonApp>
      <AppSettingsProvider>
        <AuthProvider>
          <AlertMonitor />
          <AppContent />
        </AuthProvider>
      </AppSettingsProvider>
    </IonApp>
  </GoogleOAuthProvider>
);

export default App;
