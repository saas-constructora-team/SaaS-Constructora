# Plan de Arquitectura y Reorganización del Frontend (`features` / `shared` / `types`)

> Documento de ejecución aprobado para `frontend/`.
> **Alcance acordado:** 6 features, **solo estructura + imports** (sin cambiar lógica ni tests), protección del trabajo WIP mediante commit en rama nueva.
> **Referencias:** `AGENTS.md`, `docs/walking-skeleton.md`, `MEMORY.md`, `../graphify-out/GRAPH_REPORT.md`.

---

## 1. Diagnóstico del estado actual

| Hallazgo | Impacto |
|---|---|
| `src/app/core/` (24 ficheros) mezcla 6 responsabilidades: HTTP/JWT, SSE, diálogos, guards/permisos, estado de proyecto activo y shell | Es el nodo que más acopla: 13 imports a `auth`, 5 a `projects`, y es consumido por los 8 módulos restantes |
| No existen `src/features/`, `src/shared/` ni `src/types/` | El árbol no refleja `AGENTS.md` |
| Modelos compartidos (`Project`, `LoginResponse`, `AuthorizationUserResponse`, `ApiError`) viven dentro de features | `shared` no puede importarlos sin violar la dirección de dependencias |
| `templateUrl` / `styleUrl` son relativos al `.ts` (`./inventory.css` lo comparten 3 componentes) | Los ficheros de cada componente deben moverse **juntos** al mismo destino |
| `AGENTS.md` menciona Next.js/React Router, pero el proyecto es Angular 21 standalone | Ajustar el documento al stack real (fase 4) |
| `graphify` no está en `$PATH` y `../graphify-out/GRAPH_REPORT.md` tiene marcadores de conflicto | Se usó `GRAPH_REPORT.md` + `graph.json` como base; regenerar cuando el CLI esté disponible |
| Árbol sucio: 4 ficheros modificados + 4 rutas nuevas (login-loading, confirm-dialog, `styles.css`, `AGENTS.md`) | Hay que preservarlos **antes** de mover nada; el retardo temporal `LOGIN_LOADING_MIN_MS = 5000` no se toca |
| Advertencias preexistentes de budgets (initial >500 kB, CSS de `account` y `user-management`) | No son regresión de esta reorganización; no se corrigen aquí |

**Acoplamiento medido (imports entre zonas):** `core ↔ auth` (24), `projects → core` (11), `inventory → projects` (9), `users → auth` (11), `tasks → inventory` (6), `projects → users` (3). No hay ciclos de módulo ES detectados, pero sí dependencias cruzadas que se ordenarán con barrels.

**Inventario:** 110 ficheros bajo `src/app/` (`account` 3, `auth` 18, `core` 24, `inventory` 18, `projects` 14, `site-log` 4, `stats` 3, `tasks` 11, `users` 9, raíz de `app` 6).

---

## 2. Arquitectura objetivo

```
frontend/src/
├── main.ts  index.html  styles.css  environments/        ← SIN CAMBIOS (angular.json estable)
│
├── types/                         ← Contratos API compartidos por ≥2 features (1:1 con DTOs backend)
│   ├── api-error.ts               ← core/api-error.model.ts
│   ├── authorization.ts           ← core/authorization.model.ts
│   ├── project.ts                 ← projects/project.model.ts
│   └── session.ts                 ← auth/auth.model.ts
│
├── shared/                        ← Sin dependencias de features (regla AGENTS.md §3.2)
│   ├── api/
│   │   ├── api-url.ts             ← core/api-url.ts
│   │   ├── auth.interceptor.ts    ← core/auth.interceptor.ts
│   │   ├── api-error.ts (+spec)   ← core/api-error.ts (+spec)
│   │   └── realtime.service.ts (+spec) ← core/realtime.service.ts (+spec)
│   ├── components/                ← UI pura, sin estado global ni HttpClient
│   │   ├── ui-dialog.component.ts ← core/ui-dialog.component.ts
│   │   └── confirm-dialog/confirm-dialog.component.ts ← core/confirm-dialog/… (WIP)
│   └── utils/
│       ├── navigation.utils.ts    ← core/navigation.utils.ts
│       ├── password-policy.ts (+spec) ← core/password-policy.ts (+spec)
│       └── form-validators.ts (+spec) ← inventory/inventory.validators.ts (+spec)
│
├── app/                           ← Composition root: rutas + shell (sin lógica de negocio)
│   ├── app.component.{ts,html,css,spec.ts}, app.config.ts, app.routes.ts
│   ├── shell/private-shell.component.ts          ← core/private-shell.component.ts (WIP)
│   └── pages/navigation-message.component.ts     ← core/navigation-message.component.ts
│
└── features/
    ├── identity/                  ← auth + usuarios + invitaciones + cuenta (módulo `identity` del backend)
    │   ├── index.ts               ← API pública
    │   ├── auth/                  ← 18 ficheros (incl. components/auth-brand-lockup y login-loading/*)
    │   ├── users/                 ← 9 ficheros (incl. users.routes.ts)
    │   ├── account/               ← 3 ficheros
    │   └── application/           ← auth.guard(+spec), permission.guard, permission.service(+spec),
    │                                route-role.resolver, session-navigation.service
    ├── projects/
    │   ├── index.ts               ← API pública (ProjectService, ActiveProjectService, watchProjectChanges…)
    │   ├── application/           ← active-project.service.ts, project-changes.ts (antes en `core`)
    │   └── …                      ← 12 ficheros restantes (project.model.ts → types/project.ts)
    ├── tasks/                     ← 11 ficheros
    ├── inventory/                 ← 18 ficheros (inventory.css se queda junto a sus 3 componentes)
    ├── site-log/                  ← 4 ficheros
    └── stats/                     ← 3 ficheros
```

**Decisiones concretas de ubicación:**

- `identity` agrupa `auth`, `users`, `account` e invitaciones porque el backend los posee en un único módulo `identity` (`docs/walking-skeleton.md` §3.1) y así se evita el ciclo `auth ↔ users`.
- `active-project.service.ts` y `project-changes.ts` salen de `core` y entran en `features/projects/application/`: son estado/casos de uso de `projects`, no infraestructura genérica. Esto elimina la inversión `core → projects`.
- Guards, permisos y `session-navigation.service.ts` entran en `features/identity/application/`: dependen de `AuthService` y son reglas de aplicación de `identity`.
- `stage-colors.ts` permanece en `projects` y se exporta por `projects/index.ts` (`tasks` lo consume por la API pública); es paleta ligada al contrato `StageColor`.
- `inventory.validators.ts` pasa a `shared/utils/form-validators.ts`: es genérico y lo usan `inventory` y `tasks`.
- **No se crea `documents/`** ni carpetas vacías (regla del walking skeleton §4).

---

## 3. Aliases y contrato de imports

En `tsconfig.json` (heredado por `tsconfig.app.json` y `tsconfig.spec.json`, sin tocar `angular.json`):

```json
"paths": {
  "@app/*": ["./src/app/*"],
  "@features/*": ["./src/features/*"],
  "@shared/*": ["./src/shared/*"],
  "@contracts/*": ["./src/types/*"]
}
```

> **Sin `baseUrl`:** está deprecado en TypeScript 5.x (y marcado como error por el IDE/LS). Con `moduleResolution: "bundler"`, `paths` admite rutas relativas al `tsconfig.json` (`./src/...`), por lo que `baseUrl` es innecesario.
> **Por qué `@contracts/*` y no `@types/*`:** `@types/*` colisiona con la resolución de `node_modules/@types` de TypeScript.

**Reglas de importación (aplicadas por codemod):**

1. Dentro del mismo feature o subcarpeta de `shared`: relativo (`./`, `../`).
2. Entre zonas distintas: alias absoluto.
3. De feature a feature: **siempre al barrel público** `@features/<nombre>` (nunca `@features/projects/project.service`). Si un símbolo falta en el `index.ts`, se añade al barrel en el mismo paso.
4. `app.routes.ts` mantiene `loadComponent: () => import('@features/.../component')` directo al fichero para no alterar los chunks lazy.

---

## 4. Plan de ejecución por fases

Cada fase = un commit atómico + verificación verde. Ninguna fase cambia comportamiento.

### Fase 0 — Punto de partida seguro

```bash
git checkout -b chore/frontend-reorg
git add -A && git commit -m "chore: snapshot WIP antes de reorganizar el frontend"
npm run build
npm run test -- --watch=false --browsers=ChromeHeadless
```

Guardar el output como baseline (incluidas las advertencias de budgets preexistentes).

### Fase 1 — Aliases + movimientos mecánicos (`git mv`)

1. Añadir `paths` (con valores `./src/...`, sin `baseUrl`) a `tsconfig.json`.
2. Generar `moves.json` explícito con los 110 destinos (tabla del §2; sin heurísticas).
3. Ejecutar `git mv` para cada fichero, creando la nueva estructura. `git mv` conserva historial y detecta renames.
4. Codemod determinista (script temporal en `/tmp/opencode/reorg/`, **no commiteado**) sobre todos los `.ts`:
   - Resolver cada especificador relativo (`from '...'`, `export ... from '...'`, `import('...')`) contra la **ruta antigua** del fichero (usando el mapa inverso `new → old`).
   - Traducir al destino nuevo y emitir relativo (misma zona) o alias (zona distinta).
   - **No tocar** `templateUrl`, `styleUrl`, SQL, ni cuerpos de componentes/tests.
5. Crear los 6 `index.ts` de features con exportaciones explícitas (servicios, guards, modelos propios y re-exports de `@contracts/*` cuando proceda).
6. Ajustar `app.routes.ts` para apuntar a los barrels/rutas nuevas.

**Aceptación:** `npx tsc -p tsconfig.app.json --noEmit`, `npx tsc -p tsconfig.spec.json --noEmit`, `npm run build` y `npm run test -- --watch=false --browsers=ChromeHeadless` sin errores nuevos; `git diff` muestra únicamente cambios en `tsconfig.json` y líneas `import`/`export`.

```bash
git add -A && git commit -m "chore(frontend): mover ficheros a features/shared/types y aliases"
```

### Fase 2 — Cierre de fronteras (solo imports)

Sustituir los imports directos entre features por `@features/<nombre>` usando los barrels creados en Fase 1. Verificar que:

- Ningún fichero de `shared/` o `types/` importa desde `features/` o `app/`.
- Ningún feature importa ficheros internos de otro feature.
- `src/styles.css`, `src/environments/*`, `src/main.ts`, `angular.json` quedan intactos.

```bash
npm run build && npm run test -- --watch=false --browsers=ChromeHeadless
git add -A && git commit -m "chore(frontend): encaminar imports entre features por API publica"
```

### Fase 3 — Verificación estructural

Script ligero `scripts/check-architecture.mjs` (Node puro, sin dependencias nuevas; añadible a `package.json` como `check:arch` y a CI):

- Detecta imports relativos que cruzan zonas top-level.
- Detecta deep imports a `@features/X/...` desde fuera de `X`.
- Detecta `shared|types → features|app`.
- Comprueba que no quedan paths rotos.

```bash
npm run check:arch && npm run build && npm run test -- --watch=false --browsers=ChromeHeadless
git add -A && git commit -m "chore(frontend): guard de limites arquitectonicos"
```

### Fase 4 — Documentación (cierre)

- Actualizar `AGENTS.md`: corregir la referencia a Next.js/React Router por Angular standalone, documentar aliases, barrels, DAG permitido y la regla de `shared` sin dependencias de features.
- Actualizar `README.md` con el nuevo árbol y los comandos de verificación.
- Cuando `graphify` esté disponible en el shell: `cd .. && graphify update .` desde la raíz del proyecto (regla `AGENTS.md` §4) y resolver los marcadores de conflicto de `GRAPH_REPORT.md`.

---

## 5. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Perder los cambios WIP (login-loading, confirm-dialog, `styles.css`) | Commit WIP en `chore/frontend-reorg` antes del primer `git mv`; todos los movimientos son `git mv` sobre ese commit |
| Romper `templateUrl`/`styleUrl` | `inventory.css` y los `.html`/`.css` se mueven en el mismo destino que su componente; codemod no toca esas propiedades |
| Olvidar un `import()` dinámico | El codemod cubre `import('...')` explícitamente y `tsc --noEmit` + build fallan si queda uno |
| Confusión entre advertencias viejas y regresiones | Baseline guardado en Fase 0; budget de `account`/`user-management` ya existía |
| Alias `@types/*` sombreando dependencias | Se usa `@contracts/*` |
| Barrels que generen ciclos de inicialización | Exportan solo servicios/guards/modelos; los componentes lazy se importan directamente desde `app.routes.ts` |
| Revisión difícil de 110 ficheros | Un commit por fase y `moves.json` auditable; `git diff -M` muestra renames puros |

---

## 6. Fuera de alcance de este plan (backlog posterior, PRs separados)

Una vez verde la Fase 3, el siguiente paso natural hacia la **arquitectura hexagonal** sin haber tocado lógica en la reorg:

1. **Romper los 2 ciclos de dependencia** con puertos + InjectionTokens: `projects → users` (puerto `UserDirectoryPort` en `projects/ports`, adaptador en `identity/adapters`, provisto en `app.config.ts`) y `tasks → inventory`.
2. **Escalar `src/styles.css` (2964 líneas)** a `src/shared/styles/{tokens,base,layout,forms,components}.css` agregados por `@import`, manteniendo `angular.json` apuntando a `src/styles.css`.
3. **SRP en componentes grandes** (`task-board` 1347 líneas, `account` 806, `user-management` 680, `site-log` 634, `project-list` 634, `private-shell` 543): extraer templates inline a `.html` y componentes presentacionales a `components/`.
4. **Añadir `check:arch` a `.github/workflows/ci.yml`** para que el límite no se degrade.
