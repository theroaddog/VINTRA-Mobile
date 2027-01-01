# VINTRA Mobile

App móvil de VINTRA construida con React Native, Expo, TypeScript y Expo Router.

## Requisitos

- Node.js LTS y npm.
- App **Expo Go** instalada en el celular (Android o iOS).

## Puesta en marcha

```bash
cd mobile
npm install
```

Si Expo advierte de versiones incompatibles con el SDK, ejecuta:

```bash
npx expo install --fix
```

Después arranca el servidor de desarrollo:

```bash
npx expo start
```

## Abrir la app en el celular

1. Conecta el celular y el computador a la **misma red Wi-Fi**.
2. Ejecuta `npx expo start`.
3. En Android, abre Expo Go y escanea el código QR.
4. En iOS, escanea el código QR con la cámara y ábrelo en Expo Go.
5. Si la red bloquea la conexión, usa el modo túnel:

   ```bash
   npx expo start --tunnel
   ```

## Conexión con la API

La API corre en el backend en el puerto **3002**. Desde un dispositivo físico no
uses `localhost`: apunta a la IP LAN de la máquina donde corre el backend, por
ejemplo `http://192.168.1.10:3002`.

### Variables de entorno

Copia `mobile/.env.example` a `mobile/.env` y ajusta `EXPO_PUBLIC_API_URL` a la
IP LAN de la máquina donde corre el backend y el puerto 3002:

```bash
cp .env.example .env
```

```dotenv
EXPO_PUBLIC_API_URL=http://192.168.1.10:3002
EXPO_PUBLIC_USE_MOCKS=false
```

En un dispositivo físico no uses `localhost`. Después de cambiar el `.env`,
reinicia el servidor de desarrollo (`npx expo start`).

La app guarda los tokens de sesión con `expo-secure-store`. Si la sesión vence
y no se puede renovar, la app limpia los tokens y redirige a la pantalla de
inicio de sesión.

## Navegación y pantallas

Tras iniciar sesión, la app abre la navegación principal por pestañas:

- **Inicio**: presentación de VINTRA y contexto de Buenaventura.
- **Rutas**: horarios activos de recolección (`GET /api/v1/schedules?isActive=true`).
- **Reportes**: sección informativa; el registro de reportes ciudadanos está
  en construcción.
- **Perfil**: datos del usuario (`GET /api/v1/auth/me` cuando no hay caché en
  memoria) y cierre de sesión (`POST /api/v1/auth/logout`).

La interfaz usa el Design System de `mobile/src/theme`, con verde primario
`#2f7d3b`.

### Datos de ejemplo sin backend

Para desarrollar sin el backend disponible, define
`EXPO_PUBLIC_USE_MOCKS=true` en `mobile/.env`. La pestaña Rutas mostrará
horarios simulados en lugar de consultar la API. Recuerda reiniciar
`npx expo start` después de cambiar el `.env`.

## Calidad de código

```bash
npm run lint
npm run typecheck
npm test
npm run format:check
```

> Nota: ejecuta `npm install` antes de usar estos comandos por primera vez.

> Nota: `mobile/package.json` fija `testTimeout` a 60000 ms en Jest porque en
> equipos lentos el valor por defecto de 5 s se agota al cargar las dependencias
> de test.
