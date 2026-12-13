import { useEffect, useState } from 'react';
import { IonToast } from '@ionic/react';
import { useAuth } from '../contexts/AuthContext';
import { loadAlerts, markAlertFired } from '../services/alertStorage';
import { fetchPrices } from '../services/priceService';
import { checkAlerts, playAlertSound } from '../services/alertEngine';

// Runs while the app is open, independent of the currently selected page.
export default function AlertMonitor() {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!user) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const alerts = (await loadAlerts()).filter(a => a.enabled && !a.fired);
        if (stopped) return;
        if (alerts.length) {
          const prices = await fetchPrices(alerts.map(a => a.symbol));
          if (stopped) return;
          const triggered = checkAlerts(alerts, prices);
          const messages: string[] = [];
          for (const t of triggered) {
            if (stopped) return;
            if (await markAlertFired(t.alert.id)) messages.push(t.message);
          }
          if (messages.length && !stopped) { playAlertSound(); setMessage(messages.join('\n')); }
        }
      } catch (error) {
        console.warn('Alarm kontrolü sonraki döngüde yeniden denenecek:', (error as Error).message);
      } finally {
        if (!stopped) timer = setTimeout(check, 60000);
      }
    };
    void check();
    return () => { stopped = true; clearTimeout(timer); };
  }, [user]);
  return <IonToast isOpen={!!message} onDidDismiss={() => setMessage('')} header="Alarm tetiklendi" message={message} duration={8000} position="top" color="warning" buttons={[{ text: 'Tamam', role: 'cancel' }]} />;
}
