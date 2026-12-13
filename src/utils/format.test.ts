import { formatDate, formatMoney, formatNumber, formatSignedMoney, formatSignedPercent, pnlClass } from './format';

describe('display formatting', () => {
  it('formats money in Turkish style and shows a dash for missing values', () => {
    expect(formatMoney(1234.5)).toBe('1.234,50 ₺');
    expect(formatMoney(null)).toBe('—');
    expect(formatMoney(Number.NaN)).toBe('—');
  });

  it('always shows the sign of a profit or loss', () => {
    expect(formatSignedMoney(90)).toBe('+90,00 ₺');
    expect(formatSignedMoney(-3.456)).toBe('-3,46 ₺');
    expect(formatSignedMoney(0)).toBe('0,00 ₺');
    expect(formatSignedPercent(4.2)).toBe('+%4,20');
  });

  it('keeps up to four decimals for quantities', () => {
    expect(formatNumber(12.5)).toBe('12,5');
    expect(formatNumber(0.12345)).toBe('0,1235');
  });

  it('formats calendar dates without shifting the day', () => {
    expect(formatDate('2026-01-07')).toBe('7 Oca 2026');
    expect(formatDate('2026-12-31')).toBe('31 Ara 2026');
    expect(formatDate('not-a-date')).toBe('not-a-date');
  });

  it('picks the colour class from the sign', () => {
    expect(pnlClass(5)).toBe('pnl-profit');
    expect(pnlClass(-5)).toBe('pnl-loss');
    expect(pnlClass(0)).toBe('');
    expect(pnlClass(null)).toBe('');
  });
});
