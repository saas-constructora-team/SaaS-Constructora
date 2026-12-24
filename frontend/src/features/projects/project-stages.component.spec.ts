import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { RealtimeService } from '@shared/api/realtime.service';
import { Project, ProjectChangeEvent, ProjectStage } from '@contracts/project';
import { ProjectService } from './project.service';
import { ProjectStagesComponent } from './project-stages.component';

describe('ProjectStagesComponent', () => {
  let fixture: ComponentFixture<ProjectStagesComponent>;
  let projectService: jasmine.SpyObj<ProjectService>;
  let realtime: jasmine.SpyObj<RealtimeService>;

  const changeEvent = (projectId: string, section: ProjectChangeEvent['section']): ProjectChangeEvent => ({
    eventId: 'event-1',
    tenantId: 'tenant',
    projectId,
    section,
    entityId: 'stage-1',
    actorUserId: null,
    occurredAt: '2026-11-27T10:00:00'
  });

  beforeEach(async () => {
    projectService = jasmine.createSpyObj<ProjectService>('ProjectService', [
      'list',
      'listStages',
      'reorderStages',
      'updateStageColors'
    ]);
    projectService.list.and.returnValue(of([{ id: 'project-1' } as Project]));
    projectService.listStages.and.returnValue(of([]));
    realtime = jasmine.createSpyObj<RealtimeService>('RealtimeService', ['changes']);
    realtime.changes.and.returnValue(() => {});

    await TestBed.configureTestingModule({
      imports: [ProjectStagesComponent],
      providers: [
        { provide: ProjectService, useValue: projectService },
        { provide: RealtimeService, useValue: realtime }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectStagesComponent);
    fixture.componentRef.setInput('projectId', 'project-1');
    fixture.detectChanges();
  });

  it('guarda el color de la etapa con la transacción atómica del tablero', () => {
    projectService.updateStageColors.and.returnValue(of(undefined));
    projectService.listStages.and.returnValue(
      of([
        {
          id: 'stage-1',
          projectId: 'project-1',
          name: 'Diseño',
          order: 1,
          color: 'SAGE',
          createdAt: ''
        }
      ])
    );
    const stage: ProjectStage = {
      id: 'stage-1',
      projectId: 'project-1',
      name: 'Diseño',
      order: 1,
      color: 'SAGE',
      createdAt: ''
    };
    fixture.componentInstance.stages.set([stage]);

    fixture.componentInstance.setStageColor(stage, 'TOSCA');

    expect(projectService.updateStageColors).toHaveBeenCalledWith({
      stages: [{ projectId: 'project-1', stageId: 'stage-1', color: 'TOSCA' }]
    });
  });

  it('mueve una etapa arrastrando y persiste el orden completo', () => {
    const first: ProjectStage = {
      id: 'stage-1',
      projectId: 'project-1',
      name: 'Diseño',
      order: 1,
      color: 'SAGE',
      createdAt: ''
    };
    const second: ProjectStage = {
      id: 'stage-2',
      projectId: 'project-1',
      name: 'Construcción',
      order: 2,
      color: 'TOSCA',
      createdAt: ''
    };
    projectService.reorderStages.and.returnValue(of(undefined));
    projectService.listStages.and.returnValue(of([second, first]));
    fixture.componentInstance.stages.set([first, second]);

    fixture.componentInstance.onStageDrop({
      previousIndex: 1,
      currentIndex: 0
    } as CdkDragDrop<ProjectStage[]>);
    fixture.detectChanges();

    expect(projectService.reorderStages).toHaveBeenCalledWith('project-1', ['stage-2', 'stage-1']);
    const orders = Array.from(
      fixture.nativeElement.querySelectorAll('.stage-order') as NodeListOf<HTMLElement>,
      element => element.textContent?.trim()
    );
    expect(orders).toEqual(['1', '2']);
  });

  it('deshace el reordenamiento si el backend rechaza el cambio', () => {
    const first: ProjectStage = {
      id: 'stage-1',
      projectId: 'project-1',
      name: 'Diseño',
      order: 1,
      color: 'SAGE',
      createdAt: ''
    };
    const second: ProjectStage = {
      id: 'stage-2',
      projectId: 'project-1',
      name: 'Construcción',
      order: 2,
      color: 'TOSCA',
      createdAt: ''
    };
    projectService.reorderStages.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { message: 'Otra persona realizó un cambio antes' }
          })
      )
    );
    fixture.componentInstance.stages.set([first, second]);

    fixture.componentInstance.onStageDrop({
      previousIndex: 1,
      currentIndex: 0
    } as CdkDragDrop<ProjectStage[]>);

    expect(fixture.componentInstance.stages().map(stage => stage.id)).toEqual(['stage-1', 'stage-2']);
    expect(fixture.componentInstance.error()).toBe('Otra persona realizó un cambio antes');
  });

  it('recarga las etapas ante STAGE/PROJECT del proyecto y agrupa los avisos', fakeAsync(() => {
    projectService.listStages.calls.reset();
    const handler = realtime.changes.calls.mostRecent().args[0] as (event: ProjectChangeEvent) => void;

    handler(changeEvent('project-1', 'STAGE'));
    handler(changeEvent('project-1', 'PROJECT'));
    tick(150);

    expect(projectService.listStages).toHaveBeenCalledTimes(1);
  }));

  it('ignora eventos de otro proyecto', fakeAsync(() => {
    projectService.listStages.calls.reset();
    const handler = realtime.changes.calls.mostRecent().args[0] as (event: ProjectChangeEvent) => void;

    handler(changeEvent('project-2', 'STAGE'));
    tick(150);

    expect(projectService.listStages).not.toHaveBeenCalled();
  }));

  it('recarga al reconectar el canal SSE', fakeAsync(() => {
    projectService.listStages.calls.reset();
    const onConnected = realtime.changes.calls.mostRecent().args[2] as () => void;

    onConnected();

    expect(projectService.listStages).not.toHaveBeenCalled();
    tick(150);
    expect(projectService.listStages).toHaveBeenCalled();
  }));

  it('cierra la suscripción al destruirse', () => {
    const stop = jasmine.createSpy('stop');
    realtime.changes.and.returnValue(stop);
    fixture.componentRef.setInput('projectId', 'project-2');
    fixture.detectChanges();

    fixture.componentInstance.ngOnDestroy();

    expect(stop).toHaveBeenCalled();
  });
});
