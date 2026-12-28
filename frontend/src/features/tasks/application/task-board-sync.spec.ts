import { HttpErrorResponse } from '@angular/common/http';
import { signal, WritableSignal } from '@angular/core';
import { fakeAsync, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { ProjectChangeEvent } from '@contracts/project';
import { RealtimeService } from '@shared/api/realtime.service';
import { of, Subject, throwError } from 'rxjs';
import { Task, TaskBoard, TaskStatusInfo } from '../task.model';
import { TaskService } from '../task.service';
import { TaskBoardSync } from './task-board-sync';

const status = (id: string, name: string, order: number): TaskStatusInfo => ({
  id,
  name,
  color: '#111111',
  order,
  isDefault: order === 0,
  isSystem: false
});
const TODO = status('s-todo', 'Por hacer', 0);
const DOING = status('s-doing', 'En curso', 1);

const task = (id: string, st: TaskStatusInfo = TODO): Task => ({
  id,
  projectId: 'p1',
  title: `Tarea ${id}`,
  description: null,
  status: st,
  area: null,
  assignee: null,
  validator: null,
  fechaFinPrevista: null,
  areaDetails: null,
  createdBy: 'me',
  createdAt: '2026-01-01T00:00:00',
  stageId: null
});

const event = (
  entityId: string,
  actorUserId = 'other',
  eventId = `e-${entityId}-${actorUserId}`
): ProjectChangeEvent => ({
  eventId,
  tenantId: 't1',
  projectId: 'p1',
  section: 'TASK',
  entityId,
  actorUserId,
  occurredAt: '2026-01-01T00:00:00'
});

const httpError = (statusCode: number, message?: string): HttpErrorResponse =>
  new HttpErrorResponse({ status: statusCode, error: message ? { message } : null });

describe('TaskBoardSync', () => {
  let sync: TaskBoardSync;
  let tasksApi: jasmine.SpyObj<TaskService>;
  let board: WritableSignal<TaskBoard | null>;
  let dragged: WritableSignal<string | null>;
  let reloadBoard: jasmine.Spy;
  let currentUserId: string | null;

  const taskOf = (id: string): Task => board()!.tasks.find(t => t.id === id)!;

  beforeEach(() => {
    tasksApi = jasmine.createSpyObj<TaskService>('TaskService', ['changeStatus', 'get']);
    TestBed.configureTestingModule({
      providers: [
        TaskBoardSync,
        { provide: TaskService, useValue: tasksApi },
        { provide: RealtimeService, useValue: { connected: signal(true) } }
      ]
    });
    sync = TestBed.inject(TaskBoardSync);
    board = signal<TaskBoard | null>({ stages: [], tasks: [task('a'), task('b')], truncated: false });
    dragged = signal<string | null>(null);
    reloadBoard = jasmine.createSpy('reloadBoard');
    currentUserId = null;
    sync.configure({ board, draggedTaskId: dragged, reloadBoard, currentUserId: () => currentUserId });
  });

  describe('movimiento optimista', () => {
    it('mueve la tarjeta antes de resolver la petición y envía solo statusId', fakeAsync(() => {
      const response = new Subject<Task>();
      tasksApi.changeStatus.and.returnValue(response);

      sync.move('a', DOING);

      expect(taskOf('a').status.id).toBe(DOING.id);
      expect(sync.isPending('a')).toBeTrue();
      expect(sync.pendingTaskIds().has('a')).toBeTrue();
      expect(tasksApi.changeStatus).toHaveBeenCalledOnceWith('a', { statusId: DOING.id });

      response.next({ ...task('a', DOING), title: 'Del servidor' });
      response.complete();
      flushMicrotasks();

      expect(taskOf('a').title).toBe('Del servidor');
      expect(sync.isPending('a')).toBeFalse();
      expect(sync.pendingTaskIds().size).toBe(0);
    }));

    it('ignora una segunda orden sobre la misma tarea pendiente y permite mover otras', fakeAsync(() => {
      tasksApi.changeStatus.and.returnValue(new Subject<Task>());

      sync.move('a', DOING);
      sync.move('a', TODO);
      sync.move('b', DOING);

      expect(tasksApi.changeStatus).toHaveBeenCalledTimes(2);
      expect(tasksApi.changeStatus.calls.argsFor(0)).toEqual(['a', { statusId: DOING.id }]);
      expect(tasksApi.changeStatus.calls.argsFor(1)).toEqual(['b', { statusId: DOING.id }]);
      expect(taskOf('a').status.id).toBe(DOING.id);
      expect(taskOf('b').status.id).toBe(DOING.id);
    }));
  });

  describe('errores del PATCH', () => {
    const cases: Array<[number, string | undefined, string]> = [
      [400, 'Estado inválido', 'Estado inválido'],
      [401, undefined, 'Tu sesión expiró. Vuelve a iniciar sesión.'],
      [403, undefined, 'No tienes permiso para consultar estas tareas.'],
      [409, 'Regla de negocio', 'Regla de negocio']
    ];
    for (const [code, apiMessage, expected] of cases) {
      it(`restaura la tarjeta y muestra el mensaje ante ${code}`, fakeAsync(() => {
        tasksApi.changeStatus.and.returnValue(throwError(() => httpError(code, apiMessage)));

        sync.move('a', DOING);
        flushMicrotasks();

        expect(taskOf('a').status.id).toBe(TODO.id);
        expect(sync.error()).toBe(expected);
        expect(sync.isPending('a')).toBeFalse();
      }));
    }

    it('retira la tarea ante 404 cuando la tarea ya no existe', fakeAsync(() => {
      tasksApi.changeStatus.and.returnValue(throwError(() => httpError(404, 'No existe')));
      tasksApi.get.and.returnValue(throwError(() => httpError(404)));

      sync.move('a', DOING);
      flushMicrotasks();

      expect(board()!.tasks.map(t => t.id)).toEqual(['b']);
      expect(sync.error()).toBe('No existe');
    }));

    it('restaura la tarjeta y pide el catálogo ante 404 del estado', fakeAsync(() => {
      const stale = jasmine.createSpy('onStatusCatalogStale');
      sync.configure({ board, draggedTaskId: dragged, reloadBoard, onStatusCatalogStale: stale });
      tasksApi.changeStatus.and.returnValue(throwError(() => httpError(404, 'Estado no encontrado')));
      tasksApi.get.and.returnValue(of(task('a')));

      sync.move('a', DOING);
      flushMicrotasks();

      expect(taskOf('a').status.id).toBe(TODO.id);
      expect(sync.error()).toBe('Estado no encontrado');
      expect(stale).toHaveBeenCalledTimes(1);
    }));

    it('restaura la tarjeta con un mensaje de error ante un error de red', fakeAsync(() => {
      tasksApi.changeStatus.and.returnValue(throwError(() => httpError(0)));

      sync.move('a', DOING);
      flushMicrotasks();

      expect(taskOf('a').status.id).toBe(TODO.id);
      expect(sync.error()).toBe('No se pudo conectar con el servidor. Verifica que esté en ejecución.');
    }));

    it('restaura la tarjeta con un mensaje genérico ante un fallo que no es HTTP (tiempo agotado)', fakeAsync(() => {
      tasksApi.changeStatus.and.returnValue(throwError(() => new Error('timeout')));

      sync.move('a', DOING);
      flushMicrotasks();

      expect(taskOf('a').status.id).toBe(TODO.id);
      expect(sync.error()).toBe('No se pudo mover la tarea.');
    }));
  });

  describe('avisos remotos', () => {
    it('un aviso sobre una tarea pendiente espera a la respuesta antes de leer', fakeAsync(() => {
      currentUserId = 'me';
      const response = new Subject<Task>();
      tasksApi.changeStatus.and.returnValue(response);
      tasksApi.get.and.returnValue(of({ ...task('a', TODO), title: 'Remota' }));

      sync.move('a', DOING);
      sync.handleBatch([event('a', 'other')]);
      flushMicrotasks();

      expect(tasksApi.get).not.toHaveBeenCalled();
      expect(taskOf('a').status.id).toBe(DOING.id);

      response.next(task('a', DOING));
      response.complete();
      flushMicrotasks();

      expect(tasksApi.get).toHaveBeenCalledOnceWith('a');
    }));

    it('un aviso de otra persona se lee aunque el movimiento propio ya esté confirmado', fakeAsync(() => {
      currentUserId = 'me';
      const response = new Subject<Task>();
      tasksApi.changeStatus.and.returnValue(response);
      tasksApi.get.and.returnValue(of({ ...task('a', DOING), title: 'Remota' }));

      sync.move('a', DOING);
      sync.handleBatch([event('a', 'other')]);
      response.next(task('a', DOING));
      response.complete();
      flushMicrotasks();

      expect(tasksApi.get).toHaveBeenCalledOnceWith('a');
      expect(taskOf('a').title).toBe('Remota');
    }));

    it('un aviso propio sobre una tarea pendiente no provoca lectura', fakeAsync(() => {
      currentUserId = 'me';
      const response = new Subject<Task>();
      tasksApi.changeStatus.and.returnValue(response);

      sync.move('a', DOING);
      sync.handleBatch([event('a', 'me')]);
      response.next(task('a', DOING));
      response.complete();
      flushMicrotasks();

      expect(tasksApi.get).not.toHaveBeenCalled();
    }));

    it('un aviso sobre un cambio propio ya confirmado no provoca lectura', fakeAsync(() => {
      tasksApi.changeStatus.and.returnValue(of(task('a', DOING)));

      sync.move('a', DOING);
      flushMicrotasks();
      sync.handleBatch([event('a', 'me')]);
      flushMicrotasks();

      expect(tasksApi.get).not.toHaveBeenCalled();
    }));

    it('un aviso sobre otra tarea lee la tarea y reemplaza la local', fakeAsync(() => {
      tasksApi.get.and.returnValue(of(task('b', DOING)));

      sync.handleBatch([event('b')]);
      flushMicrotasks();

      expect(tasksApi.get).toHaveBeenCalledOnceWith('b');
      expect(taskOf('b').status.id).toBe(DOING.id);
    }));

    it('si falla la lectura recarga el tablero de forma silenciosa', fakeAsync(() => {
      tasksApi.get.and.returnValue(throwError(() => httpError(500)));

      sync.handleBatch([event('b')]);
      flushMicrotasks();

      expect(reloadBoard).toHaveBeenCalledTimes(1);
    }));
  });

  describe('arrastre en curso', () => {
    it('aplaza los lotes durante el arrastre y los aplica al soltar', fakeAsync(() => {
      tasksApi.get.and.returnValue(of(task('b', DOING)));
      dragged.set('a');
      TestBed.tick();

      sync.handleBatch([event('b')]);
      flushMicrotasks();

      expect(tasksApi.get).not.toHaveBeenCalled();
      expect(taskOf('b').status.id).toBe(TODO.id);

      dragged.set(null);
      TestBed.tick();
      flushMicrotasks();
      tick();

      expect(tasksApi.get).toHaveBeenCalledOnceWith('b');
      expect(taskOf('b').status.id).toBe(DOING.id);
    }));
  });
});
