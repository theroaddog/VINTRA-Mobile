/**
 * Tipos de la API tomados del contrato `docs/openapi.yaml` (v1).
 *
 * En móvil se definen a mano solo los esquemas que usa la app. Si el contrato
 * cambia, hay que actualizar estos tipos para mantenerlos alineados con OpenAPI.
 */

export type UserRole = 'ADMIN' | 'OP' | 'DRIVER';

export type Login = {
  email: string;
  password: string;
};

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
};

export type RefreshRequest = {
  refreshToken: string;
};

export type AuthUser = {
  id: string;
  firstName: string;
  lastName: string;
  roles: UserRole[];
};

export type AuthSession = TokenPair & {
  user: AuthUser;
};

export type ScheduleDay = {
  dayOfWeek: number;
  microrouteScheduleId: string;
};

export type Schedule = {
  id: string;
  name: string | null;
  microrouteId: string;
  microrouteName?: string;
  startTime: string;
  endTime: string;
  daysOfWeek: number[];
  days: ScheduleDay[];
  /** Alias deprecado de `days`; OpenAPI v1 lo mantiene requerido. */
  dayAssociations: ScheduleDay[];
  isActive: boolean;
};

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'AUTHENTICATION_REQUIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'REQUEST_ERROR'
  | 'INTERNAL_ERROR';

export type ApiErrorDetail = {
  field: string;
  reason: string;
};

export type ApiErrorBody = {
  statusCode: number;
  code: ApiErrorCode;
  message: string;
  details: ApiErrorDetail[];
  requestId: string;
};

export type HealthResponse = {
  status: 'ok';
  service: 'vintra-backend';
};

export type DatabaseHealthResponse = {
  status: 'ok';
  database: 'connected';
  time: string;
};
