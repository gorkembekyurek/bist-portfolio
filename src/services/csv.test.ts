import { describe, expect, it } from 'vitest';
import { CSV_HEADER, parseCsv, exportCsv } from './csv';
describe('CSV transfer', () => {
  it('accepts BOM, CRLF, quoted decimal commas and Turkish names', () => {
    const parsed = parseCsv(`\uFEFF${CSV_HEADER}\r\n2026-01-05;thyao;alış;10;"250,50";2,5\r\n`);
    expect(parsed.errors).toEqual([]);
    expect(parsed.trades[0]).toMatchObject({ symbol: 'THYAO', type: 'buy', price: 250.5, fee: 2.5 });
  });
  it('round trips opening, buy and sell records', () => {
    const trades = (['opening','buy','sell'] as const).map(type => ({ symbol: 'THYAO', type, date: '2026-01-05', quantity: 2.5, price: 120.12, fee: 0 }));
    expect(parseCsv(exportCsv(trades))).toEqual({ trades, errors: [] });
  });
  it('reports invalid rows without hiding them', () => {
    const result = parseCsv(`${CSV_HEADER}\n2026-02-30;THYAO;alis;10;100;0\n2026-01-05;THYAO;satis;-1;100;0\n2026-01-05;=CMD;alis;10;100;0`);
    expect(result.errors).toHaveLength(3);
    expect(result.trades).toHaveLength(0);
  });
  it('rejects wrong headers, unclosed quotes, ambiguous thousands separators', () => {
    expect(() => parseCsv('foo;bar\na;b')).toThrow();
    expect(() => parseCsv(`${CSV_HEADER}\n"broken`)).toThrow();
    expect(parseCsv(`${CSV_HEADER}\n2026-01-05;THYAO;alis;10;1.000,50;0`).errors).toHaveLength(1);
  });
});
