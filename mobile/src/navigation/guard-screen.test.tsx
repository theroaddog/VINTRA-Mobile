import { act, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import SplashScreen from '../../app/index';
import { readTokens, type StoredTokens } from '../auth/session-store';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn() },
}));

jest.mock('../auth/session-store', () => ({
  readTokens: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { View } = jest.requireActual(
    'react-native',
  ) as typeof import('react-native');
  type MockProps = { children?: import('react').ReactNode };
  return {
    SafeAreaView: ({ children }: MockProps) =>
      React.createElement(View, null, children),
    SafeAreaProvider: ({ children }: MockProps) => children,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

const mockReplace = router.replace as jest.Mock;
const readTokensMock = readTokens as jest.MockedFunction<typeof readTokens>;

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

beforeEach(() => {
  readTokensMock.mockReset();
});

describe('SplashScreen session guard', () => {
  it('redirects to /login when there are no stored tokens', async () => {
    readTokensMock.mockResolvedValueOnce(null);

    await render(<SplashScreen />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/login');
    });
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('redirects to /inicio when valid tokens are stored', async () => {
    readTokensMock.mockResolvedValueOnce({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
    });

    await render(<SplashScreen />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/inicio');
    });
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('renders the loading state while checking the session', async () => {
    readTokensMock.mockReturnValue(new Promise<StoredTokens | null>(() => {}));

    await render(<SplashScreen />);

    expect(screen.getByText('VINTRA')).toBeTruthy();
    expect(screen.getByLabelText('Comprobando sesión')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('does not navigate if the screen unmounts before the token read resolves', async () => {
    const deferred = createDeferred<StoredTokens | null>();
    readTokensMock.mockReturnValueOnce(deferred.promise);

    const { unmount } = await render(<SplashScreen />);
    await waitFor(() => {
      expect(readTokensMock).toHaveBeenCalledTimes(1);
    });

    await unmount();

    await act(async () => {
      deferred.resolve({ accessToken: 'access-1', refreshToken: 'refresh-1' });
      await Promise.resolve();
    });

    expect(mockReplace).not.toHaveBeenCalled();
  });
});
