import { apiRequest } from '../api/client';
import type { Schedule } from '../api/types';
import { listActiveSchedules } from './routes-api';
import { mockSchedules } from './routes-mocks';

jest.mock('../api/client', () => ({
  apiRequest: jest.fn(),
}));

const apiRequestMock = apiRequest as jest.MockedFunction<typeof apiRequest>;

const originalUseMocks = process.env.EXPO_PUBLIC_USE_MOCKS;

function setUseMocks(value: string | undefined): void {
  if (value === undefined) {
    delete process.env.EXPO_PUBLIC_USE_MOCKS;
  } else {
    process.env.EXPO_PUBLIC_USE_MOCKS = value;
  }
}

beforeEach(() => {
  apiRequestMock.mockReset();
  setUseMocks(undefined);
});

afterAll(() => {
  setUseMocks(originalUseMocks);
});

describe('listActiveSchedules', () => {
  it('calls apiRequest with /schedules?isActive=true when the mocks flag is not set', async () => {
    const schedules: Schedule[] = [mockSchedules[0]!];
    apiRequestMock.mockResolvedValueOnce(schedules);

    const result = await listActiveSchedules();

    expect(apiRequestMock).toHaveBeenCalledTimes(1);
    expect(apiRequestMock).toHaveBeenCalledWith('/schedules?isActive=true');
    expect(result).toEqual(schedules);
  });

  it('calls apiRequest when EXPO_PUBLIC_USE_MOCKS is false', async () => {
    setUseMocks('false');
    const schedules: Schedule[] = [mockSchedules[1]!];
    apiRequestMock.mockResolvedValueOnce(schedules);

    const result = await listActiveSchedules();

    expect(apiRequestMock).toHaveBeenCalledTimes(1);
    expect(apiRequestMock).toHaveBeenCalledWith('/schedules?isActive=true');
    expect(result).toEqual(schedules);
  });

  it('calls apiRequest when EXPO_PUBLIC_USE_MOCKS has any value other than true', async () => {
    setUseMocks('TRUE');
    apiRequestMock.mockResolvedValueOnce([]);

    const result = await listActiveSchedules();

    expect(apiRequestMock).toHaveBeenCalledTimes(1);
    expect(apiRequestMock).toHaveBeenCalledWith('/schedules?isActive=true');
    expect(result).toEqual([]);
  });

  it('propagates the apiRequest error when the request fails', async () => {
    const failure = new Error('Network Error');
    apiRequestMock.mockRejectedValueOnce(failure);

    await expect(listActiveSchedules()).rejects.toBe(failure);
    expect(apiRequestMock).toHaveBeenCalledTimes(1);
  });

  it('returns mockSchedules without calling apiRequest when EXPO_PUBLIC_USE_MOCKS is true', async () => {
    setUseMocks('true');

    const result = await listActiveSchedules();

    expect(apiRequestMock).not.toHaveBeenCalled();
    expect(result).toEqual(mockSchedules);
    expect(result).toHaveLength(3);
  });

  it('restores the mocks flag between tests', () => {
    expect(process.env.EXPO_PUBLIC_USE_MOCKS).toBeUndefined();
  });
});
