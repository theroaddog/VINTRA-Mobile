import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import LoginScreen from '../../app/login';
import { ApiError } from '../api/client';
import { login } from '../auth/auth-api';
import type { AuthUser } from '../api/types';

jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('../auth/auth-api', () => ({
  login: jest.fn(),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockUseRouter = useRouter as jest.Mock;
const mockLogin = login as jest.MockedFunction<typeof login>;
const mockReplace = jest.fn();

const user: AuthUser = {
  id: 'u-1',
  firstName: 'Wainer',
  lastName: 'Arroyo',
  roles: ['OP'],
};

async function fillCredentials(email: string, password: string) {
  await fireEvent.changeText(
    screen.getByPlaceholderText('correo@ejemplo.com'),
    email,
  );
  await fireEvent.changeText(
    screen.getByPlaceholderText('Tu contraseña'),
    password,
  );
}

beforeEach(() => {
  mockUseRouter.mockReturnValue({ replace: mockReplace });
  mockLogin.mockReset();
});

describe('LoginScreen', () => {
  it('submits the email and password and navigates to / on success', async () => {
    mockLogin.mockResolvedValueOnce(user);
    await render(<LoginScreen />);

    await fillCredentials('operador@example.org', 'Clave-1!');
    await fireEvent.press(screen.getByLabelText('Iniciar sesión'));

    expect(mockLogin).toHaveBeenCalledTimes(1);
    expect(mockLogin).toHaveBeenCalledWith('operador@example.org', 'Clave-1!');
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/');
    });
  });

  it('shows a validation message and does not call login when fields are empty', async () => {
    await render(<LoginScreen />);

    await fireEvent.press(screen.getByLabelText('Iniciar sesión'));

    expect(
      await screen.findByText('Ingresa tu correo y contraseña.'),
    ).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('treats a blank-only email as missing', async () => {
    await render(<LoginScreen />);

    await fillCredentials('   ', 'Clave-1!');
    await fireEvent.press(screen.getByLabelText('Iniciar sesión'));

    expect(
      await screen.findByText('Ingresa tu correo y contraseña.'),
    ).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('shows the translated message for invalid credentials', async () => {
    mockLogin.mockRejectedValueOnce(
      new ApiError(401, 'AUTHENTICATION_REQUIRED'),
    );
    await render(<LoginScreen />);

    await fillCredentials('operador@example.org', 'incorrecta');
    await fireEvent.press(screen.getByLabelText('Iniciar sesión'));

    expect(
      await screen.findByText('Correo o contraseña incorrectos.'),
    ).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('shows the network error message from the API error', async () => {
    mockLogin.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR'));
    await render(<LoginScreen />);

    await fillCredentials('operador@example.org', 'Clave-1!');
    await fireEvent.press(screen.getByLabelText('Iniciar sesión'));

    expect(
      await screen.findByText(
        'No se pudo conectar con el servidor. Revisa tu conexión.',
      ),
    ).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('shows a generic message for unexpected errors', async () => {
    mockLogin.mockRejectedValueOnce(new Error('boom'));
    await render(<LoginScreen />);

    await fillCredentials('operador@example.org', 'Clave-1!');
    await fireEvent.press(screen.getByLabelText('Iniciar sesión'));

    expect(
      await screen.findByText('No se pudo iniciar sesión. Intenta de nuevo.'),
    ).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
