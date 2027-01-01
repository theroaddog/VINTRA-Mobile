import type { AuthUser } from '../api/types';

/**
 * Caché en memoria del usuario autenticado. No se persiste en SecureStore:
 * los datos de la cuenta solo viven mientras la app está abierta.
 */
let cachedUser: AuthUser | null = null;

export function getCachedUser(): AuthUser | null {
  return cachedUser;
}

export function setCachedUser(user: AuthUser | null): void {
  cachedUser = user;
}
