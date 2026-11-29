// The JWT is kept in sessionStorage: it survives a page refresh but is
// cleared when the tab closes. It is never stored in localStorage.
const KEY = 'medicore.token';

interface Claims {
  sub?: string;  // email
  role?: string;
  exp?: number;  // expiry, seconds since epoch
}

export function decodeClaims(token: string): Claims | null {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)) as Claims;
  } catch {
    return null;
  }
}

function isExpired(token: string): boolean {
  const claims = decodeClaims(token);
  return !claims?.exp || claims.exp * 1000 <= Date.now();
}

export function getToken(): string | null {
  const token = sessionStorage.getItem(KEY);
  if (token && isExpired(token)) {
    clearToken();
    return null;
  }
  return token;
}

export function saveToken(token: string): void {
  sessionStorage.setItem(KEY, token);
}

export function clearToken(): void {
  sessionStorage.removeItem(KEY);
}
