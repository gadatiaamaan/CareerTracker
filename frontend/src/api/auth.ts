import { request } from './client';

export interface AuthStatus {
  /** Whether the server requires sign-in (APP_PASSWORD is set). */
  authEnabled: boolean;
  authenticated: boolean;
}

export function getAuthStatus(): Promise<AuthStatus> {
  return request('/auth/status', { errorMessage: 'Failed to check sign-in status' });
}

export function login(password: string): Promise<void> {
  return request('/auth/login', { method: 'POST', body: { password }, errorMessage: 'Sign-in failed' });
}

export function logout(): Promise<void> {
  return request('/auth/logout', { method: 'POST', errorMessage: 'Sign-out failed' });
}
