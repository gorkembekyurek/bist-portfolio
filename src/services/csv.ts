import { TradeInput } from '../models/Transaction';
export const CSV_HEADER = 'tarih;sembol;tur;adet;fiyat;komisyon';
export const csvTemplate = `${CSV_HEADER}\n2026-01-05;THYAO;alis;10;250,50;2,50\n2026-01-06;THYAO;satis;4;270;1\n`;
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());
function rows(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '');
  const delimiter = source.split(/\r?\n/)[0].includes(';') ? ';' : ',';
  const result: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '"') {
      if (quoted && source[i + 1] === '"') { cell += '"'; i++; }
      else if (!quoted && cell.trim()) throw new Error('CSV içinde geçersiz tırnak kullanımı.');
      else quoted = !quoted;
    } else if (!quoted && (ch === delimiter || ch === '\n' || ch === '\r')) {
      row.push(cell.trim()); cell = '';
      if (ch !== delimiter) { if (row.some(Boolean)) result.push(row); row = []; if (ch === '\r' && source[i + 1] === '\n') i++; }
    } else cell += ch;
  }
  if (quoted) throw new Error('CSV içinde kapatılmamış tırnak var.');
  row.push(cell.trim()); if (row.some(Boolean)) result.push(row);
  return result;
}
function decimal(value: string): number {
  if (!/^\d+(?:[.,]\d+)?$/.test(value)) return NaN;
  return Number(value.replace(',', '.'));
}
export function parseCsv(text: string): { trades: TradeInput[]; errors: string[] } {
  const parsed = rows(text);
  if (parsed.shift()?.map(s => s.toLowerCase()).join(';') !== CSV_HEADER) throw new Error(`Başlık şu sırada olmalı: ${CSV_HEADER}`);
  if (parsed.length > 2000) throw new Error('Bir dosyada en fazla 2000 işlem olabilir.');
  const trades: TradeInput[] = [], errors: string[] = [];
  parsed.forEach((row, i) => {
    const [date, rawSymbol, rawType, qty, price, fee] = row;
    const symbol = rawSymbol?.toUpperCase();
    const type = ({ alis: 'buy', alış: 'buy', buy: 'buy', satis: 'sell', satış: 'sell', sell: 'sell', acilis: 'opening', opening: 'opening' } as Record<string, TradeInput['type']>)[rawType?.toLowerCase()];
    const trade = { date, symbol, type, quantity: decimal(qty || ''), price: decimal(price || ''), fee: decimal(fee || '0') };
    if (row.length !== 6 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || date > today() || date < '1990-01-01' || !/^[A-Z0-9]{2,12}$/.test(symbol) || !type || !Number.isFinite(trade.quantity) || trade.quantity <= 0 || !Number.isFinite(trade.price) || trade.price <= 0 || !Number.isFinite(trade.fee) || trade.fee < 0) errors.push(`Satır ${i + 2}: tarih, sembol, tür veya sayısal alanlar geçersiz.`);
    else trades.push(trade);
  });
  if (!parsed.length) errors.push('Dosyada işlem bulunamadı.');
  return { trades, errors };
}
export function exportCsv(trades: TradeInput[]): string {
  return '\uFEFF' + CSV_HEADER + '\n' + trades.map(t => [t.date, t.symbol, t.type === 'sell' ? 'satis' : t.type === 'opening' ? 'acilis' : 'alis', t.quantity, t.price, t.fee].join(';')).join('\n');
}
export function downloadCsv(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
