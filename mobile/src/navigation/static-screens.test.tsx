import { render, screen } from '@testing-library/react-native';
import InicioScreen from '../../app/(tabs)/inicio';
import ReportesScreen from '../../app/(tabs)/reportes';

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

describe('static tab screens', () => {
  it('renders the Inicio screen with its Spanish content', async () => {
    await render(<InicioScreen />);

    expect(screen.getByText('VINTRA')).toBeTruthy();
    expect(
      screen.getByText('Rutas coordinadas para la recolección de residuos'),
    ).toBeTruthy();
    expect(screen.getByText('Buenaventura, Colombia')).toBeTruthy();
    expect(screen.getByText('Sobre la aplicación')).toBeTruthy();
    expect(screen.getByText('¿Qué puedes hacer aquí?')).toBeTruthy();
  });

  it('renders the Reportes screen with its Spanish content', async () => {
    await render(<ReportesScreen />);

    expect(screen.getByText('Reportes')).toBeTruthy();
    expect(screen.getByText('Reportes ciudadanos')).toBeTruthy();
    expect(screen.getByText('Próximamente')).toBeTruthy();
  });
});
