import * as SecureStore from 'expo-secure-store';
import {
  clearTokens,
  readTokens,
  saveTokens,
  type StoredTokens,
} from './session-store';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const STORAGE_KEY = 'vintra.session';

const getItemAsyncMock = SecureStore.getItemAsync as jest.MockedFunction<
  typeof SecureStore.getItemAsync
>;
const setItemAsyncMock = SecureStore.setItemAsync as jest.MockedFunction<
  typeof SecureStore.setItemAsync
>;
const deleteItemAsyncMock = SecureStore.deleteItemAsync as jest.MockedFunction<
  typeof SecureStore.deleteItemAsync
>;

let memoryStore: Map<string, string>;

beforeEach(() => {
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
});

describe('session-store', () => {
  it('saves only the access and refresh tokens as JSON under the session key', async () => {
    const tokensWithExtraData: Record<string, unknown> = {
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      password: 'secreta',
      user: { id: 'u-1' },
    };

    await saveTokens(tokensWithExtraData as unknown as StoredTokens);

    const expected = JSON.stringify({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
    });
    expect(setItemAsyncMock).toHaveBeenCalledTimes(1);
    expect(setItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY, expected);
    expect(memoryStore.get(STORAGE_KEY)).toBe(expected);
    expect(memoryStore.get(STORAGE_KEY)).not.toContain('secreta');
    expect(memoryStore.get(STORAGE_KEY)).not.toContain('u-1');
  });

  it('returns the stored token pair', async () => {
    memoryStore.set(
      STORAGE_KEY,
      JSON.stringify({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );

    await expect(readTokens()).resolves.toEqual({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
    });
    expect(getItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
    expect(deleteItemAsyncMock).not.toHaveBeenCalled();
  });

  it('returns null when no session is stored without deleting anything', async () => {
    await expect(readTokens()).resolves.toBeNull();
    expect(deleteItemAsyncMock).not.toHaveBeenCalled();
  });

  it('deletes the stored entry and returns null when the content is not valid JSON', async () => {
    memoryStore.set(STORAGE_KEY, '{not-json');

    await expect(readTokens()).resolves.toBeNull();

    expect(deleteItemAsyncMock).toHaveBeenCalledTimes(1);
    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
    expect(memoryStore.has(STORAGE_KEY)).toBe(false);
  });

  it('deletes the stored entry and returns null when the JSON is not a token pair', async () => {
    const invalidPayloads = [
      JSON.stringify({ accessToken: 'access-1' }),
      JSON.stringify({ accessToken: 1, refreshToken: true }),
      JSON.stringify('access-1'),
      JSON.stringify(null),
      JSON.stringify(['access-1', 'refresh-1']),
    ];

    for (const payload of invalidPayloads) {
      deleteItemAsyncMock.mockClear();
      memoryStore.set(STORAGE_KEY, payload);

      await expect(readTokens()).resolves.toBeNull();

      expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
      expect(memoryStore.has(STORAGE_KEY)).toBe(false);
    }
  });

  it('deletes the stored entry and returns null when tokens are empty strings', async () => {
    const emptyTokenPayloads = [
      JSON.stringify({ accessToken: '', refreshToken: 'refresh-1' }),
      JSON.stringify({ accessToken: 'access-1', refreshToken: '' }),
      JSON.stringify({ accessToken: '', refreshToken: '' }),
    ];

    for (const payload of emptyTokenPayloads) {
      deleteItemAsyncMock.mockClear();
      memoryStore.set(STORAGE_KEY, payload);

      await expect(readTokens()).resolves.toBeNull();

      expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
      expect(memoryStore.has(STORAGE_KEY)).toBe(false);
    }
  });

  it('still returns null when deleting the corrupt session fails', async () => {
    memoryStore.set(STORAGE_KEY, '{not-json');
    deleteItemAsyncMock.mockRejectedValueOnce(
      new Error('Keychain unavailable'),
    );

    await expect(readTokens()).resolves.toBeNull();

    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
  });

  it('still returns null when deleting an invalid token pair fails', async () => {
    memoryStore.set(
      STORAGE_KEY,
      JSON.stringify({ accessToken: 'access-1' }),
    );
    deleteItemAsyncMock.mockRejectedValueOnce(
      new Error('Keychain unavailable'),
    );

    await expect(readTokens()).resolves.toBeNull();

    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
  });

  it('returns null without deleting when SecureStore fails to read', async () => {
    getItemAsyncMock.mockRejectedValueOnce(new Error('Keychain unavailable'));

    await expect(readTokens()).resolves.toBeNull();

    expect(deleteItemAsyncMock).not.toHaveBeenCalled();
  });

  it('deletes the stored session with the session key', async () => {
    memoryStore.set(
      STORAGE_KEY,
      JSON.stringify({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );

    await clearTokens();

    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
    expect(memoryStore.has(STORAGE_KEY)).toBe(false);
  });

  it('tolerates SecureStore errors when clearing the session', async () => {
    deleteItemAsyncMock.mockRejectedValueOnce(
      new Error('Keychain unavailable'),
    );

    await expect(clearTokens()).resolves.toBeUndefined();
    expect(deleteItemAsyncMock).toHaveBeenCalledWith(STORAGE_KEY);
  });
});
