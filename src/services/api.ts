import { clearToken, getAuthHeaders } from './authService';
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try { res = await fetch(path, { ...init, signal: init.signal || AbortSignal.timeout(path.endsWith('/performance') ? 180000 : 30000), headers: { ...getAuthHeaders(), ...init.headers } }); }
  catch { throw new Error('Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.'); }
  if (res.status === 401) { clearToken(); window.dispatchEvent(new Event('auth-expired')); }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || `İşlem başarısız (${res.status}).`);
  if (body === null) throw new Error('Sunucudan geçersiz yanıt alındı.');
  return body as T;
}
