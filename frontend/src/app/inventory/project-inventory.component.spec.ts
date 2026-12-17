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
  id: 'b13fa5fa-5d7a-4df7-84ca-a3c40248eb0c',
  tenantId: 'tenant',
  name: 'Obra Úno',
  clientName: null,
  location: null,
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
const emptyInventory: InventorySnapshot = {
  availability: 'available',
  materials: [],
  movements: [],
  expenses: [],
  incomes: [],
  summary: null
};

describe('ProjectInventoryComponent', () => {
  let projects: jasmine.SpyObj<ProjectService>;
  let inventory: jasmine.SpyObj<InventoryService>;
  const initialSession: LoginResponse = {
    accessToken: 'test-session',
    tokenType: 'Bearer',
    expiresInSeconds: 3600,
    user: { id: 'user', tenantId: 'tenant', fullName: 'Usuario', email: 'user@example.com', role: 'MEMBER' }
  };
  let session: ReturnType<typeof signal<LoginResponse | null>>;

  beforeEach(() => {
    session = signal<LoginResponse | null>(initialSession);
    projects = jasmine.createSpyObj('ProjectService', ['list']);
    projects.list.and.returnValue(of([project]));
    inventory = jasmine.createSpyObj('InventoryService', [
      'load',
      'createMaterial',
      'addPurchase',
      'addConsumption',
      'createExpense',
      'createIncome',
      'updateBudget'
    ]);
    inventory.load.and.returnValue(of({ availability: 'unavailable' }));
    inventory.createMaterial.and.returnValue(of({}));
    inventory.addPurchase.and.returnValue(of({}));
    inventory.addConsumption.and.returnValue(of({}));
    inventory.createExpense.and.returnValue(of({}));
    inventory.createIncome.and.returnValue(of({}));
    inventory.updateBudget.and.returnValue(of({ approvedBudget: 2500, currency: 'COP' }));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'app/proyecto/:projectRef/inventario', component: ProjectInventoryComponent }]),
        { provide: ProjectService, useValue: projects },
        { provide: InventoryService, useValue: inventory },
        { provide: AuthService, useValue: { session } }
      ]
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function render(reference = 'obrauno') {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl(`/app/proyecto/${reference}/inventario`, ProjectInventoryComponent);
    await harness.fixture.whenStable();
    harness.detectChanges();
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
    expect(text).toContain('Listado no disponible');
    expect(text).not.toContain('999999');
    expect(text).not.toContain('No hay materiales registrados');
    expect(component.summary()).toBeNull();
    expect(component.materials()).toEqual([]);
  });

  it('saves a new material through the API and reloads the inventory', async () => {
    inventory.load.and.returnValue(of(emptyInventory));
    const { harness, component } = await render();
    const add = Array.from(harness.routeNativeElement!.querySelectorAll('button')).find(
      button => button.textContent?.trim() === 'Agregar material'
    )!;
    add.click();
    harness.detectChanges();
    expect(component.operation()).toBe('material');
    expect(harness.routeNativeElement!.querySelector('form')).not.toBeNull();
    component.save({
      name: 'Cemento',
      description: 'Estructura',
      category: 'Obra',
      unit: 'kg',
      materialId: null,
      quantity: 2,
      unitPrice: 10,
      purchasedOn: '2026-01-01',
      reason: null,
      notes: null,
      amount: null
    });
    expect(inventory.createMaterial).toHaveBeenCalledWith(
      project.id,
      jasmine.objectContaining({
        name: 'Cemento',
        category: 'Obra',
        unit: 'kg',
        quantity: 2,
        unitPrice: 10,
        purchaseDate: '2026-01-01'
      })
    );
    expect(inventory.load).toHaveBeenCalledTimes(2);
    expect(component.operation()).toBeNull();
  });

  it('saves expenses and incomes through their API endpoints', async () => {
    const { component } = await render();
    component.openOperation('expense', new Event('click'));
    component.save({
      name: null,
      description: 'Mano de obra',
      category: 'Personal',
      unit: null,
      materialId: null,
      quantity: null,
      unitPrice: null,
      purchasedOn: '2026-01-02',
      reason: null,
      notes: 'Pago',
      amount: 150
    });
    expect(inventory.createExpense).toHaveBeenCalledWith(
      project.id,
      jasmine.objectContaining({
        description: 'Mano de obra',
        amount: 150,
        date: '2026-01-02',
        category: 'Personal',
        notes: 'Pago'
      })
    );
    component.openOperation('income', new Event('click'));
    component.save({
      name: null,
      description: 'Aporte',
      category: null,
      unit: null,
      materialId: null,
      quantity: null,
      unitPrice: null,
      purchasedOn: '2026-01-03',
      reason: null,
      notes: null,
      amount: 500
    });
    expect(inventory.createIncome).toHaveBeenCalledWith(
      project.id,
      jasmine.objectContaining({
        description: 'Aporte',
        amount: 500,
        date: '2026-01-03'
      })
    );
    expect(inventory.load).toHaveBeenCalledTimes(3);
  });

  it('updates the approved budget from the inventory section and reloads', async () => {
    inventory.load.and.returnValue(of(emptyInventory));
    const { harness, component } = await render();
    component.openBudget();
    harness.detectChanges();
    expect(component.budgetOpen()).toBeTrue();
    component.budgetForm.setValue({ approvedBudget: 2500, currency: 'cop' });
    component.saveBudget();
    harness.detectChanges();
    expect(inventory.updateBudget).toHaveBeenCalledWith(project.id, { approvedBudget: 2500, currency: 'COP' });
    expect(inventory.load).toHaveBeenCalledTimes(2);
    expect(component.budgetOpen()).toBeFalse();
  });

  it('shows incomes and expenses in the movement history', async () => {
    inventory.load.and.returnValue(
      of({
        ...emptyInventory,
        movements: [
          {
            id: 'i1',
            materialId: null,
            materialName: 'Aporte',
            type: 'income',
            quantity: null,
            unit: '',
            totalCost: 500,
            occurredOn: '2026-01-03'
          },
          {
            id: 'e1',
            materialId: null,
            materialName: 'Mano de obra',
            type: 'expense',
            quantity: null,
            unit: '',
            totalCost: 150,
            occurredOn: '2026-01-02'
          }
        ]
      })
    );
    const { harness } = await render();
    const text = harness.routeNativeElement!.textContent!;
    expect(text).toContain('Entrada de dinero');
    expect(text).toContain('Aporte');
    expect(text).toContain('+500');
    expect(text).toContain('Mano de obra');
    expect(text).toContain('−150');
  });

  it('renders a genuine empty snapshot distinctly', async () => {
    inventory.load.and.returnValue(of(emptyInventory));
    const { harness } = await render();
    expect(harness.routeNativeElement!.textContent).toContain('No hay materiales registrados');
    expect(harness.routeNativeElement!.textContent).toContain('No hay movimientos registrados');
  });

  it('filters materials by description and category with test-only data', async () => {
    inventory.load.and.returnValue(
      of({
        ...emptyInventory,
        availability: 'available',
        materials: [
          {
            id: 'a',
            projectId: project.id,
            name: 'Cemento',
            description: 'Estructura',
            category: 'Obra',
            unit: 'kg',
            quantityAvailable: 10
          },
          {
            id: 'b',
            projectId: project.id,
            name: 'Pintura',
            description: 'Exterior',
            category: 'Acabados',
            unit: 'l',
            quantityAvailable: 5
          }
        ]
      })
    );
    const { component, harness } = await render();
    component.search.setValue('exterior');
    harness.detectChanges();
    expect(component.filteredMaterials().map(item => item.name)).toEqual(['Pintura']);
    component.category.setValue('Obra');
    expect(component.filteredMaterials()).toEqual([]);
    component.search.setValue('');
    expect(component.filteredMaterials().map(item => item.name)).toEqual(['Cemento']);
  });

  it('shows loading while the project is being resolved', async () => {
    const pending = new Subject<Project[]>();
    projects.list.and.returnValue(pending);
    const { harness, component } = await render();
    expect(component.loading()).toBeTrue();
    expect(harness.routeNativeElement!.textContent).toContain('Cargando inventario');
    expect(inventory.load).not.toHaveBeenCalled();
    pending.next([project]);
    harness.detectChanges();
    expect(component.loading()).toBeFalse();
  });

  it('shows a safe error when loading fails', async () => {
    inventory.load.and.returnValue(throwError(() => ({ status: 503, error: { message: 'PRIVATE' } })));
    const { harness, component } = await render();
    expect(component.loading()).toBeFalse();
    expect(component.error()).toBeTruthy();
    expect(harness.routeNativeElement!.textContent).not.toContain('PRIVATE');
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
  });

  it('does not access another tenant or an ambiguous name', async () => {
    projects.list.and.returnValue(of([{ ...project, tenantId: 'other' }]));
    const { component } = await render();
    expect(component.project()).toBeNull();
    expect(inventory.load).not.toHaveBeenCalled();
  });

  it('rejects ambiguous names rather than selecting the wrong project', async () => {
    projects.list.and.returnValue(of([project, { ...project, id: 'another-project' }]));
    const { component } = await render();
    expect(component.error()).toBeTruthy();
    expect(inventory.load).not.toHaveBeenCalled();
  });

  it('discards late inventory responses when the active session changes', async () => {
    const pending = new Subject<InventorySnapshot>();
    inventory.load.and.returnValue(pending);
    const { harness, component } = await render();
    session.set({ ...initialSession, user: { ...initialSession.user, tenantId: 'other' } });
    pending.next(emptyInventory);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(component.project()).toBeNull();
    expect(component.snapshot()).toBeNull();
  });
  for (const [label, mode, title] of [
    ['Agregar material', 'material', 'Registrar material comprado'],
    ['Compra adicional', 'purchase', 'Compra adicional'],
    ['Registrar consumo', 'consumption', 'Consumo de material'],
    ['Registrar gasto', 'expense', 'Registrar gasto'],
    ['Registrar entrada de dinero', 'income', 'Registrar entrada de dinero']
  ] as const) {
    it(`opens ${mode} immediately in a modal and Cancel restores focus to its trigger`, async () => {
      inventory.load.and.returnValue(of(emptyInventory));
      const { harness, component } = await render();
      const trigger = Array.from(harness.routeNativeElement!.querySelectorAll('button')).find(
        button => button.textContent?.trim() === label
      )!;
      expect(trigger.disabled).toBeFalse();
      trigger.focus();
      trigger.click();
      harness.detectChanges();
      const dialog = harness.routeNativeElement!.querySelector('dialog') as HTMLDialogElement;
      expect(dialog.open).toBeTrue();
      expect(dialog.matches(':modal')).toBeTrue();
      expect(dialog.textContent).toContain(title);
      expect(component.operation()).toBe(mode);
      expect(dialog.contains(document.activeElement)).toBeTrue();
      Array.from(dialog.querySelectorAll('button'))
        .find(button => button.textContent?.trim() === 'Cancelar')!
        .click();
      harness.detectChanges();
      expect(component.operation()).toBeNull();
      expect(harness.routeNativeElement!.querySelector('dialog')).toBeNull();
      expect(document.activeElement).toBe(trigger);
      TestBed.inject(HttpTestingController).expectNone(() => true);
    });
  }

  it('closes on Escape, returns focus, and can open another operation', async () => {
    inventory.load.and.returnValue(of(emptyInventory));
    const { harness, component } = await render();
    const trigger = Array.from(harness.routeNativeElement!.querySelectorAll('button')).find(
      button => button.textContent?.trim() === 'Agregar material'
    )!;
    trigger.click();
    harness.detectChanges();
    harness
      .routeNativeElement!.querySelector('dialog')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    harness.detectChanges();
    expect(component.operation()).toBeNull();
    expect(document.activeElement).toBe(trigger);
    trigger.click();
    harness.detectChanges();
    const close = Array.from(harness.routeNativeElement!.querySelectorAll('dialog button')).find(
      button => button.textContent?.trim() === 'Cerrar formulario'
    ) as HTMLButtonElement;
    close.click();
    harness.detectChanges();
    expect(component.operation()).toBeNull();
    TestBed.inject(HttpTestingController).expectNone(() => true);
  });

  it('keeps operations disabled while inventory is unavailable', async () => {
    const { harness } = await render();
    const add = Array.from(harness.routeNativeElement!.querySelectorAll('button')).find(
      button => button.textContent?.trim() === 'Agregar material'
    )!;
    expect(add.disabled).toBeTrue();
  });
});
