import { request } from './client';

// POST /auth/login -> gateway -> auth-service /login
export function login(email: string, password: string): Promise<{ token: string }> {
  return request('/auth/login', { method: 'POST', body: { email, password }, auth: false });
}
