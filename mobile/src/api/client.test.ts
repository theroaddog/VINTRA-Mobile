import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import * as SecureStore from 'expo-secure-store';
import { getCachedUser, setCachedUser } from '../auth/session-user';
import {
  ApiError,
  ERROR_MESSAGES,
  apiBaseUrl,
  apiClient,
  apiRequest,
  onSessionExpired,
} from './client';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const STORAGE_KEY = 'vintra.session';
const API_URL = 'http://test.local:3002/';
const BASE_URL = 'http://test.local:3002';

const getItemAsyncMock = SecureStore.getItemAsync as jest.MockedFunction<
  typeof SecureStore.getItemAsync
>;
const setItemAsyncMock = SecureStore.setItemAsync as jest.MockedFunction<
  typeof SecureStore.setItemAsync
>;
const deleteItemAsyncMock = SecureStore.deleteItemAsync as jest.MockedFunction<
  typeof SecureStore.deleteItemAsync
>;

type MockRequest = {
  method: string;
  url: string;
  baseURL?: string;
  fullUrl: string;
  authorization?: string;
  body: unknown;
};

type MockReply =
  | {
      status: number;
      data?: unknown;
      statusText?: string;
      headers?: Record<string, string>;
    }
  | { networkError: unknown };

type MockHandler = (
  request: MockRequest,
  config: InternalAxiosRequestConfig,
) => MockReply | Promise<MockReply>;

type ErrorDetail = { field: string; reason: string };

type ErrorEnvelope = {
  statusCode: number;
  code: string;
  message: string;
  details: ErrorDetail[];
  requestId: string;
};

function apiErrorEnvelope(
  statusCode: number,
  code: string,
  requestId: string,
  details: ErrorDetail[] = [],
): ErrorEnvelope {
  return {
    statusCode,
    code,
    message: 'Error del servidor',
    details,
    requestId,
  };
}

type HeaderBag = {
  get?: (name: string) => unknown;
  [key: string]: unknown;
};

function readHeader(
  config: InternalAxiosRequestConfig,
  name: string,
): string | undefined {
  const headers = config.headers as unknown as HeaderBag;
  let value: unknown;
  if (typeof headers.get === 'function') {
    value = headers.get(name);
  }
  if (value === undefined || value === null) {
    const key = Object.keys(headers).find(
      (candidate) => candidate.toLowerCase() === name.toLowerCase(),
    );
    if (key !== undefined) {
      value = headers[key];
    }
  }
  if (value === undefined || value === null) {
    return undefined;
  }
  return Array.isArray(value) ? value.join(', ') : String(value);
}

function readBody(data: unknown): unknown {
  if (typeof data !== 'string') {
    return data;
  }
  try {
    return JSON.parse(data) as unknown;
  } catch {
    return data;
  }
}

function resolveUrl(config: InternalAxiosRequestConfig): string {
  const baseURL = (config.baseURL ?? '').replace(/\/+$/, '');
  const url = config.url ?? '';
  if (/^https?:\/\//i.test(url) || !baseURL) {
    return url;
  }
  return `${baseURL}${url.startsWith('/') ? url : `/${url}`}`;
}

function installMockAdapter(handler: MockHandler): MockRequest[] {
  const requests: MockRequest[] = [];
  const adapter: AxiosAdapter = async (config): Promise<AxiosResponse> => {
    const request: MockRequest = {
      method: (config.method ?? 'get').toUpperCase(),
      url: config.url ?? '',
      baseURL: config.baseURL,
      fullUrl: resolveUrl(config),
      authorization: readHeader(config, 'Authorization'),
      body: readBody(config.data),
    };
    requests.push(request);
    const reply = await handler(request, config);
    if ('networkError' in reply) {
      throw reply.networkError;
    }
    const response: AxiosResponse = {
      data: reply.data,
      status: reply.status,
      statusText: reply.statusText ?? '',
      headers: new AxiosHeaders(reply.headers ?? {}),
      config,
    };
    if (reply.status >= 200 && reply.status < 300) {
      return response;
    }
    throw new AxiosError(
      `Request failed with status code ${reply.status}`,
      'ERR_BAD_RESPONSE',
      config,
      null,
      response,
    );
  };
  apiClient.defaults.adapter = adapter;
  return requests;
}

function requestAt(requests: MockRequest[], index: number): MockRequest {
  const request = requests[index];
  if (!request) {
    throw new Error(`Expected a request at index ${index}`);
  }
  return request;
}

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Expected the promise to reject');
}

function createDeferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
} {
  let resolveCallback: ((value: T) => void) | undefined;
  const promise = new Promise<T>((resolve) => {
    resolveCallback = resolve;
  });
  return {
    promise,
    resolve: (value: T): void => {
      resolveCallback?.(value);
    },
  };
}

const originalAdapter = apiClient.defaults.adapter;
let memoryStore: Map<string, string>;
let previousApiUrl: string | undefined;

function seedTokens(accessToken: string, refreshToken: string): void {
  memoryStore.set(STORAGE_KEY, JSON.stringify({ accessToken, refreshToken }));
}

function storedTokens(): unknown {
  const raw = memoryStore.get(STORAGE_KEY);
  return raw === undefined ? undefined : (JSON.parse(raw) as unknown);
}

beforeEach(() => {
  previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
  process.env.EXPO_PUBLIC_API_URL = API_URL;
  memoryStore = new Map<string, string>();
  getItemAsyncMock.mockImplementation(
    async (key) => memoryStore.get(key) ?? null,
  );
  setItemAsyncMock.mockImplementation(async (key, value) => {
    memoryStore.set(key, value);
  });
  deleteItemAsyncMock.mockImplementation(async (key) => {
    memoryStore.delete(key);
  });
  setCachedUser(null);
  onSessionExpired(null);
});

afterEach(() => {
  setCachedUser(null);
  onSessionExpired(null);
  apiClient.defaults.adapter = originalAdapter;
  if (previousApiUrl === undefined) {
    delete process.env.EXPO_PUBLIC_API_URL;
  } else {
    process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
  }
});

describe('apiBaseUrl', () => {
  it('normalizes spaces and trailing slashes in EXPO_PUBLIC_API_URL', () => {
    process.env.EXPO_PUBLIC_API_URL = '  http://test.local:3002///  ';

    expect(apiBaseUrl()).toBe(BASE_URL);
  });

  it('throws CONFIGURATION_ERROR when EXPO_PUBLIC_API_URL is missing or blank', () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    expect(() => apiBaseUrl()).toThrow(ApiError);
    expect(() => apiBaseUrl()).toThrow(ERROR_MESSAGES.CONFIGURATION_ERROR);

    process.env.EXPO_PUBLIC_API_URL = '   ';
    expect(() => apiBaseUrl()).toThrow(ApiError);
  });
});

describe('apiRequest', () => {
  it('uses the base URL without trailing slash, prefixes /api/v1 and sends the stored access token', async () => {
    seedTokens('access-1', 'refresh-1');
    const requests = installMockAdapter(() => ({
      status: 200,
      data: { items: [{ id: 'route-1' }] },
    }));

    const result = await apiRequest<{ items: { id: string }[] }>('/routes');

    expect(result).toEqual({ items: [{ id: 'route-1' }] });
    expect(requests).toHaveLength(1);
    const request = requestAt(requests, 0);
    expect(request).toMatchObject({
      method: 'GET',
      url: '/api/v1/routes',
      baseURL: BASE_URL,
      fullUrl: `${BASE_URL}/api/v1/routes`,
      authorization: 'Bearer access-1',
    });
    expect(request.body).toBeUndefined();
  });

  it('rejects with CONFIGURATION_ERROR without calling the network when EXPO_PUBLIC_API_URL is missing', async () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    const requests = installMockAdapter(() => ({ status: 200, data: {} }));

    const error = await captureError(apiRequest('/routes'));

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.name).toBe('ApiError');
    expect(apiError.status).toBe(0);
    expect(apiError.code).toBe('CONFIGURATION_ERROR');
    expect(apiError.message).toContain('EXPO_PUBLIC_API_URL');
    expect(requests).toHaveLength(0);
  });

  it('maps a 409 envelope to an ApiError with code, details and requestId', async () => {
    installMockAdapter(() => ({
      status: 409,
      data: apiErrorEnvelope(409, 'CONFLICT', 'r-1'),
    }));

    const error = await captureError(apiRequest('/routes'));

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(409);
    expect(apiError.code).toBe('CONFLICT');
    expect(apiError.details).toEqual([]);
    expect(apiError.requestId).toBe('r-1');
    expect(apiError.message).toBe(ERROR_MESSAGES.CONFLICT);
    expect(apiError.message).toMatch(/conflicto/i);
  });

  it('preserves the details of a 400 validation envelope', async () => {
    const details = [
      { field: 'plate', reason: 'Debe contener seis caracteres.' },
    ];
    installMockAdapter(() => ({
      status: 400,
      data: apiErrorEnvelope(400, 'VALIDATION_ERROR', 'r-2', details),
    }));

    const error = await captureError(
      apiRequest('/routes', { method: 'POST', body: { name: 'Ruta Norte' } }),
    );

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe('VALIDATION_ERROR');
    expect(apiError.details).toEqual(details);
    expect(apiError.requestId).toBe('r-2');
    expect(apiError.message).toMatch(/formato no válido/i);
  });

  it('falls back to REQUEST_ERROR when the error body has no valid code', async () => {
    installMockAdapter(() => ({
      status: 502,
      data: '<html>Bad Gateway</html>',
    }));

    const error = await captureError(apiRequest('/routes'));

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(502);
    expect(apiError.code).toBe('REQUEST_ERROR');
    expect(apiError.details).toEqual([]);
    expect(apiError.requestId).toBeUndefined();
    expect(apiError.message).toBe(ERROR_MESSAGES.REQUEST_ERROR);
  });

  it('maps a network failure without response to NETWORK_ERROR', async () => {
    installMockAdapter(() => ({ networkError: new Error('Network Error') }));

    const error = await captureError(apiRequest('/routes'));

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(0);
    expect(apiError.code).toBe('NETWORK_ERROR');
    expect(apiError.details).toEqual([]);
    expect(apiError.requestId).toBeUndefined();
    expect(apiError.message).toBe(ERROR_MESSAGES.NETWORK_ERROR);
    expect(apiError.message).toMatch(/no se pudo conectar/i);
  });

  it('maps an AxiosError without response to NETWORK_ERROR', async () => {
    installMockAdapter((_request, config) => ({
      networkError: new AxiosError(
        'timeout of 5000ms exceeded',
        'ECONNABORTED',
        config,
      ),
    }));

    const error = await captureError(apiRequest('/routes'));

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(0);
    expect(apiError.code).toBe('NETWORK_ERROR');
    expect(apiError.message).toBe(ERROR_MESSAGES.NETWORK_ERROR);
  });

  it('refreshes the session once on 401 and retries the original request with the new token', async () => {
    seedTokens('access-1', 'refresh-1');
    const requests = installMockAdapter((request) => {
      if (request.fullUrl === `${BASE_URL}/api/v1/auth/refresh`) {
        return {
          status: 200,
          data: { accessToken: 'access-2', refreshToken: 'refresh-2' },
        };
      }
      if (
        request.fullUrl === `${BASE_URL}/api/v1/routes` &&
        request.authorization === 'Bearer access-2'
      ) {
        return { status: 200, data: { items: ['route-1'] } };
      }
      if (request.fullUrl === `${BASE_URL}/api/v1/routes`) {
        return {
          status: 401,
          data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-401'),
        };
      }
      return {
        status: 500,
        data: apiErrorEnvelope(500, 'INTERNAL_ERROR', 'r-500'),
      };
    });

    const result = await apiRequest<{ items: string[] }>('/routes');

    expect(result).toEqual({ items: ['route-1'] });
    expect(requests).toHaveLength(3);
    expect(requestAt(requests, 0)).toMatchObject({
      method: 'GET',
      fullUrl: `${BASE_URL}/api/v1/routes`,
      authorization: 'Bearer access-1',
    });
    const refresh = requestAt(requests, 1);
    expect(refresh).toMatchObject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      baseURL: BASE_URL,
      fullUrl: `${BASE_URL}/api/v1/auth/refresh`,
      body: { refreshToken: 'refresh-1' },
    });
    expect(refresh.authorization).toBeUndefined();
    expect(requestAt(requests, 2)).toMatchObject({
      method: 'GET',
      fullUrl: `${BASE_URL}/api/v1/routes`,
      authorization: 'Bearer access-2',
    });
    expect(storedTokens()).toEqual({
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
    });
  });

  it('shares a single refresh call across concurrent 401 responses', async () => {
    seedTokens('access-1', 'refresh-1');
    const requests = installMockAdapter((request) => {
      if (request.fullUrl === `${BASE_URL}/api/v1/auth/refresh`) {
        return {
          status: 200,
          data: { accessToken: 'access-2', refreshToken: 'refresh-2' },
        };
      }
      if (request.authorization === 'Bearer access-2') {
        return {
          status: 200,
          data: { id: request.url.split('/').pop() },
        };
      }
      return {
        status: 401,
        data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-401'),
      };
    });

    const [firstResult, secondResult] = await Promise.all([
      apiRequest<{ id: string }>('/routes/route-1'),
      apiRequest<{ id: string }>('/routes/route-2'),
    ]);

    expect(firstResult).toEqual({ id: 'route-1' });
    expect(secondResult).toEqual({ id: 'route-2' });

    const refreshRequests = requests.filter(
      (request) => request.url === '/api/v1/auth/refresh',
    );
    expect(refreshRequests).toHaveLength(1);
    expect(refreshRequests[0]?.body).toEqual({ refreshToken: 'refresh-1' });

    const routeRequests = requests.filter((request) =>
      request.url.startsWith('/api/v1/routes/'),
    );
    expect(routeRequests).toHaveLength(4);
    expect(
      routeRequests.filter(
        (request) => request.authorization === 'Bearer access-1',
      ),
    ).toHaveLength(2);
    expect(
      routeRequests.filter(
        (request) => request.authorization === 'Bearer access-2',
      ),
    ).toHaveLength(2);
    expect(storedTokens()).toEqual({
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
    });
  });

  it('clears tokens and notifies session expiry when the refresh is rejected', async () => {
    seedTokens('access-1', 'refresh-1');
    const onExpired = jest.fn();
    onSessionExpired(onExpired);
    const requests = installMockAdapter((request) => {
      if (request.url === '/api/v1/auth/refresh') {
        return {
          status: 401,
          data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-refresh'),
        };
      }
      return {
        status: 401,
        data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-original'),
      };
    });

    const error = await captureError(apiRequest('/routes'));

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(401);
    expect(apiError.code).toBe('AUTHENTICATION_REQUIRED');
    expect(apiError.requestId).toBe('r-original');
    expect(requests.map((request) => request.url)).toEqual([
      '/api/v1/routes',
      '/api/v1/auth/refresh',
    ]);
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
    expect(memoryStore.size).toBe(0);
  });

  it('clears the cached user when the session expires after a failed refresh', async () => {
    seedTokens('expired-access', 'expired-refresh');
    setCachedUser({
      id: 'u-expired',
      firstName: 'Wainer',
      lastName: 'Arroyo',
      roles: ['OP'],
    });
    const onExpired = jest.fn();
    onSessionExpired(onExpired);
    installMockAdapter((request) => {
      if (request.url === '/api/v1/auth/refresh') {
        return {
          status: 401,
          data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-refresh'),
        };
      }
      return {
        status: 401,
        data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-original'),
      };
    });

    const error = await captureError(apiRequest('/routes'));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('AUTHENTICATION_REQUIRED');
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
    expect(memoryStore.size).toBe(0);
    expect(getCachedUser()).toBeNull();
  });

  it('clears tokens and notifies session expiry when the refresh fails with a network error', async () => {
    seedTokens('access-1', 'refresh-1');
    const onExpired = jest.fn();
    onSessionExpired(onExpired);
    installMockAdapter((request) => {
      if (request.url === '/api/v1/auth/refresh') {
        return { networkError: new Error('Network Error') };
      }
      return {
        status: 401,
        data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-original'),
      };
    });

    const error = await captureError(apiRequest('/routes'));

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(401);
    expect(apiError.code).toBe('AUTHENTICATION_REQUIRED');
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
    expect(memoryStore.size).toBe(0);
  });

  it('clears tokens and notifies session expiry when the retried request also returns 401', async () => {
    seedTokens('access-1', 'refresh-1');
    const onExpired = jest.fn();
    onSessionExpired(onExpired);
    const requests = installMockAdapter((request) => {
      if (request.url === '/api/v1/auth/refresh') {
        return {
          status: 200,
          data: { accessToken: 'access-2', refreshToken: 'refresh-2' },
        };
      }
      return {
        status: 401,
        data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-retry'),
      };
    });

    const error = await captureError(apiRequest('/routes'));

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(401);
    expect(apiError.code).toBe('AUTHENTICATION_REQUIRED');
    expect(apiError.requestId).toBe('r-retry');
    expect(requests.map((request) => request.url)).toEqual([
      '/api/v1/routes',
      '/api/v1/auth/refresh',
      '/api/v1/routes',
    ]);
    expect(requestAt(requests, 2).authorization).toBe('Bearer access-2');
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(memoryStore.size).toBe(0);
  });

  it('does not refresh, clear tokens or notify session expiry for a public request that returns 401', async () => {
    seedTokens('access-1', 'refresh-1');
    const onExpired = jest.fn();
    onSessionExpired(onExpired);
    const requests = installMockAdapter(() => ({
      status: 401,
      data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-login'),
    }));

    const error = await captureError(
      apiRequest('/auth/login', {
        method: 'POST',
        body: { email: 'operador@example.org', password: 'secreta' },
        auth: false,
      }),
    );

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(401);
    expect(apiError.code).toBe('AUTHENTICATION_REQUIRED');
    expect(apiError.requestId).toBe('r-login');
    expect(requests).toHaveLength(1);
    expect(requestAt(requests, 0).authorization).toBeUndefined();
    expect(
      requests.some((request) => request.url.includes('/auth/refresh')),
    ).toBe(false);
    expect(onExpired).not.toHaveBeenCalled();
    expect(deleteItemAsyncMock).not.toHaveBeenCalled();
    expect(memoryStore.get(STORAGE_KEY)).toBe(
      JSON.stringify({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );
  });

  it('does not attempt a token refresh when retryOnUnauthorized is false', async () => {
    seedTokens('access-1', 'refresh-1');
    const requests = installMockAdapter(() => ({
      status: 401,
      data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-1'),
    }));

    const error = await captureError(
      apiRequest('/auth/logout', {
        method: 'POST',
        retryOnUnauthorized: false,
      }),
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect(requests).toHaveLength(1);
    expect(requestAt(requests, 0).authorization).toBe('Bearer access-1');
    expect(deleteItemAsyncMock).not.toHaveBeenCalled();
    expect(memoryStore.has(STORAGE_KEY)).toBe(true);
  });

  it('does not refresh or notify session expiry when a protected request returns 401 without stored tokens', async () => {
    const onExpired = jest.fn();
    onSessionExpired(onExpired);
    const requests = installMockAdapter(() => ({
      status: 401,
      data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-1'),
    }));

    const error = await captureError(apiRequest('/routes'));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect(requests).toHaveLength(1);
    expect(requestAt(requests, 0).authorization).toBeUndefined();
    expect(
      requests.some((request) => request.url.includes('/auth/refresh')),
    ).toBe(false);
    expect(onExpired).not.toHaveBeenCalled();
    expect(deleteItemAsyncMock).not.toHaveBeenCalled();
    expect(memoryStore.size).toBe(0);
  });

  it('cleans up and notifies session expiry only once when concurrent requests fail to refresh', async () => {
    seedTokens('access-1', 'refresh-1');
    const onExpired = jest.fn();
    onSessionExpired(onExpired);
    const requests = installMockAdapter((request) => {
      if (request.url === '/api/v1/auth/refresh') {
        return {
          status: 401,
          data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-refresh'),
        };
      }
      return {
        status: 401,
        data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-original'),
      };
    });

    const [firstError, secondError] = await Promise.all([
      captureError(apiRequest('/routes/route-1')),
      captureError(apiRequest('/routes/route-2')),
    ]);

    for (const error of [firstError, secondError]) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(401);
      expect(apiError.code).toBe('AUTHENTICATION_REQUIRED');
    }
    expect(
      requests.filter((request) => request.url === '/api/v1/auth/refresh'),
    ).toHaveLength(1);
    expect(
      requests.filter((request) => request.url.startsWith('/api/v1/routes/')),
    ).toHaveLength(2);
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(deleteItemAsyncMock).toHaveBeenCalledTimes(1);
    expect(memoryStore.size).toBe(0);
  });

  it('retries a late 401 with the token already refreshed by another request without a second refresh', async () => {
    seedTokens('access-1', 'refresh-1');
    const onExpired = jest.fn();
    onSessionExpired(onExpired);
    const lateReply = createDeferred<MockReply>();
    const requests = installMockAdapter((request) => {
      if (request.url === '/api/v1/auth/refresh') {
        return {
          status: 200,
          data: { accessToken: 'access-2', refreshToken: 'refresh-2' },
        };
      }
      if (request.url === '/api/v1/routes/route-a') {
        if (request.authorization === 'Bearer access-2') {
          return { status: 200, data: { id: 'route-a' } };
        }
        return {
          status: 401,
          data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-a'),
        };
      }
      if (request.url === '/api/v1/routes/route-b') {
        if (request.authorization === 'Bearer access-1') {
          return lateReply.promise;
        }
        return { status: 200, data: { id: 'route-b' } };
      }
      return {
        status: 500,
        data: apiErrorEnvelope(500, 'INTERNAL_ERROR', 'r-unexpected'),
      };
    });

    const firstRequest = apiRequest<{ id: string }>('/routes/route-a');
    const lateRequest = apiRequest<{ id: string }>('/routes/route-b');

    await expect(firstRequest).resolves.toEqual({ id: 'route-a' });
    lateReply.resolve({
      status: 401,
      data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-b'),
    });
    await expect(lateRequest).resolves.toEqual({ id: 'route-b' });

    const refreshRequests = requests.filter(
      (request) => request.url === '/api/v1/auth/refresh',
    );
    expect(refreshRequests).toHaveLength(1);
    expect(refreshRequests[0]?.body).toEqual({ refreshToken: 'refresh-1' });

    const lateRequests = requests.filter(
      (request) => request.url === '/api/v1/routes/route-b',
    );
    expect(lateRequests).toHaveLength(2);
    expect(lateRequests[0]?.authorization).toBe('Bearer access-1');
    expect(lateRequests[1]?.authorization).toBe('Bearer access-2');
    expect(storedTokens()).toEqual({
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
    });
    expect(onExpired).not.toHaveBeenCalled();
    expect(deleteItemAsyncMock).not.toHaveBeenCalled();
  });

  it('expires the session once without refreshing when a late 401 is retried with the current token and also rejected', async () => {
    seedTokens('access-1', 'refresh-1');
    const onExpired = jest.fn();
    onSessionExpired(onExpired);
    const lateRequestReceived = createDeferred<undefined>();
    const lateReply = createDeferred<MockReply>();
    const requests = installMockAdapter((request) => {
      if (request.url === '/api/v1/auth/refresh') {
        return {
          status: 200,
          data: {
            accessToken: 'access-unexpected',
            refreshToken: 'refresh-unexpected',
          },
        };
      }
      if (request.url === '/api/v1/routes/route-b') {
        if (request.authorization === 'Bearer access-1') {
          lateRequestReceived.resolve(undefined);
          return lateReply.promise;
        }
        return {
          status: 401,
          data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-retry'),
        };
      }
      return {
        status: 500,
        data: apiErrorEnvelope(500, 'INTERNAL_ERROR', 'r-unexpected'),
      };
    });

    const requestPromise = apiRequest('/routes/route-b');
    await lateRequestReceived.promise;
    seedTokens('access-2', 'refresh-2');
    lateReply.resolve({
      status: 401,
      data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-late'),
    });

    const error = await captureError(requestPromise);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(401);
    expect(apiError.code).toBe('AUTHENTICATION_REQUIRED');
    expect(apiError.requestId).toBe('r-retry');
    expect(
      requests.filter((request) => request.url === '/api/v1/auth/refresh'),
    ).toHaveLength(0);
    const routeRequests = requests.filter(
      (request) => request.url === '/api/v1/routes/route-b',
    );
    expect(routeRequests).toHaveLength(2);
    expect(routeRequests[0]?.authorization).toBe('Bearer access-1');
    expect(routeRequests[1]?.authorization).toBe('Bearer access-2');
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(deleteItemAsyncMock).toHaveBeenCalledTimes(1);
    expect(memoryStore.size).toBe(0);
  });

  it('notifies session expiry again after a new session is stored following an expiry', async () => {
    seedTokens('access-1', 'refresh-1');
    const onExpired = jest.fn();
    onSessionExpired(onExpired);
    const requests = installMockAdapter((request) => {
      if (request.url === '/api/v1/auth/refresh') {
        return {
          status: 401,
          data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-refresh'),
        };
      }
      return {
        status: 401,
        data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-original'),
      };
    });

    const firstError = await captureError(apiRequest('/routes/first'));

    expect(firstError).toBeInstanceOf(ApiError);
    expect((firstError as ApiError).status).toBe(401);
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(deleteItemAsyncMock).toHaveBeenCalledTimes(1);
    expect(memoryStore.size).toBe(0);

    seedTokens('access-3', 'refresh-3');
    const secondError = await captureError(apiRequest('/routes/second'));

    expect(secondError).toBeInstanceOf(ApiError);
    expect((secondError as ApiError).status).toBe(401);
    expect(onExpired).toHaveBeenCalledTimes(2);
    expect(deleteItemAsyncMock).toHaveBeenCalledTimes(2);
    expect(memoryStore.size).toBe(0);

    const routeRequests = requests.filter((request) =>
      request.url.startsWith('/api/v1/routes/'),
    );
    expect(routeRequests.map((request) => request.authorization)).toEqual([
      'Bearer access-1',
      'Bearer access-3',
    ]);
    const refreshRequests = requests.filter(
      (request) => request.url === '/api/v1/auth/refresh',
    );
    expect(refreshRequests.map((request) => request.body)).toEqual([
      { refreshToken: 'refresh-1' },
      { refreshToken: 'refresh-3' },
    ]);
  });
});
