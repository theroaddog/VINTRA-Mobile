import { apiRequest } from '../api/client';
import type { Schedule } from '../api/types';
import { mockSchedules } from './routes-mocks';

/**
 * Lista los horarios de ruta activos.
 *
 * TODO: en la API v1, `GET /schedules` y `GET /microroutes` exigen rol
 * ADMIN/OP y no existe un endpoint público para ciudadanía. Si el backend
 * agrega uno, esta llamada debe apuntar allí. Mientras tanto, se pueden usar
 * datos de ejemplo con `EXPO_PUBLIC_USE_MOCKS=true`.
 */
export async function listActiveSchedules(): Promise<Schedule[]> {
  if (process.env.EXPO_PUBLIC_USE_MOCKS === 'true') {
    return mockSchedules;
  }
  return apiRequest<Schedule[]>('/schedules?isActive=true');
}
