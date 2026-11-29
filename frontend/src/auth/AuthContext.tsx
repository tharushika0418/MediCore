import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { login as loginRequest } from '../api/auth';
import { setUnauthorizedHandler } from '../api/client';
import { clearToken, decodeClaims, getToken, saveToken } from './token';

interface AuthContextValue {
  isAuthenticated: boolean;
  email: string | null;
  role: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(getToken);

  const logout = useCallback(() => {
    clearToken();
    setToken(null);
  }, []);

  // If any API call gets a 401, sign the user out (ProtectedRoute redirects to /login)
  useEffect(() => setUnauthorizedHandler(logout), [logout]);

  const login = useCallback(async (email: string, password: string) => {
    const { token } = await loginRequest(email, password);
    saveToken(token);
    setToken(token);
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const claims = token ? decodeClaims(token) : null;
    return {
      isAuthenticated: token !== null,
      email: claims?.sub ?? null,
      role: claims?.role ?? null,
      login,
      logout,
    };
  }, [token, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
