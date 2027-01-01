import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import PerfilScreen from '../../app/(tabs)/perfil';
import { ApiError } from '../api/client';
import type { AuthUser } from '../api/types';
import { getCurrentUser, logout } from '../auth/auth-api';
import { readTokens } from '../auth/session-store';
import { getCachedUser, setCachedUser } from '../auth/session-user';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn() },
}));

jest.mock('../auth/auth-api', () => ({
  getCurrentUser: jest.fn(),
  logout: jest.fn(),
}));

jest.mock('../auth/session-store', () => ({
  readTokens: jest.fn(),
  clearTokens: jest.fn(),
  saveTokens: jest.fn(),
}));

jest.mock('../auth/session-user', () => ({
  getCachedUser: jest.fn(),
  setCachedUser: jest.fn(),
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
const getCurrentUserMock = getCurrentUser as jest.MockedFunction<
  typeof getCurrentUser
>;
const logoutMock = logout as jest.MockedFunction<typeof logout>;
const readTokensMock = readTokens as jest.MockedFunction<typeof readTokens>;
const getCachedUserMock = getCachedUser as jest.MockedFunction<
  typeof getCachedUser
>;
const setCachedUserMock = setCachedUser as jest.MockedFunction<
  typeof setCachedUser
>;

const user: AuthUser = {
  id: 'u-1',
  firstName: 'Wainer',
  lastName: 'Arroyo',
  roles: ['ADMIN', 'OP', 'DRIVER'],
};

beforeEach(() => {
  readTokensMock.mockReset();
  getCachedUserMock.mockReset();
  setCachedUserMock.mockReset();
  getCurrentUserMock.mockReset();
  logoutMock.mockReset();

  readTokensMock.mockResolvedValue({
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
  });
  getCachedUserMock.mockReturnValue(null);
  getCurrentUserMock.mockResolvedValue(user);
  logoutMock.mockResolvedValue(undefined);
});

describe('PerfilScreen', () => {
  it('shows the cached user name and translated roles without calling getCurrentUser', async () => {
    getCachedUserMock.mockReturnValue(user);

    await render(<PerfilScreen />);

    expect(await screen.findByText('Wainer Arroyo')).toBeTruthy();
    expect(
      screen.getByText('Administrador, Jefe de operaciones, Conductor'),
    ).toBeTruthy();
    expect(readTokensMock).toHaveBeenCalledTimes(1);
    expect(getCurrentUserMock).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('fetches the current user when there is no cached user', async () => {
    const fetchedUser: AuthUser = {
      id: 'u-2',
      firstName: 'Ana',
      lastName: 'Ríos',
      roles: ['OP'],
    };
    getCachedUserMock.mockReturnValue(null);
    getCurrentUserMock.mockResolvedValueOnce(fetchedUser);

    await render(<PerfilScreen />);

    expect(await screen.findByText('Ana Ríos')).toBeTruthy();
    expect(screen.getByText('Jefe de operaciones')).toBeTruthy();
    expect(getCurrentUserMock).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('shows an error message and retries loading the profile', async () => {
    getCurrentUserMock
      .mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR'))
      .mockResolvedValueOnce(user);

    await render(<PerfilScreen />);

    expect(
      await screen.findByText('No se pudo cargar tu perfil. Intenta de nuevo.'),
    ).toBeTruthy();
    expect(getCurrentUserMock).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByLabelText('Reintentar'));

    expect(await screen.findByText('Wainer Arroyo')).toBeTruthy();
    expect(getCurrentUserMock).toHaveBeenCalledTimes(2);
    expect(
      screen.queryByText('No se pudo cargar tu perfil. Intenta de nuevo.'),
    ).toBeNull();
  });

  it('clears the cached user and redirects to /login when there are no tokens', async () => {
    readTokensMock.mockResolvedValueOnce(null);
    getCachedUserMock.mockReturnValue(user);

    await render(<PerfilScreen />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/login');
    });
    expect(setCachedUserMock).toHaveBeenCalledWith(null);
    expect(getCurrentUserMock).not.toHaveBeenCalled();
    expect(screen.queryByText('Wainer Arroyo')).toBeNull();
  });

  it('calls logout and navigates to /login when pressing Cerrar sesión', async () => {
    getCachedUserMock.mockReturnValue(user);

    await render(<PerfilScreen />);
    expect(await screen.findByText('Wainer Arroyo')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Cerrar sesión'));

    await waitFor(() => {
      expect(logoutMock).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/login');
    });
  });

  it('still navigates to /login when logout rejects', async () => {
    getCachedUserMock.mockReturnValue(user);
    logoutMock.mockRejectedValueOnce(new Error('Network Error'));

    await render(<PerfilScreen />);
    expect(await screen.findByText('Wainer Arroyo')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Cerrar sesión'));

    await waitFor(() => {
      expect(logoutMock).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/login');
    });
  });
});
