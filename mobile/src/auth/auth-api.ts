import { apiRequest } from '../api/client';
import type { AuthSession, AuthUser } from '../api/types';
import { clearTokens, saveTokens } from './session-store';
import { setCachedUser } from './session-user';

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
  setCachedUser(session.user);
  return session.user;
}

/** Obtiene el usuario de la sesión actual desde `GET /auth/me`. */
export async function getCurrentUser(): Promise<AuthUser> {
  const user = await apiRequest<AuthUser>('/auth/me');
  setCachedUser(user);
  return user;
}

/**
 * Revoca la sesión en el servidor y siempre limpia los tokens y la caché
 * local. No intenta renovar el token si el access token ya venció.
 */
export async function logout(): Promise<void> {
  try {
    await apiRequest<void>('/auth/logout', {
      method: 'POST',
      retryOnUnauthorized: false,
    });
  } finally {
    await clearTokens();
    setCachedUser(null);
  }
}
