import { PriceAlert } from '../models/Alert';
import { api } from './api';
export async function loadAlerts(): Promise<PriceAlert[]> { return (await api<{data: PriceAlert[]}>('/api/alerts')).data; }
export async function addAlert(alert: PriceAlert): Promise<void> { await api('/api/alerts', { method: 'POST', body: JSON.stringify(alert) }); }
export async function removeAlert(id: string): Promise<void> { await api(`/api/alerts/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
export async function updateAlert(id: string, updates: Partial<PriceAlert>): Promise<void> { await api(`/api/alerts/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(updates) }); }
export async function markAlertFired(id: string): Promise<boolean> { return (await api<{claimed:boolean}>(`/api/alerts/${encodeURIComponent(id)}/fire`, { method: 'POST' })).claimed; }
