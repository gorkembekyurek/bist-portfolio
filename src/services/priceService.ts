import { getAuthHeaders } from './authService';
interface YahooQuoteMeta {
  regularMarketPrice: number;
  previousClose?: number;
  chartPreviousClose?: number;
  currency?: string;
  symbol?: string;
}

interface YahooQuoteIndicator {
  close: (number | null)[];
}

interface YahooChartResult {
  chart: {
    result: Array<{
      meta: YahooQuoteMeta;
      timestamp?: number[];
      indicators?: {
        quote?: YahooQuoteIndicator[];
      };
    }> | null;
    error: unknown;
  };
}

const YAHOO_BASE = '/api/yahoo';
export type HistoryRange = '5d' | '1mo' | '3mo' | '6mo' | '1y';
export interface PricePoint { timestamp: number; price: number }

export async function fetchPriceHistory(symbol: string, range: HistoryRange, signal?: AbortSignal): Promise<PricePoint[]> {
  const clean = symbol.trim().toUpperCase();
  // Commodity quotes require historical FX conversion; do not label USD data as TRY.
  if (COMMODITY_MAP[clean]) throw new Error('Emtialar için geçmiş fiyat grafiği henüz desteklenmiyor.');
  const code = clean.endsWith('.IS') ? clean : `${clean}.IS`;
  const response = await fetch(`${YAHOO_BASE}/v8/finance/chart/${encodeURIComponent(code)}?interval=1d&range=${range}`, {
    headers: getAuthHeaders(), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error('Fiyat geçmişi alınamadı. Tekrar deneyin.');
  const data: YahooChartResult = await response.json();
  const entry = data.chart?.result?.[0];
  if (!entry) throw new Error('Fiyat geçmişi alınamadı. Tekrar deneyin.');
  const closes = entry.indicators?.quote?.[0]?.close || [];
  return (entry.timestamp || []).flatMap((timestamp, index) => {
    const price = closes[index];
    return Number.isFinite(timestamp) && typeof price === 'number' && Number.isFinite(price) && price > 0 ? [{ timestamp, price }] : [];
  }).sort((a, b) => a.timestamp - b.timestamp);
}
const TROY_OUNCE_TO_GRAM = 31.1035;

interface CommodityDef {
  yahooFuturesSymbol: string;
  perGram: boolean;
}

const COMMODITY_MAP: Record<string, CommodityDef> = {
  XAGTRYG: { yahooFuturesSymbol: 'SI=F', perGram: true },
  XAUTRYG: { yahooFuturesSymbol: 'GC=F', perGram: true },
  XPTTRYG: { yahooFuturesSymbol: 'PL=F', perGram: true },
  XPDTRYG: { yahooFuturesSymbol: 'PA=F', perGram: true },
  XAGTRY:  { yahooFuturesSymbol: 'SI=F', perGram: false },
  XAUTRY:  { yahooFuturesSymbol: 'GC=F', perGram: false },
  XPTTRY:  { yahooFuturesSymbol: 'PL=F', perGram: false },
  XPDTRY:  { yahooFuturesSymbol: 'PA=F', perGram: false },
};

export interface PriceResult {
  price: number;
  previousClose: number | null;
}

function extractPreviousClose(result: YahooChartResult['chart']['result']): number | null {
  if (!result || result.length === 0) return null;
  const entry = result[0];
  const meta = entry.meta;

  if (typeof meta.previousClose === 'number' && meta.previousClose > 0 && isFinite(meta.previousClose)) {
    return meta.previousClose;
  }

  const closes = entry.indicators?.quote?.[0]?.close;
  if (closes && closes.length >= 2) {
    for (let i = closes.length - 2; i >= 0; i--) {
      const val = closes[i];
      if (typeof val === 'number' && val > 0 && isFinite(val)) {
        return val;
      }
    }
  }

  return null;
}

async function fetchYahooChart(yahooSymbol: string): Promise<PriceResult | null> {
  try {
    const url = `${YAHOO_BASE}/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=5d`;
    const res = await fetch(url, { headers: getAuthHeaders(), signal: AbortSignal.timeout(20000) });
    if (!res.ok) return null;
    const data: YahooChartResult = await res.json();

    const results = data?.chart?.result;
    if (!results || results.length === 0) return null;

    const meta = results[0].meta;
    const price = meta.regularMarketPrice;
    if (typeof price !== 'number' || !isFinite(price)) return null;

    const previousClose = extractPreviousClose(results);

    return { price, previousClose };
  } catch {
    return null;
  }
}

let cachedUsdTry: { price: number; previousClose: number | null; ts: number } | null = null;
const USDTRY_CACHE_MS = 60_000;

async function getUsdTry(): Promise<PriceResult | null> {
  if (cachedUsdTry && Date.now() - cachedUsdTry.ts < USDTRY_CACHE_MS) {
    return { price: cachedUsdTry.price, previousClose: cachedUsdTry.previousClose };
  }
  const data = await fetchYahooChart('USDTRY=X');
  if (data) {
    cachedUsdTry = { ...data, ts: Date.now() };
  }
  return data;
}

async function fetchCommodityPrice(
  _symbol: string,
  def: CommodityDef
): Promise<PriceResult | null> {
  const [commodity, usdtry] = await Promise.all([
    fetchYahooChart(def.yahooFuturesSymbol),
    getUsdTry(),
  ]);

  if (!commodity || !usdtry) return null;

  const divisor = def.perGram ? TROY_OUNCE_TO_GRAM : 1;
  const price = (commodity.price * usdtry.price) / divisor;
  const previousClose = commodity.previousClose !== null && usdtry.previousClose !== null ? (commodity.previousClose * usdtry.previousClose) / divisor : null;

  if (!isFinite(price) || (previousClose !== null && !isFinite(previousClose))) return null;

  return { price, previousClose };
}

export async function fetchPrice(symbol: string): Promise<PriceResult | null> {
  const clean = symbol.toUpperCase().trim();

  const commodityDef = COMMODITY_MAP[clean];
  if (commodityDef) {
    return fetchCommodityPrice(clean, commodityDef);
  }

  try {
    const yahooSymbol = clean.endsWith('.IS') ? clean : `${clean}.IS`;
    return await fetchYahooChart(yahooSymbol);
  } catch (err) {
    console.error(`[priceService] ${symbol} fiyat çekilemedi:`, err);
    return null;
  }
}

export interface PriceMap {
  [symbol: string]: PriceResult | null;
}

export async function fetchPrices(symbols: string[]): Promise<PriceMap> {
  const unique = Array.from(new Set(symbols.map(s => s.toUpperCase().trim())));
  const result: PriceMap = {};

  const hasCommodity = unique.some(s => s in COMMODITY_MAP);
  if (hasCommodity) {
    await getUsdTry();
  }

  const batches: string[][] = [];
  const BATCH_SIZE = 5;
  for (let i = 0; i < unique.length; i += BATCH_SIZE) {
    batches.push(unique.slice(i, i + BATCH_SIZE));
  }

  for (const batch of batches) {
    const promises = batch.map(async (sym) => {
      result[sym] = await fetchPrice(sym);
    });
    await Promise.all(promises);
  }

  return result;
}
