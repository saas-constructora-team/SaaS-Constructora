import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { LoginResponse } from '../auth/auth.model';
import { Project } from '../projects/project.model';
import { ProjectService } from '../projects/project.service';
import { InventorySnapshot } from './inventory.model';
import { InventoryService } from './inventory.service';
import { ProjectInventoryComponent } from './project-inventory.component';

const project: Project = {
  id: 'b13fa5fa-5d7a-4df7-84ca-a3c40248eb0c', tenantId: 'tenant', name: 'Obra Úno',
  clientName: null, location: null, contactEmail: null, contactPhone: null, projectType: null,
  propertyUse: null, estimatedArea: null, occupantCount: null, requiredSpaces: null,
  styleReferences: null, estimatedBudgetThousands: 999999, estimatedStartDate: null,
  estimatedDeliveryDate: null, lotOwnership: null, hasDeeds: false, hasTopographicSurvey: false,
  hasPreviousPlans: false, hasSitePhotos: false, status: 'ACTIVE', createdAt: '', currentStageId: null
};
const emptyInventory: InventorySnapshot = { availability: 'available', materials: [], movements: [], summary: null };

describe('ProjectInventoryComponent', () => {
  let projects: jasmine.SpyObj<ProjectService>;
  let inventory: jasmine.SpyObj<InventoryService>;
  const initialSession: LoginResponse = { accessToken: 'test-session', tokenType: 'Bearer', expiresInSeconds: 3600,
    user: { id: 'user', tenantId: 'tenant', fullName: 'Usuario', email: 'user@example.com', role: 'MEMBER' } };
  let session: ReturnType<typeof signal<LoginResponse | null>>;

  beforeEach(() => {
    session = signal<LoginResponse | null>(initialSession);
    projects = jasmine.createSpyObj('ProjectService', ['list']); projects.list.and.returnValue(of([project]));
    inventory = jasmine.createSpyObj('InventoryService', ['load']); inventory.load.and.returnValue(of({ availability: 'unavailable' }));
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(),
      provideRouter([{ path: 'app/proyecto/:projectRef/inventario', component: ProjectInventoryComponent }]),
      { provide: ProjectService, useValue: projects }, { provide: InventoryService, useValue: inventory },
      { provide: AuthService, useValue: { session } }
    ] });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function render(reference = 'obrauno') {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl(`/app/proyecto/${reference}/inventario`, ProjectInventoryComponent);
    await harness.fixture.whenStable(); harness.detectChanges();
    return { harness, component };
  }

  it('resolves the name reference but only passes the actual UUID to the inventory boundary', async () => {
    const { harness, component } = await render();
    expect(component.project()?.id).toBe(project.id);
    expect(inventory.load).toHaveBeenCalledOnceWith(project.id);
    expect(harness.routeNativeElement!.textContent).toContain('Obra Úno');
    expect(harness.routeNativeElement!.querySelector('a')!.getAttribute('href')).toBe(`/app/proyecto/${project.id}`);
  });

  it('does not present unavailability as an empty loaded inventory or an estimated budget as available money', async () => {
    const { harness, component } = await render(project.id);
    const text = harness.routeNativeElement!.textContent!;
    expect(text).toContain('servicio de inventario aún no está disponible');
    expect(text).toContain('Listado no disponible'); expect(text).not.toContain('999999');
    expect(text).not.toContain('No hay materiales registrados');
    expect(component.summary()).toBeNull(); expect(component.materials()).toEqual([]);
  });

  it('offers editable preparation without saving purchases or changing data', async () => {
    const { harness, component } = await render();
    const add = Array.from(harness.routeNativeElement!.querySelectorAll('button')).find(button => button.textContent === 'Agregar material')!;
    add.click(); harness.detectChanges();
    expect(component.operation()).toBe('material');
    expect(harness.routeNativeElement!.querySelector('form')).not.toBeNull();
    const save = Array.from(harness.routeNativeElement!.querySelectorAll('button')).find(button => button.textContent === 'Guardar no disponible')!;
    expect(save.disabled).toBeTrue(); save.click();
    expect(component.materials()).toEqual([]); expect(component.movements()).toEqual([]);
    expect(inventory.load).toHaveBeenCalledTimes(1);
  });

  it('renders a genuine empty snapshot distinctly', async () => {
    inventory.load.and.returnValue(of(emptyInventory));
    const { harness } = await render();
    expect(harness.routeNativeElement!.textContent).toContain('No hay materiales registrados');
    expect(harness.routeNativeElement!.textContent).toContain('No hay movimientos registrados');
  });

  it('filters materials by description and category with test-only data', async () => {
    inventory.load.and.returnValue(of({ ...emptyInventory, availability: 'available', materials: [
      { id: 'a', projectId: project.id, name: 'Cemento', description: 'Estructura', category: 'Obra', unit: 'kg', quantityAvailable: 10 },
      { id: 'b', projectId: project.id, name: 'Pintura', description: 'Exterior', category: 'Acabados', unit: 'l', quantityAvailable: 5 }
    ] }));
    const { component, harness } = await render();
    component.search.setValue('exterior'); harness.detectChanges();
    expect(component.filteredMaterials().map(item => item.name)).toEqual(['Pintura']);
    component.category.setValue('Obra'); expect(component.filteredMaterials()).toEqual([]);
    component.search.setValue(''); expect(component.filteredMaterials().map(item => item.name)).toEqual(['Cemento']);
  });

  it('shows loading while the project is being resolved', async () => {
    const pending = new Subject<Project[]>(); projects.list.and.returnValue(pending);
    const { harness, component } = await render();
    expect(component.loading()).toBeTrue();
    expect(harness.routeNativeElement!.textContent).toContain('Cargando inventario');
    expect(inventory.load).not.toHaveBeenCalled();
    pending.next([project]); harness.detectChanges(); expect(component.loading()).toBeFalse();
  });

  it('shows a safe error when loading fails', async () => {
    inventory.load.and.returnValue(throwError(() => ({ status: 503, error: { message: 'PRIVATE' } })));
    const { harness, component } = await render();
    expect(component.loading()).toBeFalse(); expect(component.error()).toBeTruthy();
    expect(harness.routeNativeElement!.textContent).not.toContain('PRIVATE');
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
  });

  it('does not access another tenant or an ambiguous name', async () => {
    projects.list.and.returnValue(of([{ ...project, tenantId: 'other' }]));
    const { component } = await render();
    expect(component.project()).toBeNull(); expect(inventory.load).not.toHaveBeenCalled();
  });

  it('rejects ambiguous names rather than selecting the wrong project', async () => {
    projects.list.and.returnValue(of([project, { ...project, id: 'another-project' }]));
    const { component } = await render();
    expect(component.error()).toBeTruthy(); expect(inventory.load).not.toHaveBeenCalled();
  });

  it('discards late inventory responses when the active session changes', async () => {
    const pending = new Subject<InventorySnapshot>(); inventory.load.and.returnValue(pending);
    const { harness, component } = await render();
    session.set({ ...initialSession, user: { ...initialSession.user, tenantId: 'other' } });
    pending.next(emptyInventory);
    await harness.fixture.whenStable(); harness.detectChanges();
    expect(component.project()).toBeNull(); expect(component.snapshot()).toBeNull();
  });
  for (const [label, mode, title] of [
    ['Agregar material', 'material', 'Registrar material comprado'],
    ['Preparar compra adicional', 'purchase', 'Compra adicional'],
    ['Preparar consumo', 'consumption', 'Consumo de material']
  ] as const) {
    it(`opens ${mode} immediately in a modal and Cancel restores focus to its trigger`, async () => {
      const { harness, component } = await render();
      const trigger = Array.from(harness.routeNativeElement!.querySelectorAll('button')).find(button => button.textContent?.trim() === label)!;
      trigger.focus(); trigger.click(); harness.detectChanges();
      const dialog = harness.routeNativeElement!.querySelector('dialog') as HTMLDialogElement;
      expect(dialog.open).toBeTrue(); expect(dialog.matches(':modal')).toBeTrue();
      expect(dialog.textContent).toContain(title); expect(component.operation()).toBe(mode);
      expect(dialog.contains(document.activeElement)).toBeTrue();
      Array.from(dialog.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Cancelar')!.click();
      harness.detectChanges();
      expect(component.operation()).toBeNull(); expect(harness.routeNativeElement!.querySelector('dialog')).toBeNull();
      expect(document.activeElement).toBe(trigger);
      TestBed.inject(HttpTestingController).expectNone(() => true);
    });
  }

  it('closes on Escape, returns focus, and can open another operation', async () => {
    const { harness, component } = await render();
    const trigger = Array.from(harness.routeNativeElement!.querySelectorAll('button')).find(button => button.textContent === 'Agregar material')!;
    trigger.click(); harness.detectChanges();
    harness.routeNativeElement!.querySelector('dialog')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    harness.detectChanges(); expect(component.operation()).toBeNull(); expect(document.activeElement).toBe(trigger);
    trigger.click(); harness.detectChanges();
    const close = Array.from(harness.routeNativeElement!.querySelectorAll('dialog button')).find(button => button.textContent === 'Cerrar formulario') as HTMLButtonElement;
    close.click(); harness.detectChanges(); expect(component.operation()).toBeNull();
    TestBed.inject(HttpTestingController).expectNone(() => true);
  });

});
