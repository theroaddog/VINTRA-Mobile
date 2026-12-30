# Reglas del proyecto VINTRA (obligatorias para todos los agentes)

## Qué es VINTRA
Plataforma web y móvil para la gestión, coordinación y seguimiento de rutas de
recolección de residuos sólidos (proyecto piloto: Buenaventura, Colombia).
Conecta la operación del servicio de aseo con la ciudadanía.

## Estructura del monorepo
- `backend/`   → API NestJS + TypeScript (TypeORM). Tests con Jest. Lint con oxlint.
- `frontend/`  → Web React + Vite. Tests con Vitest. Lint con oxlint.
- `mobile/`    → App React Native con Expo + TypeScript + Expo Router (en construcción).
- `database/`  → Migraciones, seeders y triggers de PostgreSQL.
- `docs/`      → Documentación. La especificación de la API vive en `docs/openapi.yaml`
  y `docs/API_SPECIFICATION.md`. Léelas antes de tocar endpoints.

## Comandos que importan
- Base de datos: `docker compose up -d database` (PostgreSQL orquestado con
  Docker Compose).
- Backend: `cd backend && npm test` (unitarios), `npm run test:e2e` (e2e),
  `npm run lint`, `npm run build`.
- Frontend: `cd frontend && npm test` (Vitest), `npm run lint`, `npm run build`.
- Mobile: `cd mobile && npm test`, `npm run lint` (si la carpeta aún no existe, no
  inventes archivos: pregunta a la persona).

## Reglas de código
- Código, identificadores, nombres de ramas y mensajes de commit en inglés
  (convención: `feat|fix|test|chore|docs(backend|frontend|mobile): ...`).
- Todo texto visible para el usuario (UI, emails, mensajes de error de negocio)
  en español.
- El backend responde siempre DTOs tipados; nunca se filtran entidades de TypeORM
  directamente en los controladores.
- Autenticación con JWT (`JWT_SECRET` del `.env`). Nunca subas secretos al repo.
- Los puertos: backend 3002, frontend web 5173 (dev) / 5174 (Docker),
  PostgreSQL 5433 en el host según el .env (docker-compose usa 5432 solo como
  default si no hay .env).
- Endpoints de salud que NO deben romperse: `GET /health` y `GET /health/db`.
- Toda nueva ruta de API debe estar documentada en `docs/openapi.yaml`.
