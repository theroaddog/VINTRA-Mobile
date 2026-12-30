import * as SecureStore from 'expo-secure-store';

/**
 * Guarda los tokens de la sesión en `expo-secure-store` (Keychain en iOS,
 * Keystore en Android). Solo persiste los tokens, nunca la contraseña ni otros
 * datos de la cuenta.
 */
export type StoredTokens = { accessToken: string; refreshToken: string };

/** Caracteres permitidos por SecureStore: alfanuméricos, `.`, `-` y `_`. */
const STORAGE_KEY = 'vintra.session';

function isTokens(value: unknown): value is StoredTokens {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<StoredTokens>;
  return (
    typeof candidate.accessToken === 'string' &&
    typeof candidate.refreshToken === 'string'
  );
}

/** Devuelve `null` si no hay sesión guardada, si el contenido está corrupto o si SecureStore falla. */
export async function readTokens(): Promise<StoredTokens | null> {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isTokens(parsed)) return null;
    return { accessToken: parsed.accessToken, refreshToken: parsed.refreshToken };
  } catch {
    return null;
  }
}

/** Guarda solo el par de tokens, sin datos adicionales de la sesión. */
export async function saveTokens(tokens: StoredTokens): Promise<void> {
  const payload: StoredTokens = {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
  await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(payload));
}

/** Elimina la sesión guardada; tolera errores de SecureStore. */
export async function clearTokens(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(STORAGE_KEY);
  } catch {
    // No hay nada más que limpiar.
  }
}
