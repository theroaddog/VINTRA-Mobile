import type { Schedule } from '../api/types';
import {
  formatScheduleDays,
  formatScheduleName,
  formatScheduleTime,
} from './schedule-format';

function makeSchedule(overrides: Partial<Schedule> = {}): Schedule {
  return {
    id: 'schedule-1',
    name: null,
    microrouteId: 'microroute-1',
    microrouteName: undefined,
    startTime: '06:00:00',
    endTime: '09:00:00',
    daysOfWeek: [],
    days: [],
    dayAssociations: [],
    isActive: true,
    ...overrides,
  };
}

describe('formatScheduleName', () => {
  it('uses the trimmed schedule name when present', () => {
    const schedule = makeSchedule({
      name: '  Ruta Centro  ',
      microrouteName: 'Barrio Centro',
    });

    expect(formatScheduleName(schedule)).toBe('Ruta Centro');
  });

  it('falls back to the trimmed microroute name when the schedule name is missing', () => {
    expect(
      formatScheduleName(
        makeSchedule({ name: null, microrouteName: '  Zona Norte  ' }),
      ),
    ).toBe('Zona Norte');

    expect(
      formatScheduleName(
        makeSchedule({ name: '   ', microrouteName: 'Zona Norte' }),
      ),
    ).toBe('Zona Norte');

    expect(
      formatScheduleName(
        makeSchedule({ name: '', microrouteName: 'Zona Norte' }),
      ),
    ).toBe('Zona Norte');
  });

  it('returns the generic placeholder when neither name nor microroute name is available', () => {
    expect(formatScheduleName(makeSchedule())).toBe('Ruta sin nombre');
    expect(
      formatScheduleName(
        makeSchedule({ name: '   ', microrouteName: '   ' }),
      ),
    ).toBe('Ruta sin nombre');
  });
});

describe('formatScheduleDays', () => {
  it('maps weekday numbers to Spanish short labels', () => {
    expect(formatScheduleDays([1, 3, 5])).toBe('Lun, Mié, Vie');
    expect(formatScheduleDays([1, 2, 3, 4, 5, 6, 7])).toBe(
      'Lun, Mar, Mié, Jue, Vie, Sáb, Dom',
    );
  });

  it('deduplicates repeated days while keeping order', () => {
    expect(formatScheduleDays([1, 1, 3, 1, 3, 5])).toBe('Lun, Mié, Vie');
  });

  it('ignores out-of-range or non-integer days', () => {
    expect(formatScheduleDays([0, 8, -1, 99, 1.5])).toBe('Sin días');
    expect(formatScheduleDays([2, 8, 0, 4])).toBe('Mar, Jue');
  });

  it('returns Sin días for an empty list', () => {
    expect(formatScheduleDays([])).toBe('Sin días');
  });
});

describe('formatScheduleTime', () => {
  it('trims HH:MM:SS to HH:MM', () => {
    expect(formatScheduleTime('06:00:00')).toBe('06:00');
    expect(formatScheduleTime('13:45:59')).toBe('13:45');
  });

  it('pads a single-digit hour to two digits', () => {
    expect(formatScheduleTime('7:30:00')).toBe('07:30');
  });

  it('keeps HH:MM strings without seconds', () => {
    expect(formatScheduleTime('09:15')).toBe('09:15');
    expect(formatScheduleTime(' 9:15 ')).toBe('09:15');
  });

  it('returns the trimmed value when there is no colon', () => {
    expect(formatScheduleTime('  sin-hora  ')).toBe('sin-hora');
    expect(formatScheduleTime('')).toBe('');
  });
});
