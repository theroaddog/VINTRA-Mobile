import axios, {
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { clearTokens, readTokens, saveTokens } from '../auth/session-store';
import { setCachedUser } from '../auth/session-user';
import type { ApiErrorDetail, RefreshRequest, TokenPair } from './types';

declare module 'axios' {
  export interface AxiosRequestConfig<D = any> {
    /** `false` para rutas públicas como el login: no envía ni renueva tokens. */
    vintraAuth?: boolean;
    /** `false` para no intentar renovar la sesión si responde 401. */
    retryOnUnauthorized?: boolean;
    _retry?: boolean;
  }
}

/** Todas las rutas de negocio del backend cuelgan de este prefijo. */
export const API_PREFIX = '/api/v1';

/** Mensajes para cada `code` del formato común de errores (ApiError en docs/openapi.yaml). */
export const ERROR_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: 'Hay datos con un formato no válido.',
  AUTHENTICATION_REQUIRED: 'Tu sesión no es válida. Vuelve a iniciar sesión.',
  FORBIDDEN: 'No tienes permisos para realizar esta operación.',
  NOT_FOUND: 'El recurso solicitado no existe.',
  CONFLICT: 'La operación entra en conflicto con los datos actuales.',
  REQUEST_ERROR: 'No se pudo procesar la solicitud.',
  INTERNAL_ERROR: 'El servidor tuvo un problema. Intenta de nuevo en unos minutos.',
  NETWORK_ERROR: 'No se pudo conectar con el servidor. Revisa tu conexión.',
  CONFIGURATION_ERROR:
    'Falta configurar EXPO_PUBLIC_API_URL en el archivo .env de mobile/.',
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];
  readonly requestId?: string;

  constructor(
    status: number,
    code: string,
    details: ApiErrorDetail[] = [],
    requestId?: string,
  ) {
    super(ERROR_MESSAGES[code] ?? ERROR_MESSAGES.REQUEST_ERROR);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    if (requestId !== undefined) {
      this.requestId = requestId;
    }
  }
}

/**
 * Origen del backend configurado en `EXPO_PUBLIC_API_URL` (solo origen, p. ej.
 * `http://192.168.1.10:3002`). Se recortan espacios y barras finales.
 */
export function apiBaseUrl(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL;
  const baseUrl = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
  if (!baseUrl) {
    throw new ApiError(0, 'CONFIGURATION_ERROR');
  }
  return baseUrl;
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** `false` para rutas públicas como el login: no envía ni renueva tokens. */
  auth?: boolean;
  /** `false` para no intentar renovar la sesión si responde 401. */
  retryOnUnauthorized?: boolean;
};

/**
 * El backend responde `404 NOT_FOUND` a una ruta que aún no implementa. Las
 * pantallas usan esto para mostrar "servicio pendiente" en lugar de un error.
 */
export function isPendingService(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 404 &&
    error.code === 'NOT_FOUND'
  );
}

export const apiClient = axios.create({
  headers: { Accept: 'application/json' },
});

let refreshing: Promise<boolean> | null = null;
let sessionExpiredHandler: (() => void) | null = null;
let sessionExpiredNotified = false;

/** La aplicación registra aquí qué hacer cuando la sesión ya no se puede renovar. */
export function onSessionExpired(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

/**
 * Limpia los tokens y avisa de la expiración una sola vez por sesión caducada.
 * El flag se marca de forma síncrona antes del primer `await` para que varias
 * peticiones concurrentes no limpien ni notifiquen dos veces.
 */
async function expireSession(): Promise<void> {
  if (sessionExpiredNotified) return;
  sessionExpiredNotified = true;
  await clearTokens();
  setCachedUser(null);
  sessionExpiredHandler?.();
}

function authorizationHeader(
  config: InternalAxiosRequestConfig,
): string | undefined {
  const headers = config.headers;
  const fromGetter =
    headers && typeof headers.get === 'function'
      ? headers.get('Authorization')
      : undefined;
  if (typeof fromGetter === 'string') return fromGetter;
  const record = headers as unknown as Record<string, unknown>;
  const key = Object.keys(record).find(
    (name) => name.toLowerCase() === 'authorization',
  );
  const value = key === undefined ? undefined : record[key];
  return typeof value === 'string' ? value : undefined;
}

apiClient.interceptors.request.use(async (config) => {
  config.baseURL = apiBaseUrl();
  if (config.vintraAuth !== false) {
    const tokens = await readTokens();
    if (tokens) {
      // Hay una sesión válida de nuevo; una expiración posterior debe avisar.
      sessionExpiredNotified = false;
      config.headers.set('Authorization', `Bearer ${tokens.accessToken}`);
    }
  }
  return config;
});

function apiErrorFromResponse(response: AxiosResponse): ApiError {
  const data: unknown = response.data;
  const record = (
    typeof data === 'object' && data !== null ? data : {}
  ) as Record<string, unknown>;
  const code = typeof record.code === 'string' ? record.code : 'REQUEST_ERROR';
  const details = Array.isArray(record.details)
    ? (record.details as ApiErrorDetail[])
    : [];
  const requestId =
    typeof record.requestId === 'string' ? record.requestId : undefined;
  return new ApiError(response.status, code, details, requestId);
}

/**
 * Pide un par de tokens nuevo con el refresh token. Si varias peticiones
 * reciben 401 a la vez, comparten una sola renovación: el refresh token es de
 * un solo uso y dos renovaciones simultáneas cerrarían la sesión.
 */
function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    refreshing = performRefresh().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function performRefresh(): Promise<boolean> {
  const tokens = await readTokens();
  if (!tokens) return false;
  try {
    const body: RefreshRequest = { refreshToken: tokens.refreshToken };
    const pair = await apiRequest<TokenPair>('/auth/refresh', {
      method: 'POST',
      body,
      auth: false,
      retryOnUnauthorized: false,
    });
    await saveTokens({
      accessToken: pair.accessToken,
      refreshToken: pair.refreshToken,
    });
    sessionExpiredNotified = false;
    return true;
  } catch {
    return false;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (error instanceof ApiError) {
      throw error;
    }

    if (!axios.isAxiosError(error) || !error.response) {
      throw new ApiError(0, 'NETWORK_ERROR');
    }

    const apiError = apiErrorFromResponse(error.response);
    const config = error.config;

    if (
      error.response.status !== 401 ||
      !config ||
      config.vintraAuth === false ||
      config.retryOnUnauthorized === false
    ) {
      throw apiError;
    }

    const tokens = await readTokens();
    if (tokens) {
      const sentAuthorization = authorizationHeader(config);
      if (sentAuthorization !== `Bearer ${tokens.accessToken}`) {
        // Otra petición ya renovó la sesión mientras esta 401 llegaba tarde:
        // reintenta con el token vigente sin consumir otro refresh.
        config._retry = true;
        return apiClient.request(config);
      }

      if (!config._retry) {
        config._retry = true;
        const refreshed = await refreshSession();
        if (refreshed) {
          return apiClient.request(config);
        }
      }
      await expireSession();
    }

    throw apiError;
  },
);

/** Llama a la API con el token de la sesión y renueva automáticamente ante un 401. */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const response = await apiClient.request<T>({
    url: `${API_PREFIX}${path}`,
    method: options.method ?? 'GET',
    data: options.body,
    vintraAuth: options.auth,
    retryOnUnauthorized: options.retryOnUnauthorized,
  });
  return response.data;
}
