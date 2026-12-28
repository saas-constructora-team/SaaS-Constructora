/** Funciones puras e inmutables sobre el estado del tablero Kanban. No dependen de Angular. */
import { ProjectChangeEvent } from '@contracts/project';
import { Task, TaskBoard, TaskStatusInfo } from '../task.model';

/** Cambia solo el estado de la tarea indicada; el resto del tablero se conserva. */
export function applyStatus(board: TaskBoard, taskId: string, status: TaskStatusInfo): TaskBoard {
  return { ...board, tasks: board.tasks.map((task) => (task.id === taskId ? { ...task, status } : task)) };
}

/** Sustituye la tarea con el mismo id; si no existe, la agrega al final. */
export function replaceTask(board: TaskBoard, task: Task): TaskBoard {
  const exists = board.tasks.some((current) => current.id === task.id);
  const tasks = exists
    ? board.tasks.map((current) => (current.id === task.id ? task : current))
    : [...board.tasks, task];
  return { ...board, tasks };
}

/** Quita la tarea con ese id; las demás conservan su orden. */
export function removeTask(board: TaskBoard, taskId: string): TaskBoard {
  return { ...board, tasks: board.tasks.filter((task) => task.id !== taskId) };
}

/** Aplica una tarea recibida del servidor sin pisar las tareas con movimiento pendiente. */
export function applyRemote(board: TaskBoard, task: Task, pendingTaskIds: ReadonlySet<string>): TaskBoard {
  return pendingTaskIds.has(task.id) ? board : replaceTask(board, task);
}

export interface RefreshPlanInput {
  events: ProjectChangeEvent[];
  /** Vacío = todos los proyectos del tablero. */
  visibleProjectIds: ReadonlySet<string>;
  seenEventIds: ReadonlySet<string>;
  ownTaskIds: ReadonlySet<string>;
}

export interface RefreshPlan {
  taskIds: string[];
  reloadBoard: boolean;
  processedEventIds: string[];
}

/** Decide qué tareas pedir y si recargar el tablero a partir de un lote de avisos. */
export function planRefresh(input: RefreshPlanInput): RefreshPlan {
  const { events, visibleProjectIds, seenEventIds, ownTaskIds } = input;
  const taskIds = new Set<string>();
  const processed = new Set<string>();
  let reloadBoard = false;

  for (const event of events) {
    if (seenEventIds.has(event.eventId) || processed.has(event.eventId)) continue;
    processed.add(event.eventId);
    if (visibleProjectIds.size > 0 && !visibleProjectIds.has(event.projectId)) continue;
    if (event.section === 'STAGE') {
      reloadBoard = true;
    } else if (event.section === 'TASK' && event.entityId && !ownTaskIds.has(event.entityId)) {
      taskIds.add(event.entityId);
    }
  }

  return { taskIds: [...taskIds], reloadBoard, processedEventIds: [...processed] };
}
