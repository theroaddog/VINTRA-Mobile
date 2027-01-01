import type { TextStyle } from 'react-native';

/**
 * Jerarquía tipográfica usando las fuentes del sistema (sin fuentes externas).
 */
export const typography = {
  /** Título de pantalla o marca. */
  title: {
    fontSize: 32,
    fontWeight: '700',
    lineHeight: 38,
    letterSpacing: 0.5,
  } satisfies TextStyle,
  /** Subtítulo de sección. */
  subtitle: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 26,
  } satisfies TextStyle,
  /** Texto de cuerpo. */
  body: {
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 22,
  } satisfies TextStyle,
  /** Texto de apoyo o etiqueta pequeña. */
  caption: {
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 18,
  } satisfies TextStyle,
  /** Texto de botones. */
  button: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 20,
  } satisfies TextStyle,
} as const;

export type AppTypography = typeof typography;
