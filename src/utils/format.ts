// Shared display formatting so every screen shows money, dates and P/L the same way.

const moneyFormat = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numberFormat = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 4 });
const dateFormat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });

/** 1234.5 → "1.234,50 ₺"; null → "—" */
export function formatMoney(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? '—' : `${moneyFormat.format(value)} ₺`;
}

/** Profit/loss with an explicit sign: 12 → "+12,00 ₺", -3 → "-3,00 ₺". */
export function formatSignedMoney(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${signOf(value)}${moneyFormat.format(Math.abs(value))} ₺`;
}

/** Percentage with an explicit sign: 4.2 → "+%4,20". */
export function formatSignedPercent(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '';
  return `${signOf(value)}%${moneyFormat.format(Math.abs(value))}`;
}

/** Quantities keep up to four decimals: 12.5 → "12,5". */
export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

/** Calendar date "2026-01-07" → "7 Oca 2026", without any timezone shift. */
export function formatDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return dateFormat.format(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

/** CSS class for a profit/loss value: "pnl-profit", "pnl-loss" or "". */
export function pnlClass(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value) || value === 0) return '';
  return value > 0 ? 'pnl-profit' : 'pnl-loss';
}

function signOf(value: number): string {
  if (value > 0) return '+';
  if (value < 0) return '-';
  return '';
}
