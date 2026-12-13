import { PriceAlert } from '../models/Alert';
import { PriceMap } from './priceService';

export interface TriggeredAlert {
  alert: PriceAlert;
  message: string;
}

function safeNum(n: number | null | undefined): number | null {
  if (n == null || !isFinite(n) || isNaN(n)) return null;
  return n;
}

export function checkAlerts(
  alerts: PriceAlert[],
  priceMap: PriceMap
): TriggeredAlert[] {
  const triggered: TriggeredAlert[] = [];

  for (const alert of alerts) {
    if (!alert.enabled || alert.fired) continue;

    if (alert.type === 'price_target' && alert.symbol) {
      const data = priceMap[alert.symbol.toUpperCase()];
      const price = safeNum(data?.price);
      if (price == null) continue;

      const hit =
        alert.direction === 'above' ? price >= alert.targetValue : price <= alert.targetValue;

      if (hit) {
        const dir = alert.direction === 'above' ? 'üstüne çıktı' : 'altına düştü';
        triggered.push({
          alert,
          message: `${alert.symbol} fiyatı ${price.toFixed(2)} ₺ — hedef ${alert.targetValue.toFixed(2)} ₺ ${dir}`,
        });
      }
    }

    if (alert.type === 'daily_change' && alert.symbol) {
      const data = priceMap[alert.symbol.toUpperCase()];
      const price = safeNum(data?.price);
      const prevClose = safeNum(data?.previousClose);
      if (price == null || prevClose == null || prevClose === 0) continue;

      const pct = ((price - prevClose) / prevClose) * 100;

      const hit =
        alert.direction === 'above' ? pct >= alert.targetValue : pct <= -Math.abs(alert.targetValue);

      if (hit) {
        const dir = alert.direction === 'above' ? 'artış' : 'düşüş';
        triggered.push({
          alert,
          message: `${alert.symbol} günlük %${pct.toFixed(2)} ${dir} — eşik %${alert.targetValue.toFixed(1)}`,
        });
      }
    }
  }

  return triggered;
}

let audioCtx: AudioContext | null = null;

export function playAlertSound(): void {
  try {
    if (!audioCtx) {
      audioCtx = new AudioContext();
    }

    const playBeep = (startTime: number, freq: number, duration: number) => {
      const osc = audioCtx!.createOscillator();
      const gain = audioCtx!.createGain();
      osc.connect(gain);
      gain.connect(audioCtx!.destination);

      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.3, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    const now = audioCtx.currentTime;
    playBeep(now, 880, 0.15);
    playBeep(now + 0.2, 1100, 0.15);
    playBeep(now + 0.4, 880, 0.15);
  } catch {
    // Audio not available
  }
}
