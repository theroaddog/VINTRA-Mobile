import { render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import RootLayout from '../../app/_layout';
import { onSessionExpired } from '../api/client';

jest.mock('expo-router', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { Text } = jest.requireActual(
    'react-native',
  ) as typeof import('react-native');
  return {
    router: { replace: jest.fn() },
    Stack: () => React.createElement(Text, null, 'Stack'),
  };
});

jest.mock('expo-status-bar', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { Text } = jest.requireActual(
    'react-native',
  ) as typeof import('react-native');
  return {
    StatusBar: () => React.createElement(Text, null, 'StatusBar'),
  };
});

jest.mock('../api/client', () => ({
  onSessionExpired: jest.fn(),
}));

const mockReplace = router.replace as jest.Mock;
const onSessionExpiredMock = onSessionExpired as jest.MockedFunction<
  typeof onSessionExpired
>;

describe('RootLayout', () => {
  it('renders the navigation stack and status bar', async () => {
    await render(<RootLayout />);

    expect(screen.getByText('Stack')).toBeTruthy();
    expect(screen.getByText('StatusBar')).toBeTruthy();
  });

  it('registers a session-expired handler that redirects to /login', async () => {
    await render(<RootLayout />);

    expect(onSessionExpiredMock).toHaveBeenCalledTimes(1);
    const handler = onSessionExpiredMock.mock.calls[0]?.[0];
    expect(typeof handler).toBe('function');
    expect(mockReplace).not.toHaveBeenCalled();

    (handler as () => void)();

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/login');
  });

  it('unregisters the session-expired handler on unmount', async () => {
    const { unmount } = await render(<RootLayout />);

    const handler = onSessionExpiredMock.mock.calls[0]?.[0];
    expect(typeof handler).toBe('function');

    await unmount();

    expect(onSessionExpiredMock).toHaveBeenLastCalledWith(null);
  });
});
