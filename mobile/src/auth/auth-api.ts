import { apiRequest } from '../api/client';
import type { AuthSession, AuthUser } from '../api/types';
import { clearTokens, saveTokens } from './session-store';

/**
 * Inicia sesión y guarda los tokens en SecureStore. Lanza `ApiError` si las
 * credenciales fallan, en cuyo caso no guarda nada.
 */
export async function login(
  email: string,
  password: string,
): Promise<AuthUser> {
  const session = await apiRequest<AuthSession>('/auth/login', {
    method: 'POST',
    body: { email: email.trim(), password },
    auth: false,
  });
  await saveTokens({
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
  });
  return session.user;
}

/** Revoca la sesión en el servidor y siempre limpia los tokens locales. */
export async function logout(): Promise<void> {
  try {
    await apiRequest<void>('/auth/logout', { method: 'POST' });
  } finally {
    await clearTokens();
  }
}
