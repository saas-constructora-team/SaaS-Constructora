# Graph Report - SaaS-Constructora  (2026-11-30)

## Corpus Check
- 82 files · ~41,747 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .css 2, .ico 1)

## Summary
- 792 nodes · 1725 edges · 44 communities (32 shown, 12 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 24 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
<<<<<<< HEAD
- Built from commit: `fb96ced3`
=======
- Built from commit: `9f186d59`
>>>>>>> origin/feat/configurationCloudFare
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- LoginComponent
- Walking Skeleton: SaaS de Gestión de Proyectos para Constructoras
- @angular/core
- package.json
- schematics
- Frontend Guidelines (`saas-frontend`)
- ProjectDetailComponent
- SaaS Constructora - Walking Skeleton (HU-02)
- dependencies
- devDependencies
- auth.guard.spec.ts
- user-management.component.ts
- RegisterComponent
- scripts
- site-log.component.ts
- Frontend
- PULL_REQUEST_TEMPLATE.md
- ProjectService
- options
- accept-invitation.component.spec.ts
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
- account.component.ts
- Task
- Project
- ResetPasswordComponent
- 7. Backend: capas y contrato de la API
- environment.prod.ts
- StageColor
- ForgotPasswordComponent
- 3. Módulos del monolito modular
- 6. Modelo de datos del skeleton

## God Nodes (most connected - your core abstractions)
1. `@angular/core` - 51 edges
2. `TaskBoardComponent` - 43 edges
3. `AuthService` - 40 edges
4. `ProjectListComponent` - 39 edges
5. `Project` - 38 edges
6. `@angular/common` - 36 edges
7. `ProjectService` - 35 edges
8. `projectErrorMessage()` - 32 edges
9. `rxjs` - 25 edges
10. `ProjectDetailComponent` - 25 edges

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

## Communities (44 total, 12 thin omitted)

### Community 1 - "Walking Skeleton: SaaS de Gestión de Proyectos para Constructoras"
Cohesion: 0.11
Nodes (17): 10. Instrucciones de montaje para el agente, 11. Referencia futura: entidades del MVP por módulo (NO implementar ahora), 12. Anexo: cambios respecto al documento de Hipótesis, 1. Alcance del skeleton, 2. Stack y versiones, 4. Estructura del repositorio (monorepo), 5.1 `docker-compose.yml` (raíz), 5.2 `backend/src/main/resources/application.properties` (+9 more)

### Community 2 - "@angular/core"
Cohesion: 0.19
Nodes (11): GoogleClientIdResponse, GoogleClientIdService, ForgotPasswordRequest, MessageResponse, ResetPasswordRequest, authErrorMessage(), AuthService, GoogleState (+3 more)

### Community 3 - "package.json"
Cohesion: 0.09
Nodes (21): name, private, version, @angular/animations, @angular/cli, @angular/compiler, @angular/compiler-cli, @angular-devkit/build-angular (+13 more)

### Community 4 - "schematics"
Cohesion: 0.07
Nodes (29): cli, analytics, packageManager, prefix, projectType, root, schematics, sourceRoot (+21 more)

### Community 5 - "Frontend Guidelines (`saas-frontend`)"
Cohesion: 0.40
Nodes (4): 1. Patrón Arquitectónico y Estructura, 2. Reglas Innegociables del Frontend, 3. Grafo de Conocimiento (graphify), Frontend Guidelines (`saas-frontend`)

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
Cohesion: 0.27
Nodes (6): LoginResponse, authGuard(), sessionValue, safeReturnUrl(), tokenExpiresAt(), SessionNavigationService

### Community 11 - "user-management.component.ts"
Cohesion: 0.06
Nodes (13): InviteWorkerFormComponent, BOOLEAN_PERMISSIONS, BooleanPermissionField, normalize(), PermissionAction, PermissionOption, admin, initialSession (+5 more)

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
Nodes (29): ApiError, apiUrl(), watchProjectChanges(), WatchProjectChangesOptions, ProjectChangeSubscriber, RealtimeService, FieldName, ProjectFormComponent (+21 more)

### Community 18 - "options"
Cohesion: 0.07
Nodes (33): build, extract-i18n, serve, test, builder, configurations, defaultConfiguration, options (+25 more)

### Community 19 - "accept-invitation.component.spec.ts"
Cohesion: 0.14
Nodes (3): AcceptInvitationComponent, result, AuthComponent

### Community 21 - "task-board.component.ts"
Cohesion: 0.11
Nodes (19): AreaDetailsDraft, CAPITULOS, CATEGORIAS_INSUMO, DISCIPLINAS, PERMISOS_SST, ProjectOption, StageOption, TaskFormExtras (+11 more)

### Community 22 - "TaskBoardComponent"
Cohesion: 0.11
Nodes (4): detailsFromTask(), emptyDetails(), emptyExtras(), TaskBoardComponent

### Community 23 - "projectErrorMessage"
Cohesion: 0.10
Nodes (3): ProjectAssignmentsComponent, projectErrorMessage(), ProjectStagesComponent

### Community 24 - "@angular/core"
Cohesion: 0.18
Nodes (10): AppComponent, loggedIn, appConfig, routes, NavigationMessageComponent, permissionGuard(), routeRole(), usersRoutes (+2 more)

### Community 25 - "permission.service.ts"
Cohesion: 0.17
Nodes (9): AuthorizationScope, AuthorizationUserResponse, CapabilityState, KnownCapabilities, ProjectAssignmentAuthorization, ProjectAuthorizationContext, ProjectRole, TenantRole (+1 more)

### Community 26 - "invite-worker-form.component.ts"
Cohesion: 0.17
Nodes (14): DocumentType, InvitationPreview, InvitationRole, InviteWorkerRequest, InviteWorkerResponse, invitationError(), InvitationService, request (+6 more)

### Community 27 - "SaaS Dashboard Sage (Angular)"
Cohesion: 0.10
Nodes (19): 10. Extensiones propuestas (no documentadas en la referencia), 11. Uso de librerías e implementación en Angular, 1. Propósito y alcance, 2. Fuentes de verdad y prioridad, 3. Identidad visual y profundidad controlada, 4. Colores primitivos y tokens semánticos, 5. Tipografía y alineación numérica, 6. Composición y medidas (+11 more)

### Community 28 - "auth.model.ts"
Cohesion: 0.15
Nodes (10): AuthUser, GoogleAuthRequest, GoogleAuthResponse, GoogleCredentialResponse, GoogleIdentityApi, GoogleTenant, LoginRequest, RegisterTenantRequest (+2 more)

### Community 29 - "task.service.ts"
Cohesion: 0.20
Nodes (7): CreateTaskRequest, MoveTaskRequest, TaskArea, TaskBoard, TaskStatusInfo, taskErrorMessage(), TaskService

### Community 31 - "package.json"
Cohesion: 0.29
Nodes (6): engines, node, name, private, scripts, build

### Community 32 - "account.component.ts"
Cohesion: 0.17
Nodes (7): AccountComponent, AccountCompany, AccountProfileResponse, AccountUser, UpdateAccountProfileRequest, UpdateCompanyRequest, AccountService

### Community 37 - "7. Backend: capas y contrato de la API"
Cohesion: 0.29
Nodes (7): 7.1 Repositorio (visibilidad de paquete, regla 2), 7.2 DTOs (records), 7.3 Servicio (puerta de entrada pública del módulo), 7.4 Controlador, 7.5 Errores, 7.6 Contrato de la API, 7. Backend: capas y contrato de la API

### Community 40 - "StageColor"
Cohesion: 0.33
Nodes (4): StageColor, StageColorOption, BoardColumn, BoardStage

### Community 42 - "3. Módulos del monolito modular"
Cohesion: 0.40
Nodes (5): 3.1 Módulos definidos, 3.2 Tres reglas para que sea realmente modular, 3.3 Dependencias entre módulos, 3.4 Orden de construcción, 3. Módulos del monolito modular

### Community 43 - "6. Modelo de datos del skeleton"
Cohesion: 0.50
Nodes (4): 6.1 Migración: `V1__create_projects.sql`, 6.2 Enum `ProjectStatus`, 6.3 Entidad `Project`, 6. Modelo de datos del skeleton

## Knowledge Gaps
- **18 isolated node(s):** `@angular/animations`, `@angular/compiler`, `@angular/platform-browser-dynamic`, `echarts`, `ngx-echarts` (+13 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 319 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@angular/core` connect `@angular/core` to `account.component.ts`, `package.json`, `auth.guard.spec.ts`, `user-management.component.ts`, `site-log.component.ts`, `ProjectService`, `accept-invitation.component.spec.ts`, `task-board.component.ts`, `@angular/core`, `permission.service.ts`, `invite-worker-form.component.ts`, `task.service.ts`?**
  _High betweenness centrality (0.106) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `Project` (e.g. with `11. Referencia futura: entidades del MVP por módulo (NO implementar ahora)` and `3.2 Tres reglas para que sea realmente modular`) actually correct?**
  _`Project` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `@angular/animations`, `@angular/compiler`, `@angular/platform-browser-dynamic` to the rest of the system?**
  _18 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Walking Skeleton: SaaS de Gestión de Proyectos para Constructoras` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Why does `Project` connect `Project` to `Walking Skeleton: SaaS de Gestión de Proyectos para Constructoras`, `ProjectDetailComponent`, `.stagesFor`, `3. Módulos del monolito modular`, `6. Modelo de datos del skeleton`, `user-management.component.ts`, `site-log.component.ts`, `ProjectService`, `ProjectListComponent`, `task-board.component.ts`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._
- **Why does `@angular/common` connect `@angular/core` to `account.component.ts`, `package.json`, `user-management.component.ts`, `site-log.component.ts`, `ProjectService`, `task-board.component.ts`, `projectErrorMessage`, `@angular/core`, `invite-worker-form.component.ts`, `task.service.ts`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._