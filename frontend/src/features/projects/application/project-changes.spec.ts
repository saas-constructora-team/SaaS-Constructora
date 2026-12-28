import { fakeAsync, tick } from '@angular/core/testing';
import { ProjectChangeEvent } from '@contracts/project';
import { RealtimeService } from '@shared/api/realtime.service';
import { watchProjectChanges } from './project-changes';

describe('watchProjectChanges', () => {
  let onEvent: (event: ProjectChangeEvent) => void;
  let onConnected: () => void;
  let stopChannel: jasmine.Spy;
  let realtime: RealtimeService;

  const event = (entityId: string, projectId = 'project-1'): ProjectChangeEvent => ({
    eventId: `event-${entityId}`,
    tenantId: 'tenant-1',
    projectId,
    section: 'TASK',
    entityId,
    actorUserId: null,
    occurredAt: '2026-11-27T10:00:00'
  });

  beforeEach(() => {
    stopChannel = jasmine.createSpy('stopChannel');
    realtime = {
      changes: (cb: (event: ProjectChangeEvent) => void, _projectId?: string, connected?: () => void) => {
        onEvent = cb;
        onConnected = connected ?? (() => undefined);
        return stopChannel;
      }
    } as unknown as RealtimeService;
  });

  it('agrupa varios avisos en un solo lote dentro de 150 ms', fakeAsync(() => {
    const onBatch = jasmine.createSpy('onBatch');
    const stop = watchProjectChanges(realtime, { projectId: 'project-1', onBatch });
    const a = event('a');
    const b = event('b');
    onEvent(a);
    tick(100);
    onEvent(b);
    onEvent(event('x', 'project-2'));
    tick(149);
    expect(onBatch).not.toHaveBeenCalled();
    tick(1);
    expect(onBatch).toHaveBeenCalledOnceWith([a, b], false);
    stop();
  }));

  it('avisa reconnected=true cuando el canal se reconecta en la ventana', fakeAsync(() => {
    const onBatch = jasmine.createSpy('onBatch');
    const stop = watchProjectChanges(realtime, { onBatch });
    onConnected();
    tick(150);
    expect(onBatch).toHaveBeenCalledOnceWith([], true);
    stop();
  }));

  it('cancela el temporizador pendiente y el canal al detenerse', fakeAsync(() => {
    const onBatch = jasmine.createSpy('onBatch');
    const stop = watchProjectChanges(realtime, { onBatch });
    onEvent(event('a'));
    stop();
    tick(500);
    expect(stopChannel).toHaveBeenCalledTimes(1);
    expect(onBatch).not.toHaveBeenCalled();
  }));
});
