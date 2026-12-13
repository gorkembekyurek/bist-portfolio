import { api } from './api';
export async function loadWatchlist(): Promise<string[]> { return (await api<{data: string[]}>('/api/watchlist')).data; }
export async function addToWatchlist(symbol: string): Promise<void> { await api('/api/watchlist', { method: 'POST', body: JSON.stringify({ symbol }) }); }
export async function removeFromWatchlist(symbol: string): Promise<void> { await api(`/api/watchlist/${encodeURIComponent(symbol.toUpperCase().trim())}`, { method: 'DELETE' }); }
export async function isInWatchlist(symbol: string): Promise<boolean> { return (await loadWatchlist()).includes(symbol.toUpperCase().trim()); }
