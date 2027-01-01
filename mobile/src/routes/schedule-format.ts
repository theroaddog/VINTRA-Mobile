import type { Schedule } from '../api/types';

const DAY_LABELS: Record<number, string> = {
  1: 'Lun',
  2: 'Mar',
  3: 'Mié',
  4: 'Jue',
  5: 'Vie',
  6: 'Sáb',
  7: 'Dom',
};

/** Nombre visible de un horario: nombre propio, microrruta o texto genérico. */
export function formatScheduleName(schedule: Schedule): string {
  const name = schedule.name?.trim();
  if (name) return name;
  const microrouteName = schedule.microrouteName?.trim();
  if (microrouteName) return microrouteName;
  return 'Ruta sin nombre';
}

/** Días de la semana en español, por ejemplo `Lun, Mié, Vie`. */
export function formatScheduleDays(daysOfWeek: readonly number[]): string {
  const labels: string[] = [];
  for (const day of daysOfWeek) {
    const label = DAY_LABELS[day];
    if (label && !labels.includes(label)) {
      labels.push(label);
    }
  }
  return labels.length > 0 ? labels.join(', ') : 'Sin días';
}

/** Recorta `HH:MM:SS` a `HH:MM` para mostrar la hora. */
export function formatScheduleTime(time: string): string {
  const trimmed = time.trim();
  const parts = trimmed.split(':');
  if (parts.length >= 2) {
    return `${parts[0].padStart(2, '0')}:${parts[1]}`;
  }
  return trimmed;
}
