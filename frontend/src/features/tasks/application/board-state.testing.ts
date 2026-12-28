import * as fc from 'fast-check';
import { Task, TaskBoard, TaskStatusInfo } from '../task.model';
import { ProjectChangeEvent } from '@contracts/project';

/* ---------- Generadores compartidos por los property tests de board-state (sin describe/it) ---------- */

/** Nombres cortos para que se repitan entre proyectos. */
const STATUS_NAMES = ['Por hacer', 'En curso', 'En revisión', 'Hecho'] as const;

export const statusInfoArb = (id: string, name: string, order: number): fc.Arbitrary<TaskStatusInfo> =>
  fc.record({
    id: fc.constant(id),
    name: fc.constant(name),
    color: fc.constantFrom('#111111', '#22aa22', '#cc3333'),
    order: fc.constant(order),
    isDefault: fc.boolean(),
    isSystem: fc.boolean(),
  });

/** Catálogo de un proyecto: 1 a 4 estados con id único y nombre tomado de un conjunto pequeño. */
const projectStatusesArb = (projectIndex: number): fc.Arbitrary<TaskStatusInfo[]> =>
  fc
    .uniqueArray(fc.constantFrom(...STATUS_NAMES), { minLength: 1, maxLength: 4 })
    .chain((names) =>
      fc.tuple(...names.map((name, order) => statusInfoArb(`status-p${projectIndex}-${order}`, name, order))),
    );

const nullableText = fc.option(fc.string({ maxLength: 20 }), { nil: null });

export const taskArb = (index: number, projectId: string, statuses: TaskStatusInfo[]): fc.Arbitrary<Task> =>
  fc.record({
    id: fc.constant(`task-${index}`),
    projectId: fc.constant(projectId),
    title: fc.string({ minLength: 1, maxLength: 20 }),
    description: nullableText,
    status: fc.constantFrom(...statuses),
    area: fc.constant(null),
    assignee: fc.constant(null),
    validator: fc.constant(null),
    fechaFinPrevista: fc.constant(null),
    areaDetails: fc.constant(null),
    createdBy: fc.constant('user-1'),
    createdAt: fc.constant('2025-01-01T00:00:00Z'),
    stageId: fc.option(fc.constant('stage-0'), { nil: null }),
  });

/** Tablero con 1 a 5 proyectos y 0 a 50 tareas; los nombres de estado se repiten entre proyectos. */
export const boardArb: fc.Arbitrary<TaskBoard> = fc
  .integer({ min: 1, max: 5 })
  .chain((projectCount) =>
    fc.tuple(...Array.from({ length: projectCount }, (_, i) => projectStatusesArb(i))),
  )
  .chain((catalogs) =>
    fc
      .array(fc.nat({ max: catalogs.length - 1 }), { minLength: 0, maxLength: 50 })
      .chain((projectOfTask) =>
        fc.tuple(
          ...projectOfTask.map((projectIndex, i) => taskArb(i, `project-${projectIndex}`, catalogs[projectIndex])),
        ),
      )
      .map((tasks) => ({
        catalogs,
        board: {
          stages: [
            { id: 'stage-0', projectId: 'project-0', name: 'Etapa', order: 0, color: 'SAGE', closed: false },
          ],
          tasks,
          truncated: false,
        } as TaskBoard,
      })),
  )
  .map(({ board }) => board);

/** Estados destino posibles: los de cualquier proyecto, con nombres repetidos pero ids distintos. */
export const targetStatusArb: fc.Arbitrary<TaskStatusInfo> = fc
  .tuple(fc.nat({ max: 4 }), fc.nat({ max: 3 }), fc.constantFrom(...STATUS_NAMES))
  .chain(([projectIndex, order, name]) => statusInfoArb(`status-p${projectIndex}-${order}`, name, order));

/** Tablero con al menos una tarea, el índice de la tarea a mover y el estado destino. */
export const boardWithMoveArb = boardArb
  .filter((board) => board.tasks.length > 0)
  .chain((board) =>
    fc.record({
      board: fc.constant(board),
      taskIndex: fc.nat({ max: board.tasks.length - 1 }),
      target: targetStatusArb,
    }),
  );

/** Tarea entrante (como la devolvería el servidor) con el id indicado y un estado cualquiera. */
export const incomingTaskArb = (id: string): fc.Arbitrary<Task> =>
  fc.tuple(fc.nat({ max: 4 }), targetStatusArb).chain(([projectIndex, status]) =>
    taskArb(0, `project-${projectIndex}`, [status]).map((task) => ({ ...task, id })),
  );

/* ---------- Avisos (ProjectChangeEvent) para las propiedades 7 a 9 ---------- */

export const EVENT_SECTIONS: ProjectChangeEvent['section'][] = [
  'TASK',
  'STAGE',
  'PROJECT',
  'PROGRESS',
  'ASSIGNMENT',
  'SITE_LOG',
  'DOCUMENT',
];

/** Ids de proyecto y de tarea de rangos pequeños para que haya colisiones (proyectos visibles, tareas propias). */
export const projectIdArb: fc.Arbitrary<string> = fc.nat({ max: 4 }).map((i) => `project-${i}`);
export const taskIdArb: fc.Arbitrary<string> = fc.nat({ max: 49 }).map((i) => `task-${i}`);

/** Aviso con sección TASK/STAGE/otras. eventId de un rango pequeño: puede repetirse entre avisos. */
export const projectChangeEventArb: fc.Arbitrary<ProjectChangeEvent> = fc.record({
  eventId: fc.nat({ max: 30 }).map((i) => `event-${i}`),
  tenantId: fc.constant('tenant-1'),
  projectId: projectIdArb,
  section: fc.constantFrom(...EVENT_SECTIONS),
  entityId: fc.option(taskIdArb, { nil: null }),
  actorUserId: fc.option(fc.constantFrom('user-1', 'user-2', 'user-3'), { nil: null }),
  occurredAt: fc.constant('2025-01-01T00:00:00Z'),
});

/** Lote de 0 a 30 avisos, con eventId posiblemente repetidos. */
export const projectChangeEventsArb: fc.Arbitrary<ProjectChangeEvent[]> = fc.array(projectChangeEventArb, {
  maxLength: 30,
});

/** Lote de avisos con eventId únicos. */
export const uniqueProjectChangeEventsArb: fc.Arbitrary<ProjectChangeEvent[]> = fc.uniqueArray(
  projectChangeEventArb,
  { maxLength: 30, selector: (event) => event.eventId },
);

/** Conjuntos de ids para visibleProjectIds, seenEventIds y ownTaskIds. */
export const projectIdSetArb: fc.Arbitrary<Set<string>> = fc.uniqueArray(projectIdArb).map((ids) => new Set(ids));
export const taskIdSetArb: fc.Arbitrary<Set<string>> = fc.uniqueArray(taskIdArb).map((ids) => new Set(ids));
export const eventIdSetArb: fc.Arbitrary<Set<string>> = fc
  .uniqueArray(fc.nat({ max: 30 }).map((i) => `event-${i}`))
  .map((ids) => new Set(ids));
