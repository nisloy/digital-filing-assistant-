// Shared helpers for talking to the backend with the logged-in user's token.
export const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8080';

export function getToken() {
  return localStorage.getItem('authToken');
}

// fetch() that adds "Authorization: Bearer <token>".
// If the server says the login is no longer valid (401), the app logs out.
export async function authFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (res.status === 401) {
    window.dispatchEvent(new Event('auth:expired'));
  }
  return res;
}

// Turn a FastAPI error body into a readable message.
export async function errorMessage(res, fallback) {
  const data = await res.json().catch(() => null);
  const detail = data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  return fallback;
}

export function humanSize(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let size = bytes;
  while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
  return i === 0 ? `${size} B` : `${size.toFixed(1)} ${units[i]}`;
}
