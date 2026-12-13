const API_BASE = '/api/auth';
const TOKEN_KEY = 'bist_auth_token';

export interface AuthUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  hasPassword: boolean;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token
    ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };
}

export async function register(
  email: string,
  firstName: string,
  lastName: string,
  password: string
): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, firstName, lastName, password }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Kayıt başarısız.');

  saveToken(data.token);
  return data;
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Giriş başarısız.');

  saveToken(data.token);
  return data;
}

export async function googleLogin(credential: string): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Google ile giriş başarısız.');

  saveToken(data.token);
  return data;
}

export async function updateProfile(
  email: string,
  firstName: string,
  lastName: string
): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/profile`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({ email, firstName, lastName }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Profil güncellenemedi.');

  saveToken(data.token);
  return data;
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const res = await fetch(`${API_BASE}/password`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({ currentPassword, newPassword }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Şifre değiştirilemedi.');
  if (data.token) saveToken(data.token);
}

export async function fetchMe(): Promise<AuthUser | null> {
  const token = getToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_BASE}/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.ok) {
      const data = await res.json();
      return data.user;
    }

    if (res.status === 401) {
      clearToken();
      return null;
    }

    return null;
  } catch {
    return null;
  }
}

