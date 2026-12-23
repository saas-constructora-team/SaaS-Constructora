# Frontend Guidelines (`saas-frontend`)

## 1. Patrón Arquitectónico, Modularidad y Visión Hexagonal
- **Patrón:** Feature-Driven Architecture (Monolito Modular en frontend). Organizado por capacidades/módulos del negocio (*features*) para mantener alta cohesión y bajo acoplamiento.
- **Visión a futuro (Arquitectura Hexagonal):** Diseñar los módulos de forma que las reglas de presentación, validaciones y casos de uso de UI no dependan directamente del framework ni del transporte HTTP. Mantener fronteras claras entre el núcleo/aplicación del módulo, los puertos (interfaces de acceso a datos, sesión o almacenamiento) y los adaptadores (cliente HTTP, interceptores JWT, mapeadores de DTOs).
- **Estructura de Directorios (Angular 21 standalone):**
  - `src/app/`: Composition root: `main.ts`, `app.config.ts`, `app.routes.ts`, `app.component.*` y `shell/` / `pages/` de la aplicación.
  - `src/features/`: Módulos funcionales (`identity`, `projects`, `tasks`, `inventory`, `site-log`, `stats`; `documents` se crea cuando se implemente). Cada feature expone un `index.ts` con su **API pública** (servicios, guards, resolvers y tipos); los componentes y rutas se importan directamente para preservar lazy-loading.
  - `src/shared/`: UI Library genérica e infraestructura (`components/` puro, `api/` con `api-url`, `auth.interceptor`, `auth-token.port`, `api-error`, `realtime.service`, y `utils/`). **Nunca** depende de `features/` ni de `app/`.
  - `src/types/`: Contratos globales idénticos a los DTOs de la API (`api-error.ts`, `authorization.ts`, `project.ts`, `session.ts`).

**Aliases TypeScript** (definidos en `tsconfig.json`; se usa `@contracts/*` en lugar de `@types/*` para no colisionar con `node_modules/@types`):
`@app/*` → `src/app/*` · `@features/*` → `src/features/*` · `@shared/*` → `src/shared/*` · `@contracts/*` → `src/types/*`.

**Reglas de frontera (verificables con `npm run check:arch`):**
1. Dentro de un feature o de `shared`: imports relativos.
2. Entre zonas distintas: alias absoluto; de feature a feature **siempre** al barrel `@features/<nombre>`, nunca a ficheros internos (salvo componentes/rutas del composition root).
3. Dirección de dependencias: `app` → `features` → `shared` / `types`; `shared` y `types` jamás importan desde `features` ni `app`. Las dependencias de sesión en `shared/api` se inyectan mediante puertos (`AUTH_ACCESS_TOKEN`), provistos desde `app.config.ts`.

## 2. Principios SOLID y Calidad de Código
El código debe ser **legible, fácil de entender y escalable**, priorizando claridad, nombres explícitos y funciones o componentes acotados:
- **S (Responsabilidad Única):** Separar vista, estado/orquestación y acceso a red; evitar componentes o módulos multipropósito.
- **O (Abierto/Cerrado):** Favorecer composición, props configurables o estrategias extensibles antes que modificar componentes centrales con cadenas de condicionales.
- **L (Sustitución de Liskov):** Respetar contratos de props, estados (`loading`, `empty`, `error`, `success`) y comportamientos en variantes de componentes o adaptadores.
- **I (Segregación de Interfaces):** Definir interfaces y DTOs acotados a lo que cada vista o componente realmente necesita.
- **D (Inversión de Dependencias):** Hacer que vistas y hooks dependan de abstracciones/servicios tipados en lugar de detalles de transporte o URLs acopladas.

## 3. Reglas Innegociables del Frontend
1. **Tipado Estricto derivado del Contrato:** Los tipos de datos de las peticiones y respuestas en el frontend (`DTOs/Interfaces`) deben ser idénticos a los definidos en el contrato de la API.
2. **Componentes UI Desacoplados:** Los componentes de `shared/components` deben ser puros e independientes del estado global o de llamadas directas a la API.
3. **Manejo Elegante de Errores HTTP:** Capturar las respuestas `400`, `403`, `404` y `409` del backend para mostrar retroalimentación clara al usuario mediante notificaciones o alertas en interfaz.

## 4. Grafo de Conocimiento (graphify)

Este repositorio **no** tiene grafo propio: usa el grafo raíz del proyecto, en
`../graphify-out/`, que cubre frontend (Angular) y backend en un solo grafo.
La función `graphify` del shell lo encuentra automáticamente hacia arriba, así
que los comandos funcionan igual dentro de cualquier subcarpeta.

Reglas:
- Si `../graphify-out/graph.json` existe, ejecuta `graphify query "<pregunta>"` **antes** del primer `grep`, búsqueda o lectura de código fuente para preguntas sobre el código. Pasa esta regla en el prompt de todo subagente que explore código.
- Usa `graphify path "<A>" "<B>"` para relaciones entre símbolos y `graphify explain "<concepto>"` para conceptos puntuales. Si el nombre es ambiguo, usa el `node id` completo que muestra el error.
- Lee archivos fuente solo para las líneas que el grafo (o una lectura previa) ya localizó. Revisa `../graphify-out/GRAPH_REPORT.md` solo para arquitectura general.
- Para actualizar el grafo, ejecútalo **desde la raíz del proyecto** (`SaaS-Constructora`), nunca desde esta carpeta: `cd .. && graphify update .` (solo AST, sin costo de API).