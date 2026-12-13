export type AlertType = 'price_target' | 'daily_change';
export type AlertDirection = 'above' | 'below';

export interface PriceAlert {
  id: string;
  type: AlertType;
  symbol: string;
  direction: AlertDirection;
  targetValue: number;
  enabled: boolean;
  fired: boolean;
  createdAt: string;
}
