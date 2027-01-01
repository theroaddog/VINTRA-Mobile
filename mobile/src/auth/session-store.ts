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
    candidate.accessToken.length > 0 &&
    typeof candidate.refreshToken === 'string' &&
    candidate.refreshToken.length > 0
  );
}

/** Borra la entrada corrupta tolerando errores de SecureStore. */
async function deleteCorruptSession(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(STORAGE_KEY);
  } catch {
    // No hay nada más que limpiar.
  }
}

/**
 * Devuelve `null` si no hay sesión guardada, si SecureStore falla o si el
 * contenido está corrupto (en cuyo caso elimina la entrada inválida).
 */
export async function readTokens(): Promise<StoredTokens | null> {
  let raw: string | null = null;
  try {
    raw = await SecureStore.getItemAsync(STORAGE_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    await deleteCorruptSession();
    return null;
  }

  if (!isTokens(parsed)) {
    await deleteCorruptSession();
    return null;
  }

  return { accessToken: parsed.accessToken, refreshToken: parsed.refreshToken };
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
