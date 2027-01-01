import type { Schedule, ScheduleDay } from '../api/types';

const centroDays: ScheduleDay[] = [
  {
    dayOfWeek: 1,
    microrouteScheduleId: 'a1b2c3d4-0001-4e5f-8a9b-000000000101',
  },
  {
    dayOfWeek: 3,
    microrouteScheduleId: 'a1b2c3d4-0001-4e5f-8a9b-000000000103',
  },
  {
    dayOfWeek: 5,
    microrouteScheduleId: 'a1b2c3d4-0001-4e5f-8a9b-000000000105',
  },
];

const norteDays: ScheduleDay[] = [
  {
    dayOfWeek: 2,
    microrouteScheduleId: 'a1b2c3d4-0002-4e5f-8a9b-000000000202',
  },
  {
    dayOfWeek: 4,
    microrouteScheduleId: 'a1b2c3d4-0002-4e5f-8a9b-000000000204',
  },
  {
    dayOfWeek: 6,
    microrouteScheduleId: 'a1b2c3d4-0002-4e5f-8a9b-000000000206',
  },
];

const perimetralDays: ScheduleDay[] = [
  {
    dayOfWeek: 1,
    microrouteScheduleId: 'a1b2c3d4-0003-4e5f-8a9b-000000000301',
  },
  {
    dayOfWeek: 2,
    microrouteScheduleId: 'a1b2c3d4-0003-4e5f-8a9b-000000000302',
  },
  {
    dayOfWeek: 3,
    microrouteScheduleId: 'a1b2c3d4-0003-4e5f-8a9b-000000000303',
  },
  {
    dayOfWeek: 4,
    microrouteScheduleId: 'a1b2c3d4-0003-4e5f-8a9b-000000000304',
  },
  {
    dayOfWeek: 5,
    microrouteScheduleId: 'a1b2c3d4-0003-4e5f-8a9b-000000000305',
  },
];

/**
 * Datos de ejemplo para desarrollar la app sin backend
 * (`EXPO_PUBLIC_USE_MOCKS=true`).
 */
export const mockSchedules: Schedule[] = [
  {
    id: '5b0f6a52-1d8e-4a7c-9f3b-2c4d6e8a1001',
    name: 'Ruta Centro',
    microrouteId: '9c1d2e3f-4a5b-4c6d-8e7f-1a2b3c4d5001',
    microrouteName: 'Barrio Centro',
    startTime: '06:00:00',
    endTime: '09:00:00',
    daysOfWeek: [1, 3, 5],
    days: centroDays,
    dayAssociations: centroDays,
    isActive: true,
  },
  {
    id: '5b0f6a52-1d8e-4a7c-9f3b-2c4d6e8a1002',
    name: null,
    microrouteId: '9c1d2e3f-4a5b-4c6d-8e7f-1a2b3c4d5002',
    microrouteName: 'Zona Norte',
    startTime: '07:30:00',
    endTime: '11:00:00',
    daysOfWeek: [2, 4, 6],
    days: norteDays,
    dayAssociations: norteDays,
    isActive: true,
  },
  {
    id: '5b0f6a52-1d8e-4a7c-9f3b-2c4d6e8a1003',
    name: 'Ruta Perimetral',
    microrouteId: '9c1d2e3f-4a5b-4c6d-8e7f-1a2b3c4d5003',
    microrouteName: 'Vía Alterna',
    startTime: '13:00:00',
    endTime: '16:30:00',
    daysOfWeek: [1, 2, 3, 4, 5],
    days: perimetralDays,
    dayAssociations: perimetralDays,
    isActive: true,
  },
];
