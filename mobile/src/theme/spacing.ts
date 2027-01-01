/** Escala de espaciado en múltiplos de 4/8. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** Radios de borde consistentes para tarjetas, botones e inputs. */
export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export type AppSpacing = typeof spacing;
export type AppRadii = typeof radii;
