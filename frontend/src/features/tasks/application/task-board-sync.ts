import { HttpErrorResponse } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal, Signal, WritableSignal } from '@angular/core';
import { ProjectChangeEvent } from '@contracts/project';
import { RealtimeService } from '@shared/api/realtime.service';
import { firstValueFrom } from 'rxjs';
import { Task, TaskBoard, TaskStatusInfo } from '../task.model';
import { TaskService, taskErrorMessage } from '../task.service';
import { applyRemote, applyStatus, planRefresh, removeTask, replaceTask } from './board-state';

/** Tiempo durante el que un cambio confirmado desde esta sesión se considera propio. */
export const OWN_TASK_TTL_MS = 5000;
/** Cantidad máxima de `eventId` recordados. */
export const MAX_SEEN_EVENT_IDS = 200;

/** Dependencias que aporta el componente; así la clase no conoce al componente. */
export interface TaskBoardSyncConfig {
  /** Estado del tablero; `TaskBoardSync` lo lee y lo reemplaza. */
  board: WritableSignal<TaskBoard | null>;
  /** Id de la tarea que se está arrastrando, o `null`. */
  draggedTaskId: Signal<string | null>;
  /** Recarga silenciosa del tablero completo (sin `loading`). */
  reloadBoard: () => void;
  /** Proyectos visibles; vacío = todos los del tablero. */
  visibleProjectIds?: () => ReadonlySet<string>;
  /** Id de la persona de la sesión; permite distinguir avisos propios de avisos de otras personas. */
  currentUserId?: () => string | null;
  /** Se invoca cuando el backend indica que el estado destino no existe (catálogo desactualizado). */
  onStatusCatalogStale?: () => void;
}

/**
 * Orquesta el estado del tablero Kanban y su I/O: movimiento optimista,
 * confirmación, reversión y avisos remotos. Se provee en el componente.
 */
@Injectable()
export class TaskBoardSync {
  private readonly tasks = inject(TaskService);
  private readonly realtime = inject(RealtimeService);

  private config: TaskBoardSyncConfig | null = null;
  /** Tarea previa de cada movimiento en curso. */
  private readonly pending = new Map<string, Task>();
  /** Resolución de cada movimiento en curso, para que los avisos esperen. */
  private readonly pendingDone = new Map<string, Promise<void>>();
  /** Tareas confirmadas desde esta sesión y su expiración. */
  private readonly ownTaskIds = new Map<string, number>();
  private readonly seenEventIds = new Set<string>();
  private deferredBatches: ProjectChangeEvent[][] = [];
  private destroyed = false;

  private readonly pendingIdsState = signal<ReadonlySet<string>>(new Set());
  private readonly errorState = signal<string | null>(null);

  /** Ids con movimiento pendiente, para pintar el indicador en la tarjeta. */
  readonly pendingTaskIds: Signal<ReadonlySet<string>> = this.pendingIdsState.asReadonly();
  /** Último mensaje de error de un movimiento rechazado. */
  readonly error: Signal<string | null> = this.errorState.asReadonly();
  /** `true` mientras el canal en tiempo real está caído. */
  readonly stale = computed(() => !this.realtime.connected());

  constructor() {
    effect(() => {
      const dragged = this.config?.draggedTaskId();
      if (dragged === null || dragged === undefined) {
        this.flushDeferred();
      }
    });
  }

  /** Conecta la clase con el estado del componente. Se llama una vez. */
  configure(config: TaskBoardSyncConfig): void {
    this.config = config;
  }

  isPending(taskId: string): boolean {
    return this.pending.has(taskId);
  }

  clearError(): void {
    this.errorState.set(null);
  }

  /** Cancela el trabajo pendiente al destruir el componente. */
  destroy(): void {
    this.destroyed = true;
    this.deferredBatches = [];
  }

  /** Mueve la tarjeta de inmediato y envía solo `statusId`. Ignora tareas con movimiento pendiente. */
  move(taskId: string, status: TaskStatusInfo): void {
    const config = this.config;
    const board = config?.board();
    const previous = board?.tasks.find((task) => task.id === taskId);
    if (!config || !board || !previous || this.pending.has(taskId)) return;
    if (previous.status.id === status.id) return;

    this.errorState.set(null);
    this.pending.set(taskId, previous);
    this.publishPending();
    config.board.set(applyStatus(board, taskId, status));

    const done = firstValueFrom(this.tasks.changeStatus(taskId, { statusId: status.id }))
      .then((confirmed) => this.confirm(taskId, confirmed))
      .catch((err: unknown) => this.reject(taskId, previous, err))
      .finally(() => {
        this.pending.delete(taskId);
        this.pendingDone.delete(taskId);
        this.publishPending();
      });
    this.pendingDone.set(taskId, done);
  }

  /** Procesa un lote de avisos remotos; `reconnected` fuerza la recarga completa. */
  handleBatch(events: ProjectChangeEvent[], reconnected = false): void {
    if (this.destroyed) return;
    if (reconnected) {
      this.config?.reloadBoard();
    }
    if (events.length === 0) return;
    if (this.config?.draggedTaskId()) {
      this.deferredBatches.push(events);
      return;
    }
    void this.processBatch(events);
  }

  private confirm(taskId: string, confirmed: Task): void {
    const config = this.config;
    if (!config) return;
    const board = config.board();
    if (board) config.board.set(replaceTask(board, confirmed));
    this.ownTaskIds.set(taskId, Date.now() + OWN_TASK_TTL_MS);
  }

  private async reject(taskId: string, previous: Task, err: unknown): Promise<void> {
    const config = this.config;
    if (!config) return;
    const message = err instanceof HttpErrorResponse ? taskErrorMessage(err) : 'No se pudo mover la tarea.';
    this.errorState.set(message);
    if (err instanceof HttpErrorResponse && err.status === 404 && (await this.taskIsGone(taskId))) {
      this.updateBoard((board) => removeTask(board, taskId));
      return;
    }
    this.updateBoard((board) => replaceTask(board, previous));
    if (err instanceof HttpErrorResponse && err.status === 404) {
      config.onStatusCatalogStale?.();
    }
  }

  /** Un 404 del PATCH puede ser de la tarea o del estado; se distingue leyendo la tarea. */
  private async taskIsGone(taskId: string): Promise<boolean> {
    try {
      await firstValueFrom(this.tasks.get(taskId));
      return false;
    } catch (err) {
      return err instanceof HttpErrorResponse && err.status === 404;
    }
  }

  private flushDeferred(): void {
    if (this.deferredBatches.length === 0 || this.destroyed) return;
    const events = this.deferredBatches.flat();
    this.deferredBatches = [];
    void this.processBatch(events);
  }

  private async processBatch(events: ProjectChangeEvent[]): Promise<void> {
    const config = this.config;
    if (!config) return;
    const foreign = this.foreignTaskIds(events);
    const plan = planRefresh({
      events,
      visibleProjectIds: config.visibleProjectIds?.() ?? new Set<string>(),
      seenEventIds: this.seenEventIds,
      ownTaskIds: new Set([...this.activeOwnTaskIds()].filter((id) => !foreign.has(id)))
    });
    this.rememberEvents(plan.processedEventIds);

    if (plan.reloadBoard) {
      config.reloadBoard();
      return;
    }
    const results = await Promise.all(plan.taskIds.map((id) => this.refreshTask(id, foreign.has(id))));
    if (this.destroyed) return;
    if (results.includes(false)) {
      config.reloadBoard();
    }
  }

  /** Devuelve `false` si la lectura falló y hace falta una recarga completa. */
  private async refreshTask(taskId: string, foreignActor: boolean): Promise<boolean> {
    const waiting = this.pendingDone.get(taskId);
    if (waiting) {
      await waiting;
      if (this.destroyed) return true;
      if (!foreignActor && this.activeOwnTaskIds().has(taskId)) return true;
    }
    try {
      const task = await firstValueFrom(this.tasks.get(taskId));
      if (this.destroyed) return true;
      this.updateBoard((board) => applyRemote(board, task, new Set(this.pending.keys())));
      return true;
    } catch {
      return false;
    }
  }

  private updateBoard(change: (board: TaskBoard) => TaskBoard): void {
    const config = this.config;
    const board = config?.board();
    if (config && board) config.board.set(change(board));
  }

  /** Tareas con algún aviso TASK cuyo actor es otra persona (solo si se conoce la persona de la sesión). */
  private foreignTaskIds(events: ProjectChangeEvent[]): Set<string> {
    const me = this.config?.currentUserId?.() ?? null;
    const ids = new Set<string>();
    if (me === null) return ids;
    for (const event of events) {
      if (event.section === 'TASK' && event.entityId && event.actorUserId !== me) ids.add(event.entityId);
    }
    return ids;
  }

  private activeOwnTaskIds(): ReadonlySet<string> {
    const now = Date.now();
    for (const [id, expiresAt] of this.ownTaskIds) {
      if (expiresAt <= now) this.ownTaskIds.delete(id);
    }
    return new Set(this.ownTaskIds.keys());
  }

  private rememberEvents(eventIds: string[]): void {
    for (const id of eventIds) this.seenEventIds.add(id);
    while (this.seenEventIds.size > MAX_SEEN_EVENT_IDS) {
      const oldest = this.seenEventIds.values().next().value as string;
      this.seenEventIds.delete(oldest);
    }
  }

  private publishPending(): void {
    this.pendingIdsState.set(new Set(this.pending.keys()));
  }
}
