import { act, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import TabsLayout from '../../app/(tabs)/_layout';
import { readTokens } from '../auth/session-store';

jest.mock('expo-router', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { Text } = jest.requireActual(
    'react-native',
  ) as typeof import('react-native');
  type MockTabProps = { children?: import('react').ReactNode };
  const TabsComponent = ({ children }: MockTabProps) =>
    React.createElement(React.Fragment, null, children);
  const Tabs = Object.assign(TabsComponent, {
    Screen: (props: { options?: { title?: string } }) =>
      React.createElement(Text, null, props.options?.title ?? 'sin-titulo'),
  });
  return {
    router: { replace: jest.fn() },
    Tabs,
  };
});

jest.mock('../auth/session-store', () => ({
  readTokens: jest.fn(),
}));

const mockReplace = router.replace as jest.Mock;
const readTokensMock = readTokens as jest.MockedFunction<typeof readTokens>;

type Tokens = { accessToken: string; refreshToken: string };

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

describe('TabsLayout', () => {
  it('redirects to /login and does not render tabs when there are no tokens', async () => {
    readTokensMock.mockResolvedValueOnce(null);

    await render(<TabsLayout />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/login');
    });
    expect(screen.queryByText('Inicio')).toBeNull();
    expect(screen.queryByText('Rutas')).toBeNull();
    expect(screen.queryByText('Reportes')).toBeNull();
    expect(screen.queryByText('Perfil')).toBeNull();
  });

  it('renders the four tabs and does not navigate when tokens exist', async () => {
    readTokensMock.mockResolvedValueOnce({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
    });

    await render(<TabsLayout />);

    expect(await screen.findByText('Inicio')).toBeTruthy();
    expect(screen.getByText('Rutas')).toBeTruthy();
    expect(screen.getByText('Reportes')).toBeTruthy();
    expect(screen.getByText('Perfil')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(screen.queryByText('Comprobando sesión…')).toBeNull();
  });

  it('shows the checking state and does not navigate while readTokens is pending', async () => {
    const deferred = createDeferred<Tokens | null>();
    readTokensMock.mockReturnValueOnce(deferred.promise);

    await render(<TabsLayout />);

    expect(screen.getByText('Comprobando sesión…')).toBeTruthy();
    expect(screen.getByLabelText('Comprobando sesión')).toBeTruthy();
    expect(screen.queryByText('Inicio')).toBeNull();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('does not navigate if unmounted before readTokens resolves', async () => {
    const deferred = createDeferred<Tokens | null>();
    readTokensMock.mockReturnValueOnce(deferred.promise);

    const { unmount } = await render(<TabsLayout />);
    await unmount();

    await act(async () => {
      deferred.resolve({ accessToken: 'access-1', refreshToken: 'refresh-1' });
      await Promise.resolve();
    });

    expect(mockReplace).not.toHaveBeenCalled();
  });
});
