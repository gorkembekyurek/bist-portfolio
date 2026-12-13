import { afterEach, expect, it, vi } from 'vitest';
import { fetchPrice, fetchPriceHistory } from './priceService';
afterEach(() => { vi.unstubAllGlobals(); });
it('loads the selected period and keeps dates aligned when closing prices are missing', async () => {
  const request = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ chart: { result: [{ timestamp: [100, 200, 300, 400], indicators: { quote: [{ close: [10, null, 12, 0] }] } }] } }) });
  vi.stubGlobal('fetch', request);
  expect(await fetchPriceHistory('THYAO', '1y')).toEqual([{ timestamp: 100, price: 10 }, { timestamp: 300, price: 12 }]);
  expect(request.mock.calls[0][0]).toContain('THYAO.IS?interval=1d&range=1y');
});
it('reports history failures instead of presenting an empty successful chart', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
  await expect(fetchPriceHistory('THYAO', '5d')).rejects.toThrow('Fiyat geçmişi');
});
it('uses the previous daily close rather than the five-day chart baseline', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ chart: { result: [{ meta: { regularMarketPrice: 120, chartPreviousClose: 80 }, indicators: { quote: [{ close: [100, 110, 120] }] } }] } }) }));
  expect(await fetchPrice('THYAO')).toEqual({ price: 120, previousClose: 110 });
});
it('keeps missing previous close unknown instead of fabricating zero daily change', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ chart: { result: [{ meta: { regularMarketPrice: 120 } }] } }) }));
  expect(await fetchPrice('THYAO')).toEqual({ price: 120, previousClose: null });
});
it('keeps a provider failure distinct from a zero market price', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
  expect(await fetchPrice('THYAO')).toBeNull();
});
