# Graph Report - SaaS-Constructora  (2026-11-28)

## Corpus Check
- 82 files · ~41,747 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .css 2, .ico 1)

## Summary
- 730 nodes · 1531 edges · 39 communities (30 shown, 9 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 24 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9f186d59`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- LoginComponent
- Walking Skeleton: SaaS de Gestión de Proyectos para Constructoras
- frontend
- package.json
- schematics
- Frontend Guidelines (`saas-frontend`)
- invitation.service.spec.ts
- SaaS Constructora - Walking Skeleton (HU-02)
- dependencies
- devDependencies
- auth.guard.spec.ts
- @angular/core
- RegisterComponent
- scripts
- site-log.component.ts
- Frontend
- PULL_REQUEST_TEMPLATE.md
- ProjectService
- options
- AuthComponent
- ProjectListComponent
- task-board.component.ts
- TaskBoardComponent
- projectErrorMessage
- @angular/core
- permission.service.ts
- invite-worker-form.component.ts
- SaaS Dashboard Sage (Angular)
- auth.model.ts
- task.service.ts
- PrivateShellComponent
- package.json
- AcceptInvitationComponent
- Task
- production
- development
- angular.json
- environment.prod.ts

## God Nodes (most connected - your core abstractions)
1. `@angular/core` - 49 edges
2. `TaskBoardComponent` - 43 edges
3. `AuthService` - 38 edges
4. `ProjectListComponent` - 37 edges
5. `@angular/common` - 34 edges
6. `ProjectService` - 30 edges
7. `projectErrorMessage()` - 26 edges
8. `Project` - 25 edges
9. `SiteLogComponent` - 25 edges
10. `rxjs` - 20 edges

## Surprising Connections (you probably didn't know these)
- `6.3 Entidad `Project`` --references--> `Project`  [INFERRED]
  docs/walking-skeleton.md → frontend/src/app/projects/project.model.ts
- `9. Reglas de negocio mínimas (del backlog)` --references--> `Project`  [INFERRED]
  docs/walking-skeleton.md → frontend/src/app/projects/project.model.ts
- `7.3 Servicio (puerta de entrada pública del módulo)` --references--> `ProjectService`  [INFERRED]
  docs/walking-skeleton.md → frontend/src/app/projects/project.service.ts
- `11. Referencia futura: entidades del MVP por módulo (NO implementar ahora)` --references--> `Project`  [INFERRED]
  docs/walking-skeleton.md → frontend/src/app/projects/project.model.ts
- `3.2 Tres reglas para que sea realmente modular` --references--> `Project`  [INFERRED]
  docs/walking-skeleton.md → frontend/src/app/projects/project.model.ts

## Import Cycles
- None detected.

## Communities (39 total, 9 thin omitted)

### Community 1 - "Walking Skeleton: SaaS de Gestión de Proyectos para Constructoras"
Cohesion: 0.06
Nodes (32): 10. Instrucciones de montaje para el agente, 11. Referencia futura: entidades del MVP por módulo (NO implementar ahora), 12. Anexo: cambios respecto al documento de Hipótesis, 1. Alcance del skeleton, 2. Stack y versiones, 3.1 Módulos definidos, 3.2 Tres reglas para que sea realmente modular, 3.3 Dependencias entre módulos (+24 more)

### Community 2 - "frontend"
Cohesion: 0.20
Nodes (10): extract-i18n, test, builder, architect, prefix, projectType, root, sourceRoot (+2 more)

### Community 3 - "package.json"
Cohesion: 0.08
Nodes (23): name, private, version, @angular/animations, @angular/cdk, @angular/cli, @angular/compiler, @angular/compiler-cli (+15 more)

### Community 4 - "schematics"
Cohesion: 0.12
Nodes (17): schematics, skipTests, skipTests, skipTests, skipTests, skipTests, skipTests, skipTests (+9 more)

### Community 5 - "Frontend Guidelines (`saas-frontend`)"
Cohesion: 0.40
Nodes (4): 1. Patrón Arquitectónico y Estructura, 2. Reglas Innegociables del Frontend, 3. Grafo de Conocimiento (graphify), Frontend Guidelines (`saas-frontend`)

### Community 6 - "invitation.service.spec.ts"
Cohesion: 0.27
Nodes (7): request, session, apiUrl(), authInterceptor(), readAccessToken(), SKIP_AUTH, environment

### Community 7 - "SaaS Constructora - Walking Skeleton (HU-02)"
Cohesion: 0.14
Nodes (13): 1. Base de datos (PostgreSQL), 2. Backend (Spring Boot), 3. Frontend (Angular), Criterios de éxito del skeleton (HU-02), Estructura del walking skeleton, Levantar todo, Probar la API, Próximos pasos (fuera del skeleton) (+5 more)

### Community 8 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, @angular/animations, @angular/cdk, @angular/common, @angular/compiler, @angular/core, @angular/forms, @angular/platform-browser (+8 more)

### Community 9 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, @angular/cli, @angular/compiler-cli, @angular-devkit/build-angular, jasmine-core, karma, karma-chrome-launcher, karma-coverage (+4 more)

### Community 10 - "auth.guard.spec.ts"
Cohesion: 0.33
Nodes (5): authGuard(), sessionValue, safeReturnUrl(), tokenExpiresAt(), SessionNavigationService

### Community 11 - "@angular/core"
Cohesion: 0.05
Nodes (23): AccountComponent, AccountCompany, AccountProfileResponse, UpdateAccountProfileRequest, UpdateCompanyRequest, AccountService, GoogleClientIdResponse, GoogleClientIdService (+15 more)

### Community 13 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, ng, start, test, watch

### Community 14 - "site-log.component.ts"
Cohesion: 0.11
Nodes (7): SiteLogComponent, SiteLogEntry, SiteLogRecordRequest, SiteLogStatus, SiteLogType, siteLogErrorMessage(), SiteLogService

### Community 15 - "Frontend"
Cohesion: 0.22
Nodes (8): Build, Code scaffolding, Connecting to the backend, Development server, Frontend, Further help, Running end-to-end tests, Running unit tests

### Community 16 - "PULL_REQUEST_TEMPLATE.md"
Cohesion: 0.33
Nodes (5): Checklist, Evidencia (opcional), Issue relacionada, Qué cambia, Tipo de cambio

### Community 17 - "ProjectService"
Cohesion: 0.07
Nodes (23): 8.2 Archivos, ApiError, watchProjectChanges(), WatchProjectChangesOptions, ProjectChangeSubscriber, RealtimeService, FieldName, ProjectFormComponent (+15 more)

### Community 18 - "options"
Cohesion: 0.29
Nodes (10): options, assets, browser, index, outputPath, polyfills, scripts, styles (+2 more)

### Community 21 - "task-board.component.ts"
Cohesion: 0.09
Nodes (24): StageColor, AreaDetailsDraft, BoardColumn, CAPITULOS, CATEGORIAS_INSUMO, DISCIPLINAS, PERMISOS_SST, ProjectOption (+16 more)

### Community 22 - "TaskBoardComponent"
Cohesion: 0.11
Nodes (4): detailsFromTask(), emptyDetails(), emptyExtras(), TaskBoardComponent

### Community 23 - "projectErrorMessage"
Cohesion: 0.11
Nodes (3): ProjectAssignmentsComponent, projectErrorMessage(), ProjectStagesComponent

### Community 24 - "@angular/core"
Cohesion: 0.17
Nodes (10): AppComponent, loggedIn, appConfig, routes, NavigationMessageComponent, permissionGuard(), routeRole(), usersRoutes (+2 more)

### Community 25 - "permission.service.ts"
Cohesion: 0.16
Nodes (10): AccountUser, AuthorizationScope, AuthorizationUserResponse, CapabilityState, KnownCapabilities, ProjectAssignmentAuthorization, ProjectAuthorizationContext, ProjectRole (+2 more)

### Community 26 - "invite-worker-form.component.ts"
Cohesion: 0.13
Nodes (11): result, DocumentType, InvitationPreview, InvitationRole, InviteWorkerRequest, InviteWorkerResponse, invitationError(), InvitationService (+3 more)

### Community 27 - "SaaS Dashboard Sage (Angular)"
Cohesion: 0.10
Nodes (19): 10. Extensiones propuestas (no documentadas en la referencia), 11. Uso de librerías e implementación en Angular, 1. Propósito y alcance, 2. Fuentes de verdad y prioridad, 3. Identidad visual y profundidad controlada, 4. Colores primitivos y tokens semánticos, 5. Tipografía y alineación numérica, 6. Composición y medidas (+11 more)

### Community 28 - "auth.model.ts"
Cohesion: 0.13
Nodes (15): AuthUser, ForgotPasswordRequest, GoogleAuthRequest, GoogleAuthResponse, GoogleCredentialResponse, GoogleIdentityApi, GoogleTenant, LoginRequest (+7 more)

### Community 29 - "task.service.ts"
Cohesion: 0.22
Nodes (6): MoveTaskRequest, TaskArea, TaskBoard, TaskStatusInfo, taskErrorMessage(), TaskService

### Community 31 - "package.json"
Cohesion: 0.29
Nodes (6): engines, node, name, private, scripts, build

### Community 35 - "production"
Cohesion: 0.22
Nodes (9): build, builder, configurations, defaultConfiguration, production, budgets, buildTarget, fileReplacements (+1 more)

### Community 36 - "development"
Cohesion: 0.22
Nodes (9): serve, development, buildTarget, extractLicenses, optimization, sourceMap, builder, configurations (+1 more)

### Community 37 - "angular.json"
Cohesion: 0.25
Nodes (7): cli, analytics, packageManager, newProjectRoot, projects, $schema, version

## Knowledge Gaps
- **19 isolated node(s):** `@angular/animations`, `@angular/cdk`, `@angular/compiler`, `@angular/platform-browser-dynamic`, `echarts` (+14 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 303 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@angular/core` connect `@angular/core` to `package.json`, `invitation.service.spec.ts`, `auth.guard.spec.ts`, `site-log.component.ts`, `ProjectService`, `task-board.component.ts`, `@angular/core`, `permission.service.ts`, `invite-worker-form.component.ts`, `auth.model.ts`, `task.service.ts`?**
  _High betweenness centrality (0.129) - this node is a cross-community bridge._
- **What connects `@angular/animations`, `@angular/cdk`, `@angular/compiler` to the rest of the system?**
  _19 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Walking Skeleton: SaaS de Gestión de Proyectos para Constructoras` be split into smaller, more focused modules?**
  _Cohesion score 0.06060606060606061 - nodes in this community are weakly interconnected._
- **Why does `@angular/common` connect `@angular/core` to `package.json`, `invitation.service.spec.ts`, `site-log.component.ts`, `ProjectService`, `task-board.component.ts`, `projectErrorMessage`, `@angular/core`, `invite-worker-form.component.ts`, `auth.model.ts`, `task.service.ts`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._
- **Why does `TaskBoardComponent` connect `TaskBoardComponent` to `.load`, `task.service.ts`, `Task`, `task-board.component.ts`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **Should `schematics` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._