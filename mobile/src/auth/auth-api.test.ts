import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import * as SecureStore from 'expo-secure-store';
import { ApiError, apiClient, onSessionExpired } from '../api/client';
import type { AuthSession, AuthUser } from '../api/types';
import { getCurrentUser, login, logout } from './auth-api';
import { getCachedUser, setCachedUser } from './session-user';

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

function apiErrorEnvelope(
  statusCode: number,
  code: string,
  requestId: string,
): {
  statusCode: number;
  code: string;
  message: string;
  details: { field: string; reason: string }[];
  requestId: string;
} {
  return {
    statusCode,
    code,
    message: 'Error del servidor',
    details: [],
    requestId,
  };
}

const originalAdapter = apiClient.defaults.adapter;
let memoryStore: Map<string, string>;
let previousApiUrl: string | undefined;

function seedTokens(accessToken: string, refreshToken: string): void {
  memoryStore.set(STORAGE_KEY, JSON.stringify({ accessToken, refreshToken }));
}

function storedSession(): unknown {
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

describe('login', () => {
  it('posts the trimmed email without Authorization, stores only the tokens and returns the user', async () => {
    const user: AuthUser = {
      id: '7cebd576-18dd-4b79-9a0d-3796465e9d76',
      firstName: 'Wainer',
      lastName: 'Arroyo',
      roles: ['OP'],
    };
    const session: AuthSession = {
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      user,
    };
    const requests = installMockAdapter(() => ({
      status: 200,
      data: session,
    }));

    const loggedInUser = await login('  operador@example.org  ', 'secreta');

    expect(loggedInUser).toEqual(user);
    expect(requests).toHaveLength(1);
    const request = requestAt(requests, 0);
    expect(request).toMatchObject({
      method: 'POST',
      url: '/api/v1/auth/login',
      baseURL: BASE_URL,
      fullUrl: `${BASE_URL}/api/v1/auth/login`,
      body: { email: 'operador@example.org', password: 'secreta' },
    });
    expect(request.authorization).toBeUndefined();

    const stored = storedSession() as Record<string, unknown>;
    expect(stored).toEqual({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
    });
    expect(Object.keys(stored).sort()).toEqual([
      'accessToken',
      'refreshToken',
    ]);
    expect(memoryStore.get(STORAGE_KEY)).not.toContain('secreta');
    expect(getCachedUser()).toEqual(user);
  });

  it('caches the user returned by login in the in-memory session', async () => {
    const user: AuthUser = {
      id: 'u-cache',
      firstName: 'Luisa',
      lastName: 'Perea',
      roles: ['DRIVER'],
    };
    installMockAdapter(() => ({
      status: 200,
      data: {
        accessToken: 'access-cache',
        refreshToken: 'refresh-cache',
        user,
      },
    }));

    await login('luisa@example.org', 'Clave-1!');

    expect(getCachedUser()).toEqual(user);
  });

  it('does not send the stored access token when logging in with an existing session', async () => {
    seedTokens('old-access', 'old-refresh');
    const user: AuthUser = {
      id: 'u-2',
      firstName: 'Ana',
      lastName: 'Ríos',
      roles: ['ADMIN'],
    };
    const requests = installMockAdapter(() => ({
      status: 200,
      data: { accessToken: 'access-9', refreshToken: 'refresh-9', user },
    }));

    await login('ana@example.org', 'Clave-1!');

    expect(requestAt(requests, 0).authorization).toBeUndefined();
    expect(storedSession()).toEqual({
      accessToken: 'access-9',
      refreshToken: 'refresh-9',
    });
  });

  it('rejects invalid credentials without storing tokens or attempting a refresh', async () => {
    const requests = installMockAdapter(() => ({
      status: 401,
      data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-login'),
    }));

    const error = await captureError(
      login('operador@example.org', 'incorrecta'),
    );

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(401);
    expect(apiError.code).toBe('AUTHENTICATION_REQUIRED');
    expect(apiError.requestId).toBe('r-login');
    expect(requests).toHaveLength(1);
    expect(
      requests.some((request) => request.url.includes('/auth/refresh')),
    ).toBe(false);
    expect(setItemAsyncMock).not.toHaveBeenCalled();
    expect(memoryStore.size).toBe(0);
    expect(getCachedUser()).toBeNull();
  });
});

describe('getCurrentUser', () => {
  const user: AuthUser = {
    id: 'u-me',
    firstName: 'Wainer',
    lastName: 'Arroyo',
    roles: ['OP'],
  };

  it('gets /auth/me with the stored access token, returns the user and caches it', async () => {
    seedTokens('access-1', 'refresh-1');
    const requests = installMockAdapter(() => ({
      status: 200,
      data: user,
    }));

    const result = await getCurrentUser();

    expect(result).toEqual(user);
    expect(getCachedUser()).toEqual(user);
    expect(requests).toHaveLength(1);
    expect(requestAt(requests, 0)).toMatchObject({
      method: 'GET',
      url: '/api/v1/auth/me',
      baseURL: BASE_URL,
      fullUrl: `${BASE_URL}/api/v1/auth/me`,
      authorization: 'Bearer access-1',
    });
  });

  it('replaces the cached user with the fresh response from /auth/me', async () => {
    seedTokens('access-2', 'refresh-2');
    const staleUser: AuthUser = {
      id: 'u-me',
      firstName: 'Nombre',
      lastName: 'Anterior',
      roles: ['DRIVER'],
    };
    setCachedUser(staleUser);
    installMockAdapter(() => ({ status: 200, data: user }));

    const result = await getCurrentUser();

    expect(result).toEqual(user);
    expect(getCachedUser()).toEqual(user);
  });

  it('does not cache a user when /auth/me fails', async () => {
    seedTokens('access-1', 'refresh-1');
    installMockAdapter(() => ({
      status: 403,
      data: apiErrorEnvelope(403, 'FORBIDDEN', 'r-me'),
    }));

    const error = await captureError(getCurrentUser());

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.code).toBe('FORBIDDEN');
    expect(getCachedUser()).toBeNull();
  });
});

describe('logout', () => {
  const cachedUser: AuthUser = {
    id: 'u-logout',
    firstName: 'Wainer',
    lastName: 'Arroyo',
    roles: ['OP'],
  };

  it('posts to the logout endpoint with the stored access token and clears the tokens and cached user', async () => {
    seedTokens('access-1', 'refresh-1');
    setCachedUser(cachedUser);
    const requests = installMockAdapter(() => ({
      status: 204,
      data: undefined,
    }));

    await logout();

    expect(requests).toHaveLength(1);
    const request = requestAt(requests, 0);
    expect(request).toMatchObject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      baseURL: BASE_URL,
      fullUrl: `${BASE_URL}/api/v1/auth/logout`,
      authorization: 'Bearer access-1',
    });
    expect(request.body).toBeUndefined();
    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
    expect(memoryStore.has(STORAGE_KEY)).toBe(false);
    expect(getCachedUser()).toBeNull();
  });

  it('clears the local tokens and cached user and propagates the error when the server rejects logout', async () => {
    seedTokens('access-1', 'refresh-1');
    setCachedUser(cachedUser);
    installMockAdapter(() => ({
      status: 500,
      data: apiErrorEnvelope(500, 'INTERNAL_ERROR', 'r-500'),
    }));

    const error = await captureError(logout());

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(500);
    expect(apiError.code).toBe('INTERNAL_ERROR');
    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
    expect(memoryStore.has(STORAGE_KEY)).toBe(false);
    expect(getCachedUser()).toBeNull();
  });

  it('clears the local tokens and cached user and propagates the error when logout fails with a network error', async () => {
    seedTokens('access-1', 'refresh-1');
    setCachedUser(cachedUser);
    installMockAdapter(() => ({
      networkError: new Error('Network Error'),
    }));

    const error = await captureError(logout());

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(0);
    expect(apiError.code).toBe('NETWORK_ERROR');
    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
    expect(memoryStore.has(STORAGE_KEY)).toBe(false);
    expect(getCachedUser()).toBeNull();
  });

  it('does not call /auth/refresh on 401, clears tokens and cache and propagates AUTHENTICATION_REQUIRED', async () => {
    seedTokens('expired-access', 'refresh-1');
    setCachedUser(cachedUser);
    const requests = installMockAdapter(() => ({
      status: 401,
      data: apiErrorEnvelope(401, 'AUTHENTICATION_REQUIRED', 'r-logout'),
    }));

    const error = await captureError(logout());

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(401);
    expect(apiError.code).toBe('AUTHENTICATION_REQUIRED');
    expect(apiError.requestId).toBe('r-logout');
    expect(requests).toHaveLength(1);
    expect(requestAt(requests, 0)).toMatchObject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      fullUrl: `${BASE_URL}/api/v1/auth/logout`,
      authorization: 'Bearer expired-access',
    });
    expect(
      requests.some((request) => request.url.includes('/auth/refresh')),
    ).toBe(false);
    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
    expect(memoryStore.has(STORAGE_KEY)).toBe(false);
    expect(getCachedUser()).toBeNull();
  });
});
