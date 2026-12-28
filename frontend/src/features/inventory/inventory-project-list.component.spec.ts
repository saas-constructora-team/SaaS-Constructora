import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { AuthService } from '@features/identity';
import { LoginResponse } from '@features/identity';
import { Project } from '@contracts/project';
import { ProjectService } from '@features/projects';
import { InventoryProjectListComponent } from './inventory-project-list.component';
import { ProjectInventoryComponent } from './project-inventory.component';
import { InventoryService } from './inventory.service';
import { SageAlertService } from '@shared/components/sage-alert.service';

const project: Project = {
  id: 'b13fa5fa-5d7a-4df7-84ca-a3c40248eb0c',
  tenantId: 'tenant',
  name: 'Torre Árbol',
  clientName: 'Cliente Uno',
  location: 'Cali',
  contactEmail: null,
  contactPhone: null,
  projectType: null,
  propertyUse: null,
  estimatedArea: null,
  occupantCount: null,
  requiredSpaces: null,
  styleReferences: null,
  estimatedBudgetThousands: 999999,
  estimatedStartDate: null,
  estimatedDeliveryDate: null,
  lotOwnership: null,
  hasDeeds: false,
  hasTopographicSurvey: false,
  hasPreviousPlans: false,
  hasSitePhotos: false,
  status: 'ACTIVE',
  createdAt: '',
  currentStageId: null
};

describe('InventoryProjectListComponent', () => {
  let projects: jasmine.SpyObj<ProjectService>;
  let inventory: jasmine.SpyObj<InventoryService>;
  let alerts: jasmine.SpyObj<SageAlertService>;
  let session: ReturnType<typeof signal<LoginResponse | null>>;
  const login: LoginResponse = {
    accessToken: 'test-token',
    tokenType: 'Bearer',
    expiresInSeconds: 3600,
    user: { id: 'user', tenantId: 'tenant', fullName: 'Usuario', email: 'user@example.com', role: 'MEMBER' }
  };

  beforeEach(() => {
    session = signal<LoginResponse | null>(login);
    projects = jasmine.createSpyObj('ProjectService', ['list']);
    projects.list.and.returnValue(of([project]));
    inventory = jasmine.createSpyObj('InventoryService', ['load']);
    inventory.load.and.returnValue(
      of({ availability: 'available', materials: [], movements: [], expenses: [], incomes: [], summary: null })
    );
    alerts = jasmine.createSpyObj<SageAlertService>('SageAlertService', ['confirm', 'toast', 'toastOnMessage']);
    alerts.confirm.and.resolveTo(false);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'app/inventario', component: InventoryProjectListComponent },
          { path: 'app/proyecto/:projectRef/inventario', component: ProjectInventoryComponent }
        ]),
        { provide: AuthService, useValue: { session } },
        { provide: ProjectService, useValue: projects },
        { provide: InventoryService, useValue: inventory },
        { provide: SageAlertService, useValue: alerts }
      ]
    });
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).expectNone(() => true);
    TestBed.inject(HttpTestingController).verify();
  });

  async function render() {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/app/inventario', InventoryProjectListComponent);
    await harness.fixture.whenStable();
    harness.detectChanges();
    return { harness, component };
  }

  it('shows only server-returned projects of the current tenant and no invented financial or stock figures', async () => {
    projects.list.and.returnValue(
      of([project, { ...project, id: 'foreign', name: 'Other company', tenantId: 'other' }])
    );
    const { harness, component } = await render();
    expect(component.projects()).toEqual([project]);
    expect(projects.list).toHaveBeenCalledTimes(1);
    const text = harness.routeNativeElement!.textContent!;
    expect(text).toContain('Torre Árbol');
    expect(text).toContain('Cliente Uno');
    expect(text).toContain('Cali');
    expect(text).not.toContain('Other company');
    expect(text).not.toContain('999999');
  });

  it('searches names without case or accent sensitivity and distinguishes no matches', async () => {
    projects.list.and.returnValue(of([project, { ...project, id: 'second', name: 'Casa Norte' }]));
    const { harness, component } = await render();
    const input = harness.routeNativeElement!.querySelector('input') as HTMLInputElement;
    input.value = ' ARBOL ';
    input.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(component.filteredProjects()).toEqual([project]);
    input.value = 'missing';
    input.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('No hay proyectos que coincidan');
    input.value = '';
    input.dispatchEvent(new Event('input'));
    expect(component.filteredProjects().length).toBe(2);
  });

  it('opens the existing project inventory with its UUID and can return to the general list', async () => {
    const { harness } = await render();
    const link = harness.routeNativeElement!.querySelector('.inventory-project-card a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(`/app/proyecto/${project.id}/inventario`);
    link.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe(`/app/proyecto/${project.id}/inventario`);
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe('Inventario · Torre Árbol');
  });

  it('renders loading and genuine empty states', async () => {
    const pending = new Subject<Project[]>();
    projects.list.and.returnValue(pending);
    const { harness, component } = await render();
    expect(component.loading()).toBeTrue();
    expect(harness.routeNativeElement!.textContent).toContain('Cargando proyectos');
    pending.next([]);
    harness.detectChanges();
    expect(component.loading()).toBeFalse();
    expect(harness.routeNativeElement!.textContent).toContain('No tienes proyectos disponibles');
  });

  it('shows safe failures and reloads the existing project service on retry', async () => {
    let resolveConfirmation!: (retry: boolean) => void;
    alerts.confirm.and.returnValue(new Promise(resolve => (resolveConfirmation = resolve)));
    projects.list.and.returnValue(throwError(() => ({ status: 503, error: { message: 'PRIVATE' } })));
    const { harness, component } = await render();
    expect(component.error()).toBeTruthy();
    expect(alerts.confirm).toHaveBeenCalledWith(
      jasmine.objectContaining({ title: 'No pudimos consultar los proyectos', confirmText: 'Reintentar' })
    );
    const confirmation = alerts.confirm.calls.mostRecent().args[0];
    expect(confirmation.text ?? '').toBe(component.error() ?? '');
    expect(confirmation.text ?? '').not.toContain('PRIVATE');
    projects.list.and.returnValue(of([project]));
    resolveConfirmation(true);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(projects.list).toHaveBeenCalledTimes(2);
    expect(component.projects()).toEqual([project]);
    expect(component.error()).toBeNull();
  });

  it('does not request projects without a session', async () => {
    session.set(null);
    const { component } = await render();
    expect(projects.list).not.toHaveBeenCalled();
    expect(component.projects()).toEqual([]);
  });

  it('discards late results and immediately hides old projects when changing tenant', async () => {
    const { harness, component } = await render();
    const pending = new Subject<Project[]>();
    projects.list.and.returnValue(pending);
    session.set({ ...login, user: { ...login.user, tenantId: 'other' } });
    expect(component.projects()).toEqual([]);
    await harness.fixture.whenStable();
    pending.next([project]);
    harness.detectChanges();
    expect(component.projects()).toEqual([]);
    session.set(null);
    pending.next([project]);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(component.projects()).toEqual([]);
  });
});
