import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '@features/identity';
import { RealtimeService } from '@shared/api/realtime.service';
import { ProjectDetailComponent } from './project-detail.component';
import { Project, ProjectAssignment, ProjectStage } from '@contracts/project';
import { ProjectService } from './project.service';

describe('ProjectDetailComponent', () => {
  let fixture: ComponentFixture<ProjectDetailComponent>;
  let projectService: jasmine.SpyObj<ProjectService>;

  const project: Project = {
    id: 'project-1',
    tenantId: 'tenant',
    name: 'Proyecto Univalle',
    clientName: 'Universidad del Valle',
    location: 'Cali',
    contactEmail: null,
    contactPhone: null,
    projectType: 'RESIDENTIAL',
    propertyUse: null,
    estimatedArea: 1200,
    occupantCount: null,
    requiredSpaces: null,
    styleReferences: null,
    estimatedBudgetThousands: null,
    estimatedStartDate: null,
    estimatedDeliveryDate: null,
    lotOwnership: null,
    hasDeeds: false,
    hasTopographicSurvey: false,
    hasPreviousPlans: false,
    hasSitePhotos: false,
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00Z',
    currentStageId: 'stage-2'
  };

  const stages: ProjectStage[] = [
    { id: 'stage-1', projectId: project.id, name: 'Diseño', order: 1, color: 'SAGE', createdAt: '' },
    { id: 'stage-2', projectId: project.id, name: 'Construcción', order: 2, color: 'TOSCA', createdAt: '' }
  ];

  const assignments: ProjectAssignment[] = [
    {
      id: 'assignment-1',
      projectId: project.id,
      userId: 'user-2',
      userFullName: 'Ana Gómez',
      userEmail: 'ana@example.com',
      userRole: 'MEMBER',
      projectRole: 'MEMBER',
      assignedAt: '2026-01-02T00:00:00Z'
    }
  ];

  beforeEach(async () => {
    projectService = jasmine.createSpyObj<ProjectService>('ProjectService', ['list', 'listStages', 'listAssignments']);
    projectService.list.and.returnValue(of([project]));
    projectService.listStages.and.returnValue(of(stages));
    projectService.listAssignments.and.returnValue(of(assignments));

    const realtime = jasmine.createSpyObj<RealtimeService>('RealtimeService', ['changes']);
    realtime.changes.and.returnValue(() => {});
    const auth = {
      session: signal({
        user: {
          id: 'admin',
          tenantId: 'tenant',
          email: 'admin@example.com',
          fullName: 'Admin',
          role: 'ADMIN'
        },
        accessToken: 'token',
        tokenType: 'Bearer',
        expiresInSeconds: 3600
      }),
      logout: jasmine.createSpy('logout')
    };
    const route = {
      snapshot: { paramMap: convertToParamMap({ projectRef: 'proyectounivalle' }) }
    };

    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent],
      providers: [
        { provide: ProjectService, useValue: projectService },
        { provide: RealtimeService, useValue: realtime },
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: route },
        { provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectDetailComponent);
  });

  it('muestra información, personal y etapas del proyecto indicado en la URL', () => {
    fixture.detectChanges();

    expect(fixture.componentInstance.project()).toEqual(project);
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Proyecto Univalle');
    expect(text).toContain('Universidad del Valle');
    expect(text).toContain('Ana Gómez');
    expect(text).toContain('Diseño');
    expect(fixture.nativeElement.querySelectorAll('.detail-stage-item').length).toBe(2);
  });

  it('no muestra el editor de usuarios a un rol que no es administrador', () => {
    (TestBed.inject(AuthService).session as unknown as ReturnType<typeof signal>).set({
      user: {
        id: 'member',
        tenantId: 'tenant',
        email: 'member@example.com',
        fullName: 'Miembro',
        role: 'MEMBER'
      },
      accessToken: 'token',
      tokenType: 'Bearer',
      expiresInSeconds: 3600
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.isAdmin()).toBeFalse();
    expect(fixture.nativeElement.textContent).not.toContain('Editar usuarios');
  });

  it('abre el inventario con el identificador real del proyecto', () => {
    fixture.detectChanges();
    const button = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find(
      item => item.textContent?.trim() === 'Inventario'
    );
    expect(button).toBeDefined();
    button!.click();
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/app/proyecto', project.id, 'inventario']);
  });
  it('opens assignment information from the name without requesting more user data', () => {
    // Native focus changes can also focus the browser window. That legitimate
    // refresh is tested separately; here opening/closing the ficha must be local.
    spyOn(fixture.componentInstance, 'onWindowFocus').and.stub();
    fixture.detectChanges();
    expect(projectService.listAssignments).toHaveBeenCalledOnceWith(project.id);
    const callsBeforeOpening = projectService.listAssignments.calls.count();
    const trigger = fixture.nativeElement.querySelector('.detail-person-button') as HTMLButtonElement;
    trigger.focus();
    trigger.click();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.open).toBeTrue();
    expect(dialog.textContent).toContain('Ana Gómez');
    expect(dialog.textContent).toContain('Rol en el proyecto');
    expect(dialog.textContent).toContain('MEMBER');
    expect(projectService.listAssignments).toHaveBeenCalledTimes(callsBeforeOpening);
    (dialog.querySelector('[aria-label="Cerrar"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedAssignment()).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(projectService.listAssignments).toHaveBeenCalledTimes(callsBeforeOpening);
  });

  it('refreshes project assignments when the window regains focus', () => {
    fixture.detectChanges();
    const callsBeforeFocus = projectService.listAssignments.calls.count();
    window.dispatchEvent(new Event('focus'));
    expect(projectService.listAssignments).toHaveBeenCalledTimes(callsBeforeFocus + 1);
    expect(projectService.listAssignments.calls.mostRecent().args).toEqual([project.id]);
  });
});
