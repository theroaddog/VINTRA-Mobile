import { act, fireEvent, render, screen } from '@testing-library/react-native';
import RutasScreen from '../../app/(tabs)/rutas';
import { ApiError } from '../api/client';
import type { Schedule } from '../api/types';
import { listActiveSchedules } from '../routes/routes-api';

jest.mock('../routes/routes-api', () => ({
  listActiveSchedules: jest.fn(),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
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

const listActiveSchedulesMock = listActiveSchedules as jest.MockedFunction<
  typeof listActiveSchedules
>;

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

const scheduleCentro: Schedule = {
  id: 'schedule-1',
  name: 'Ruta Centro',
  microrouteId: 'microroute-1',
  microrouteName: 'Barrio Centro',
  startTime: '06:00:00',
  endTime: '09:00:00',
  daysOfWeek: [1, 3, 5],
  days: [],
  dayAssociations: [],
  isActive: true,
};

const scheduleNorte: Schedule = {
  id: 'schedule-2',
  name: null,
  microrouteId: 'microroute-2',
  microrouteName: 'Zona Norte',
  startTime: '07:30:00',
  endTime: '11:00:00',
  daysOfWeek: [2, 4, 6],
  days: [],
  dayAssociations: [],
  isActive: true,
};

beforeEach(() => {
  listActiveSchedulesMock.mockReset();
});

describe('RutasScreen', () => {
  it('shows the loading state and then renders formatted schedule cards', async () => {
    const deferred = createDeferred<Schedule[]>();
    listActiveSchedulesMock.mockReturnValueOnce(deferred.promise);

    await render(<RutasScreen />);

    expect(screen.getByText('Cargando rutas…')).toBeTruthy();

    await act(async () => {
      deferred.resolve([scheduleCentro, scheduleNorte]);
      await Promise.resolve();
    });

    expect(await screen.findByText('Ruta Centro')).toBeTruthy();
    expect(screen.getByText('Zona Norte')).toBeTruthy();
    expect(screen.getByText('06:00 – 09:00')).toBeTruthy();
    expect(screen.getByText('07:30 – 11:00')).toBeTruthy();
    expect(screen.getByText('Lun, Mié, Vie')).toBeTruthy();
    expect(screen.getByText('Mar, Jue, Sáb')).toBeTruthy();
    expect(screen.queryByText('Cargando rutas…')).toBeNull();
  });

  it('shows the empty state when there are no active schedules', async () => {
    listActiveSchedulesMock.mockResolvedValueOnce([]);

    await render(<RutasScreen />);

    expect(
      await screen.findByText('No hay rutas programadas.'),
    ).toBeTruthy();
    expect(listActiveSchedulesMock).toHaveBeenCalledTimes(1);
  });

  it('shows the permissions message when the API responds FORBIDDEN', async () => {
    listActiveSchedulesMock.mockRejectedValueOnce(
      new ApiError(403, 'FORBIDDEN'),
    );

    await render(<RutasScreen />);

    expect(
      await screen.findByText('No tienes permisos para ver las rutas.'),
    ).toBeTruthy();
  });

  it('shows a generic error and retries when pressing Reintentar', async () => {
    listActiveSchedulesMock
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce([scheduleCentro]);

    await render(<RutasScreen />);

    expect(
      await screen.findByText(
        'No se pudieron cargar las rutas. Intenta de nuevo.',
      ),
    ).toBeTruthy();
    expect(listActiveSchedulesMock).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByLabelText('Reintentar'));

    expect(await screen.findByText('Ruta Centro')).toBeTruthy();
    expect(screen.getByText('06:00 – 09:00')).toBeTruthy();
    expect(screen.getByText('Lun, Mié, Vie')).toBeTruthy();
    expect(listActiveSchedulesMock).toHaveBeenCalledTimes(2);
    expect(
      screen.queryByText('No se pudieron cargar las rutas. Intenta de nuevo.'),
    ).toBeNull();
  });

  it('does not render errors or cards after unmounting while loading', async () => {
    const deferred = createDeferred<Schedule[]>();
    listActiveSchedulesMock.mockReturnValueOnce(deferred.promise);

    const { unmount } = await render(<RutasScreen />);
    await unmount();

    await act(async () => {
      deferred.resolve([scheduleCentro]);
      await Promise.resolve();
    });

    expect(listActiveSchedulesMock).toHaveBeenCalledTimes(1);
  });
});
