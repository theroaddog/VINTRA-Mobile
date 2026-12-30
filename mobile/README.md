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
```

En un dispositivo físico no uses `localhost`. Después de cambiar el `.env`,
reinicia el servidor de desarrollo (`npx expo start`).

La app guarda los tokens de sesión con `expo-secure-store`. Si la sesión vence
y no se puede renovar, la app limpia los tokens y redirige a la pantalla de
inicio de sesión.

## Calidad de código

```bash
npm run lint
npm run typecheck
npm run format:check
```

> Nota: ejecuta `npm install` antes de usar estos comandos por primera vez.
