import { Holding } from './Holding';
export interface TradeInput { symbol: string; type: 'buy' | 'sell' | 'opening'; date: string; quantity: number; price: number; fee: number }
export interface Transaction extends TradeInput { id: string; sequence: number; realizedPnl: number }
export interface Portfolio { holdings: Holding[]; transactions: Transaction[]; realizedPnl: number; netInvested: number }
export interface PerformancePoint { date: string; value: number | null; netInvested: number; pnl: number | null; missing: string[] }
export interface Performance { points: PerformancePoint[]; warnings: string[] }
