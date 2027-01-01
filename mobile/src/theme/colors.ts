/**
 * Paleta de colores de VINTRA mobile, alineada con la web
 * (`frontend/src/styles/theme.css` y `frontend/src/landing-home.css`).
 */
export const colors = {
  /** Verde principal de marca. */
  primary: '#2f7d3b',
  /** Verde oscuro para énfasis y encabezados. */
  primaryDark: '#075c42',
  /** Fondo general de la aplicación. */
  background: '#f2f7f4',
  /** Fondo de tarjetas y controles. */
  surface: '#ffffff',
  /** Texto principal. */
  text: '#20352b',
  /** Texto secundario y etiquetas. */
  textSecondary: '#4a5568',
  /** Bordes y separadores. */
  border: '#d7e3dc',
  /** Verde claro para fondos de énfasis. */
  primaryLight: '#e7f3ec',
  /** Errores y acciones destructivas. */
  danger: '#b42318',
  /** Acento ámbar para avisos y detalles. */
  accent: '#ffc94d',
  /** Texto sobre fondos de color primario o de peligro. */
  textOnPrimary: '#ffffff',
} as const;

export type AppColors = typeof colors;
