# Frontend Guidelines (`saas-frontend`)

## 1. Patrón Arquitectónico, Modularidad y Visión Hexagonal
- **Patrón:** Feature-Driven Architecture (Monolito Modular en frontend). Organizado por capacidades/módulos del negocio (*features*) para mantener alta cohesión y bajo acoplamiento.
- **Visión a futuro (Arquitectura Hexagonal):** Diseñar los módulos de forma que las reglas de presentación, validaciones y casos de uso de UI no dependan directamente del framework ni del transporte HTTP. Mantener fronteras claras entre el núcleo/aplicación del módulo, los puertos (interfaces de acceso a datos, sesión o almacenamiento) y los adaptadores (cliente HTTP, interceptores JWT, mapeadores de DTOs).
- **Estructura de Directorios:**
  - `src/app/`: Rutas y vistas de la aplicación (Next.js App Router / React Router).
  - `src/features/`: Módulos funcionales (`identity`, `projects`, `site-log`, `documents`).
  - `src/shared/`: UI Library genérica (`components/`, `api/` con cliente configurado e interceptores JWT, `utils/`).
  - `src/types/`: Tipos globales e interfaces compartidas.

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