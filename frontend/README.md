# Frontend

Angular 21 standalone (generado originalmente con Angular CLI 18.2.21).

## Arquitectura de carpetas

```
src/
├── app/          # composition root: app.config.ts, app.routes.ts, shell/, pages/
├── features/     # identity, projects, tasks, inventory, site-log, stats (cada uno con index.ts)
├── shared/       # api/, components/, utils/ — sin dependencias de features
├── types/        # contratos de la API (api-error, authorization, project, session)
├── environments/ # apiBaseUrl (fileReplacements en angular.json)
└── styles.css    # estilos globales
```

Aliases: `@app/*`, `@features/*`, `@shared/*`, `@contracts/*` (`src/types/*`).
El detalle de la reorganización y su plan de ejecución está en `../PlanArquitectura-ReorganizacionFeatures.md`.

### Verificación

```bash
npm run check:arch   # límites entre features / shared / types
npm run build
npm run test -- --watch=false --browsers=ChromeHeadless
```

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

### Connecting to the backend

Services call relative `/api/...` URLs. `src/shared/api/auth.interceptor.ts` rewrites
them using `src/shared/api/api-url.ts`, which reads `environment.apiBaseUrl`.

- **Development:** `environment.ts` has an empty base, so `ng serve` resolves
  `/api` through `proxy.conf.json` to `http://localhost:8080`.
- **Production:** `environment.prod.ts` sets
  `https://saas-constructora-backend.onrender.com/api`. `angular.json` applies it
  automatically via `fileReplacements` in the `production` configuration, which
  is the default for `ng build` / `npm run build`. **No Cloudflare variables are
  needed** — just push and let the connected build run.

The backend must allow this frontend origin in `APP_CORS_ALLOWED_ORIGINS`.
The Google client-id is still fetched at runtime from
`GET /api/auth/google/client-id`, and the frontend origin must be registered as
an *Authorized JavaScript origin* in Google Cloud Console.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
