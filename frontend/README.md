# Frontend

This project was generated with [Angular CLI](https://github.com/angular/angular-cli) version 18.2.21.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

### Connecting to the backend

Services call relative `/api/...` URLs. `src/app/core/auth.interceptor.ts` rewrites
them using `src/app/core/api-url.ts`, which reads `environment.apiBaseUrl`.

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
