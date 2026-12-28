import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { AuthService } from '@features/identity';
import { ProjectService } from '@features/projects';
import { Project } from '@contracts/project';
import { InventoryService, inventoryErrorMessage } from './inventory.service';
import { InventoryOperation, InventoryOperationDraft, InventorySnapshot } from './inventory.model';
import { InventoryOperationFormComponent } from './inventory-operation-form.component';
import { SageAlertService } from '@shared/components/sage-alert.service';

@Component({
  selector: 'app-project-inventory',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, InventoryOperationFormComponent],
  templateUrl: './project-inventory.component.html',
  styleUrl: './inventory.css'
})
export class ProjectInventoryComponent {
  private readonly projects = inject(ProjectService);
  private readonly inventory = inject(InventoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly reload = new Subject<void>();
  readonly project = signal<Project | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  private readonly alerts = inject(SageAlertService);
  private readonly errorToast = this.alerts.toastOnMessage(this.error, 'error', 'No pudimos consultar el inventario');
  readonly snapshot = signal<InventorySnapshot | null>(null);
  readonly operation = signal<InventoryOperation | null>(null);
  readonly operationMaterialId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly operationError = signal<string | null>(null);
  operationTrigger: HTMLElement | null = null;
  readonly budgetOpen = signal(false);
  readonly budgetSaving = signal(false);
  readonly budgetError = signal<string | null>(null);
  readonly budgetForm = this.fb.group({
    approvedBudget: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    currency: this.fb.nonNullable.control('COP', [Validators.required, Validators.pattern(/^[A-Za-z]{3}$/)])
  });
  readonly search = new FormControl('', { nonNullable: true });
  readonly category = new FormControl('', { nonNullable: true });
  private readonly query = toSignal(this.search.valueChanges, { initialValue: '' });
  private readonly categoryValue = toSignal(this.category.valueChanges, { initialValue: '' });
  readonly available = computed(() => this.snapshot()?.availability === 'available');
  readonly materials = computed(() => {
    const data = this.snapshot();
    return data?.availability === 'available' ? data.materials : [];
  });
  readonly movements = computed(() => {
    const data = this.snapshot();
    return data?.availability === 'available' ? data.movements : [];
  });
  readonly expenses = computed(() => {
    const data = this.snapshot();
    return data?.availability === 'available' ? data.expenses : [];
  });
  readonly incomes = computed(() => {
    const data = this.snapshot();
    return data?.availability === 'available' ? data.incomes : [];
  });
  readonly summary = computed(() => {
    const data = this.snapshot();
    return data?.availability === 'available' ? data.summary : null;
  });
  readonly categories = computed(() => [...new Set(this.materials().map(item => item.category))].sort());
  readonly filteredMaterials = computed(() =>
    this.materials().filter(
      item =>
        (!this.categoryValue() || item.category === this.categoryValue()) &&
        `${item.name} ${item.description}`.toLocaleLowerCase().includes(this.query().trim().toLocaleLowerCase())
    )
  );

  constructor() {
    combineLatest([this.route.paramMap, toObservable(this.auth.session), this.reload.pipe(startWith(undefined))])
      .pipe(
        switchMap(([params, session]) => {
          this.project.set(null);
          this.snapshot.set(null);
          this.error.set(null);
          this.closeOperation();
          this.closeBudget();
          this.search.reset();
          this.category.reset();
          this.loading.set(true);
          if (!session) {
            this.error.set('Inicia sesión para consultar el inventario.');
            return of(null);
          }
          const reference = params.get('projectRef') ?? '';
          return this.projects.list().pipe(
            switchMap(projects => {
              if (this.auth.session() !== session) return of(null);
              const visible = projects.filter(project => project.tenantId === session.user.tenantId);
              const byId = visible.find(project => project.id === reference);
              const candidates = byId
                ? [byId]
                : visible.filter(project => compact(project.name) === compact(reference));
              if (!reference || candidates.length !== 1) {
                this.error.set('No se encontró un proyecto accesible con esa referencia.');
                return of(null);
              }
              const project = candidates[0];
              this.project.set(project);
              // Only the server-supplied identifier crosses the inventory integration boundary.
              return this.inventory
                .load(project.id)
                .pipe(map(snapshot => (this.auth.session() === session ? snapshot : null)));
            }),
            catchError(() => {
              this.error.set('No se pudo cargar el inventario. Inténtalo nuevamente más tarde.');
              return of(null);
            })
          );
        }),
        takeUntilDestroyed()
      )
      .subscribe(snapshot => {
        this.snapshot.set(snapshot);
        this.loading.set(false);
      });
  }

  openOperation(mode: InventoryOperation, event: Event, materialId: string | null = null): void {
    this.operationTrigger = event.currentTarget as HTMLElement;
    this.operationMaterialId.set(materialId);
    this.operationError.set(null);
    this.operation.set(mode);
  }

  closeOperation(): void {
    this.operation.set(null);
    this.operationMaterialId.set(null);
    this.operationError.set(null);
  }

  openBudget(): void {
    const summary = this.summary();
    this.budgetForm.reset({
      approvedBudget: summary?.approvedBudget ?? null,
      currency: summary?.currency ?? 'COP'
    });
    this.budgetError.set(null);
    this.budgetOpen.set(true);
  }

  closeBudget(): void {
    this.budgetOpen.set(false);
    this.budgetSaving.set(false);
    this.budgetError.set(null);
  }

  saveBudget(): void {
    const project = this.project();
    if (!project || this.budgetSaving()) return;
    this.budgetForm.markAllAsTouched();
    const approvedBudget = this.budgetForm.controls.approvedBudget.value;
    if (this.budgetForm.invalid || approvedBudget == null) return;
    this.budgetSaving.set(true);
    this.budgetError.set(null);
    this.inventory
      .updateBudget(project.id, {
        approvedBudget,
        currency: this.budgetForm.controls.currency.value.trim().toUpperCase()
      })
      .subscribe({
        next: () => {
          this.budgetSaving.set(false);
          this.budgetOpen.set(false);
          this.reload.next();
        },
        error: (error: HttpErrorResponse) => {
          this.budgetSaving.set(false);
          this.budgetError.set(inventoryErrorMessage(error));
        }
      });
  }

  save(draft: InventoryOperationDraft): void {
    const project = this.project();
    const mode = this.operation();
    if (!project || !mode || this.saving()) return;
    this.saving.set(true);
    this.operationError.set(null);
    const idempotencyKey = newIdempotencyKey();
    const notes = draft.notes?.trim() ? draft.notes.trim() : null;
    const category = draft.category?.trim() ? draft.category.trim() : null;
    const date = draft.purchasedOn ?? '';
    const quantity = draft.quantity ?? 0;
    const unitPrice = draft.unitPrice ?? 0;
    const amount = draft.amount ?? 0;
    const request$: Observable<unknown> = buildRequest(this.inventory, project.id, mode, draft, {
      idempotencyKey,
      notes,
      category,
      date,
      quantity,
      unitPrice,
      amount
    });
    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.closeOperation();
        this.reload.next();
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.operationError.set(inventoryErrorMessage(error));
      }
    });
  }

  movementLabel(type: string): string {
    return type === 'purchase'
      ? 'Compra'
      : type === 'consumption'
        ? 'Consumo'
        : type === 'purchase_reversal'
          ? 'Reversión'
          : type === 'income'
            ? 'Entrada de dinero'
            : type === 'expense'
              ? 'Gasto'
              : 'Ajuste';
  }
}

interface RequestValues {
  idempotencyKey: string;
  notes: string | null;
  category: string | null;
  date: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

function buildRequest(
  inventory: InventoryService,
  projectId: string,
  mode: InventoryOperation,
  draft: InventoryOperationDraft,
  values: RequestValues
): Observable<unknown> {
  switch (mode) {
    case 'material':
      return inventory.createMaterial(projectId, {
        name: (draft.name ?? '').trim(),
        description: draft.description?.trim() || null,
        category: values.category,
        unit: (draft.unit ?? '').trim(),
        quantity: values.quantity,
        unitPrice: values.unitPrice,
        purchaseDate: values.date,
        notes: values.notes,
        idempotencyKey: values.idempotencyKey
      });
    case 'purchase':
      return inventory.addPurchase(projectId, draft.materialId ?? '', {
        quantity: values.quantity,
        unitPrice: values.unitPrice,
        purchaseDate: values.date,
        notes: values.notes,
        idempotencyKey: values.idempotencyKey
      });
    case 'consumption':
      return inventory.addConsumption(projectId, draft.materialId ?? '', {
        quantity: values.quantity,
        reason: (draft.reason ?? '').trim(),
        idempotencyKey: values.idempotencyKey
      });
    case 'expense':
      return inventory.createExpense(projectId, {
        description: (draft.description ?? '').trim(),
        amount: values.amount,
        date: values.date,
        category: values.category,
        notes: values.notes,
        idempotencyKey: values.idempotencyKey
      });
    case 'income':
      return inventory.createIncome(projectId, {
        description: (draft.description ?? '').trim(),
        amount: values.amount,
        date: values.date,
        category: values.category,
        notes: values.notes,
        idempotencyKey: values.idempotencyKey
      });
  }
}

function newIdempotencyKey(): string {
  const cryptoRef = globalThis.crypto;
  if (cryptoRef && typeof cryptoRef.randomUUID === 'function') return cryptoRef.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function compact(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}
