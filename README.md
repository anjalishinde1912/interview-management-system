# Interview Candidate Entry & Exit Management System

Tracks each interview visit from start to finish: candidate registration → arrival (IN) → interview → overdue follow-up and extensions (max 2) → exit (OUT) → history.

## Structure

```
docker-compose.yml           local PostgreSQL 16 + Redis 7
backend/                     NestJS 11 + Prisma 6 + BullMQ + Socket.IO
  prisma/schema.prisma       the shared data model (docs/features/README.md)
  prisma/seed.ts             example role mappings + default settings
  src/main.ts                /api prefix, helmet, cookies, CORS, global validation
  src/app.module.ts          config, Redis/BullMQ, global guards, all feature modules
  src/config/                environment variable validation (app won't start if invalid)
  src/common/
    decorators/              @Public()  @Roles(...)  @CurrentUser()
    guards/                  AuthGuard (deny by default) → RolesGuard ("No access yet" = 403)
    prisma/                  PrismaService (global)
    realtime/                the single Socket.IO gateway (rooms user:{id}, role:{ROLE})
    queue/                   BullMQ queue names
    types/                   AuthUser
  src/modules/<feature>/     <feature>.module/controller/service.ts + dto/
                             notifications + interview-monitoring also have a BullMQ *.processor.ts
frontend/                    React 19 + TypeScript (Vite 7) + Tailwind 4 + shadcn/ui
  src/app/                   App (providers) + router
  src/shared/
    api/                     fetch client (cookies, NestJS error parsing)
    auth/                    AuthProvider, useAuth, RequireAuth (route guard by role)
    socket/                  shared socket.io client + useSocketEvent hook
    layout/                  AppLayout (role-based nav), NotFound, FullPageMessage
    lib/                     cn() for shadcn, office-time-zone formatting
    ui/                      shadcn/ui components land here (npx shadcn add button)
    types/                   Role
  src/features/<feature>/    api/  components/  hooks/  pages/
docs/features/               one review doc per feature + shared model & checklist
```

## Getting started

Requires Node 20.19+ (22 recommended) and Docker.

```bash
# 1. Database and Redis
docker compose up -d

# 2. API  →  http://localhost:3000/api/health
cd backend
cp .env.example .env          # then set SESSION_SECRET / ACTION_TOKEN_SECRET
npm install                   # also runs prisma generate
npx prisma migrate dev --name init
npm run db:seed
npm run start:dev

# 3. Web app  →  http://localhost:5173  (proxies /api and /socket.io to the API)
cd frontend
cp .env.example .env
npm install
npm run dev
```

Useful scripts: backend `npm test`, `npm run lint`, `npm run prisma:studio`; frontend `npm run build`, `npm run lint`.

**Signing in locally:** with `AUTH_DEV_LOGIN=true` in `backend/.env`, the login page shows a development form. Enter an email first: an existing account gets **Login** (no other fields), a new one gets **Sign up** (name, position). When signing up, use position `System Administrator` for ADMIN, `HR Executive` for HR, `Security Officer` for SECURITY. Company SSO is used once the `OIDC_*` variables are set. Build progress and the per-feature process: [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md).

## Conventions

- **Where code goes:** a feature's backend code stays in `src/modules/<feature>/`, and its frontend code in `src/features/<feature>/`. Anything used by two or more features goes in `common/` or `shared/`.
- **Auth:** routes need a signed-in user with a role by default. Use `@Roles(...)` to restrict a route and `@Public()` to open one; only health, the SSO routes and `/a/:signedToken` may be public. Row scoping ("own" interviews) belongs in services.
- **Messages:** features never send email or socket messages directly. They call `NotificationsService.send(...)`, which only adds a job to the queue.
- **Live updates:** inject `RealtimeGateway` and call `emitToUser` or `emitToRoles`. On the frontend, use `useSocketEvent`.
- **Time:** the API stores and returns UTC; the UI formats with `formatOfficeTime` / `formatOfficeDateTime`.
- **Limits and times:** never hard-code them. They come from the `Setting` table or env vars.

## Features

| # | Feature | Review doc |
|---|---------|-----------|
| 01 | auth | [docs/features/01-auth.md](docs/features/01-auth.md) |
| 02 | candidates | [docs/features/02-candidates.md](docs/features/02-candidates.md) |
| 03 | interviewers | [docs/features/03-interviewers.md](docs/features/03-interviewers.md) |
| 04 | interviews | [docs/features/04-interviews.md](docs/features/04-interviews.md) |
| 05 | candidate-entry | [docs/features/05-candidate-entry.md](docs/features/05-candidate-entry.md) |
| 06 | interview-monitoring | [docs/features/06-interview-monitoring.md](docs/features/06-interview-monitoring.md) |
| 07 | follow-up-and-extensions | [docs/features/07-follow-up-and-extensions.md](docs/features/07-follow-up-and-extensions.md) |
| 08 | candidate-exit | [docs/features/08-candidate-exit.md](docs/features/08-candidate-exit.md) |
| 09 | dashboard | [docs/features/09-dashboard.md](docs/features/09-dashboard.md) |
| 10 | notifications | [docs/features/10-notifications.md](docs/features/10-notifications.md) |

Start with [docs/features/README.md](docs/features/README.md): roles, data model, status flow and the common review checklist.
