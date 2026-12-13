export interface Holding {
  id: string;
  symbol: string;
  quantity: number;
  avgBuyPrice: number;
}

export interface HoldingWithMarket extends Holding {
  currentPrice: number | null;
  previousClose: number | null;
  dailyChange: number | null;
  dailyChangePct: number | null;
  pnlAbs: number | null;
  pnlPct: number | null;
  marketValue: number | null;
}
