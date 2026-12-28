import { CommonModule } from '@angular/common';
import { LucideChevronDown } from '@lucide/angular';
import { Component, EventEmitter, Input, OnChanges, Output, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CreateProjectRequest, LotOwnership, Project, ProjectType } from '@contracts/project';
import { AccessService, AuthService } from '@features/identity';
import { ProjectService, projectErrorMessage } from './project.service';
import { StyledSelectComponent, StyledSelectOption } from '@shared/components/styled-select.component';
import { SageAlertService } from '@shared/components/sage-alert.service';

type FieldName =
  | 'name'
  | 'targetTenantId'
  | 'clientName'
  | 'contactEmail'
  | 'contactPhone'
  | 'location'
  | 'estimatedArea'
  | 'occupantCount'
  | 'requiredSpaces'
  | 'styleReferences'
  | 'estimatedBudgetThousands';

/**
 * Formulario para crear o editar un proyecto. Si recibe un proyecto,
 * precarga sus datos y guarda con PUT; si no, crea con POST.
 */
@Component({
  selector: 'app-project-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideChevronDown, StyledSelectComponent],
  template: `
    <section class="sage-panel">
      <header class="panel-header">
        <div>
          <h2 class="panel-title">{{ isEdit ? 'Editar proyecto' : 'Nuevo proyecto' }}</h2>
          <p class="panel-subtitle">
            {{
              isEdit ? 'Actualiza los datos del proyecto.' : 'Registra los datos iniciales del proyecto y del cliente.'
            }}
          </p>
        </div>
        <button class="sage-button sage-button--ghost" type="button" (click)="cancelled.emit()">Cerrar</button>
      </header>

      <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
        <details class="form-section" open>
          <summary class="form-section-summary">
            Datos del proyecto
            <svg lucideChevronDown [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
          </summary>
          <div class="form-section-body">
            <div class="form-grid">
              @if (!isEdit) {
                <div class="form-field field--wide">
                  <label class="field-label" for="project-tenant">Empresa *</label>
                  <app-styled-select
                    inputId="project-tenant"
                    formControlName="targetTenantId"
                    [options]="tenantOptions()"
                  />
                  @if (errorFor('targetTenantId'); as message) {
                    <span class="form-error">{{ message }}</span>
                  }
                </div>
              }
              <div class="form-field field--wide">
                <label class="field-label" for="project-name">Nombre del proyecto *</label>
                <input
                  class="sage-input"
                  id="project-name"
                  type="text"
                  formControlName="name"
                  maxlength="200"
                  placeholder="Edificio Torres del Valle"
                />
                @if (errorFor('name'); as message) {
                  <span class="form-error">{{ message }}</span>
                }
              </div>

              <div class="form-field">
                <label class="field-label" for="project-location">Ubicación</label>
                <input
                  class="sage-input"
                  id="project-location"
                  type="text"
                  formControlName="location"
                  maxlength="300"
                  placeholder="Tuluá, Valle del Cauca"
                />
                @if (errorFor('location'); as message) {
                  <span class="form-error">{{ message }}</span>
                }
              </div>

              <div class="form-field">
                <label class="field-label" for="project-lot">Propiedad del lote / inmueble</label>
                <app-styled-select
                  inputId="project-lot"
                  formControlName="lotOwnership"
                  [options]="lotOwnershipOptions"
                />
              </div>
            </div>
          </div>
        </details>

        <details class="form-section" open>
          <summary class="form-section-summary">
            Cliente
            <svg lucideChevronDown [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
          </summary>
          <div class="form-section-body">
            <div class="form-grid">
              <div class="form-field">
                <label class="field-label" for="project-client">Nombre completo / Razón social</label>
                <input
                  class="sage-input"
                  id="project-client"
                  type="text"
                  formControlName="clientName"
                  maxlength="200"
                  placeholder="Inmobiliaria XYZ S.A.S."
                />
                @if (errorFor('clientName'); as message) {
                  <span class="form-error">{{ message }}</span>
                }
              </div>

              <div class="form-field">
                <label class="field-label" for="project-email">Correo electrónico</label>
                <input
                  class="sage-input"
                  id="project-email"
                  type="email"
                  formControlName="contactEmail"
                  maxlength="200"
                  placeholder="contacto@cliente.com"
                />
                @if (errorFor('contactEmail'); as message) {
                  <span class="form-error">{{ message }}</span>
                }
              </div>

              <div class="form-field">
                <label class="field-label" for="project-phone">Teléfono</label>
                <input
                  class="sage-input"
                  id="project-phone"
                  type="tel"
                  formControlName="contactPhone"
                  maxlength="50"
                  placeholder="+57 300 123 4567"
                />
                @if (errorFor('contactPhone'); as message) {
                  <span class="form-error">{{ message }}</span>
                }
              </div>
            </div>
          </div>
        </details>

        <details class="form-section" open>
          <summary class="form-section-summary">
            Datos de la obra
            <svg lucideChevronDown [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
          </summary>
          <div class="form-section-body">
            <div class="form-grid">
              <div class="form-field">
                <label class="field-label" for="project-type">Tipo de obra</label>
                <app-styled-select inputId="project-type" formControlName="projectType" [options]="typeOptions" />
              </div>

              <div class="form-field">
                <label class="field-label" for="project-use">Uso del inmueble</label>
                <app-styled-select inputId="project-use" formControlName="propertyUse" [options]="typeOptions" />
              </div>

              <div class="form-field">
                <label class="field-label" for="project-area">Área estimada (m², opcional)</label>
                <input
                  class="sage-input"
                  id="project-area"
                  type="number"
                  formControlName="estimatedArea"
                  min="0"
                  step="0.01"
                  placeholder="120"
                />
                @if (errorFor('estimatedArea'); as message) {
                  <span class="form-error">{{ message }}</span>
                }
              </div>

              <div class="form-field">
                <label class="field-label" for="project-occupants">Número de usuarios</label>
                <input
                  class="sage-input"
                  id="project-occupants"
                  type="number"
                  formControlName="occupantCount"
                  min="0"
                  step="1"
                  placeholder="4"
                />
                @if (errorFor('occupantCount'); as message) {
                  <span class="form-error">{{ message }}</span>
                }
              </div>
            </div>
          </div>
        </details>

        <details class="form-section" open>
          <summary class="form-section-summary">
            Alcance, estilo y presupuesto
            <svg lucideChevronDown [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
          </summary>
          <div class="form-section-body">
            <div class="form-grid">
              <div class="form-field field--wide">
                <label class="field-label" for="project-spaces">Espacios indispensables</label>
                <textarea
                  class="sage-input"
                  id="project-spaces"
                  formControlName="requiredSpaces"
                  rows="3"
                  maxlength="1000"
                  placeholder="Ej.: 4 habitaciones, 3 baños, estacionamiento para 2 carros, jardín y estudio para teletrabajo."
                ></textarea>
                @if (errorFor('requiredSpaces'); as message) {
                  <span class="form-error">{{ message }}</span>
                }
              </div>

              <div class="form-field field--wide">
                <label class="field-label" for="project-style">Estilo o referencias</label>
                <textarea
                  class="sage-input"
                  id="project-style"
                  formControlName="styleReferences"
                  rows="3"
                  maxlength="2000"
                  placeholder="Estilo moderno y minimalista. Enlaces de referencia: https://..."
                ></textarea>
                @if (errorFor('styleReferences'); as message) {
                  <span class="form-error">{{ message }}</span>
                }
              </div>

              <div class="form-field">
                <label class="field-label" for="project-budget">Presupuesto estimado (miles de pesos)</label>
                <input
                  class="sage-input"
                  id="project-budget"
                  type="number"
                  min="0"
                  step="0.01"
                  formControlName="estimatedBudgetThousands"
                  placeholder="Ej.: 50000"
                />
                @if (errorFor('estimatedBudgetThousands'); as message) {
                  <span class="form-error">{{ message }}</span>
                }
              </div>

              <div class="form-field">
                <label class="field-label" for="project-start">Fecha estimada de inicio</label>
                <input class="sage-input" id="project-start" type="date" formControlName="estimatedStartDate" />
              </div>

              <div class="form-field">
                <label class="field-label" for="project-delivery">Fecha estimada de entrega</label>
                <input class="sage-input" id="project-delivery" type="date" formControlName="estimatedDeliveryDate" />
              </div>
            </div>
          </div>
        </details>

        <details class="form-section" open>
          <summary class="form-section-summary">
            Documentación disponible
            <svg lucideChevronDown [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
          </summary>
          <div class="form-section-body">
            <div class="checkbox-grid">
              <label class="checkbox-item"> <input type="checkbox" formControlName="hasDeeds" /> Escrituras </label>
              <label class="checkbox-item">
                <input type="checkbox" formControlName="hasTopographicSurvey" /> Levantamiento topográfico
              </label>
              <label class="checkbox-item">
                <input type="checkbox" formControlName="hasPreviousPlans" /> Planos previos
              </label>
              <label class="checkbox-item">
                <input type="checkbox" formControlName="hasSitePhotos" /> Fotos del sitio
              </label>
            </div>
          </div>
        </details>

        <div class="form-actions">
          <button class="sage-button sage-button--ghost" type="button" (click)="cancelled.emit()" [disabled]="saving()">
            Cancelar
          </button>
          <button class="sage-button sage-button--primary" type="submit" [disabled]="saving()">
            {{ saving() ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Crear proyecto' }}
          </button>
        </div>
      </form>
    </section>
  `,
  styles: []
})
export class ProjectFormComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly projects = inject(ProjectService);

  @Input() project: Project | null = null;
  @Output() readonly saved = new EventEmitter<void>();
  @Output() readonly cancelled = new EventEmitter<void>();

  private readonly access = inject(AccessService);
  private readonly auth = inject(AuthService);
  /** Empresas donde la cuenta tiene permiso para crear proyectos. */
  readonly creatableTenants = computed(
    () => this.access.access()?.tenants.filter(tenant => tenant.capabilities.createProjects) ?? []
  );
  readonly tenantOptions = computed<StyledSelectOption[]>(() =>
    this.creatableTenants().map(tenant => ({ value: tenant.tenantId, label: tenant.name }))
  );
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  private readonly alerts = inject(SageAlertService);
  private readonly errorToast = this.alerts.toastOnMessage(this.error, 'error', 'No se pudo guardar el proyecto');
  readonly projectTypes: ReadonlyArray<{ value: ProjectType; label: string }> = [
    { value: 'RESIDENTIAL', label: 'Residencial (casa/apto)' },
    { value: 'COMMERCIAL', label: 'Comercial (local/oficina)' },
    { value: 'INDUSTRIAL', label: 'Industrial' },
    { value: 'MIXED', label: 'Mixto' }
  ];

  readonly lotOwnerships: ReadonlyArray<{ value: LotOwnership; label: string }> = [
    { value: 'OWNED', label: 'Propio' },
    { value: 'IN_PURCHASE', label: 'En proceso de compra' },
    { value: 'RENTED', label: 'En arriendo' }
  ];

  readonly typeOptions: ReadonlyArray<StyledSelectOption> = [
    { value: '', label: 'Selecciona una opción' },
    ...this.projectTypes
  ];

  readonly lotOwnershipOptions: ReadonlyArray<StyledSelectOption> = [
    { value: '', label: 'Selecciona una opción' },
    ...this.lotOwnerships
  ];

  readonly form = this.fb.group({
    targetTenantId: this.fb.nonNullable.control(''),
    name: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(200)]),
    clientName: this.fb.nonNullable.control('', [Validators.maxLength(200)]),
    contactEmail: this.fb.nonNullable.control('', [Validators.email, Validators.maxLength(200)]),
    contactPhone: this.fb.nonNullable.control('', [Validators.maxLength(50)]),
    location: this.fb.nonNullable.control('', [Validators.maxLength(300)]),
    projectType: this.fb.nonNullable.control(''),
    propertyUse: this.fb.nonNullable.control(''),
    estimatedArea: this.fb.control<number | null>(null, [Validators.min(0)]),
    occupantCount: this.fb.control<number | null>(null, [Validators.min(0), Validators.pattern(/^\d+$/)]),
    requiredSpaces: this.fb.nonNullable.control('', [Validators.maxLength(1000)]),
    styleReferences: this.fb.nonNullable.control('', [Validators.maxLength(2000)]),
    estimatedBudgetThousands: this.fb.control<number | null>(null, [Validators.min(0)]),
    estimatedStartDate: this.fb.nonNullable.control(''),
    estimatedDeliveryDate: this.fb.nonNullable.control(''),
    lotOwnership: this.fb.nonNullable.control(''),
    hasDeeds: this.fb.nonNullable.control(false),
    hasTopographicSurvey: this.fb.nonNullable.control(false),
    hasPreviousPlans: this.fb.nonNullable.control(false),
    hasSitePhotos: this.fb.nonNullable.control(false)
  });

  get isEdit(): boolean {
    return this.project !== null;
  }

  ngOnChanges(): void {
    this.error.set(null);
    this.form.reset({
      targetTenantId: this.defaultTenantId(),
      name: this.project?.name ?? '',
      clientName: this.project?.clientName ?? '',
      contactEmail: this.project?.contactEmail ?? '',
      contactPhone: this.project?.contactPhone ?? '',
      location: this.project?.location ?? '',
      projectType: this.project?.projectType ?? '',
      propertyUse: this.project?.propertyUse ?? '',
      estimatedArea: this.project?.estimatedArea ?? null,
      occupantCount: this.project?.occupantCount ?? null,
      requiredSpaces: this.project?.requiredSpaces ?? '',
      styleReferences: this.project?.styleReferences ?? '',
      estimatedBudgetThousands: this.project?.estimatedBudgetThousands ?? null,
      estimatedStartDate: this.project?.estimatedStartDate ?? '',
      estimatedDeliveryDate: this.project?.estimatedDeliveryDate ?? '',
      lotOwnership: this.project?.lotOwnership ?? '',
      hasDeeds: this.project?.hasDeeds ?? false,
      hasTopographicSurvey: this.project?.hasTopographicSurvey ?? false,
      hasPreviousPlans: this.project?.hasPreviousPlans ?? false,
      hasSitePhotos: this.project?.hasSitePhotos ?? false
    });
  }

  private defaultTenantId(): string {
    const tenants = this.creatableTenants();
    const activeId = this.auth.session()?.user.tenantId;
    return (tenants.find(tenant => tenant.tenantId === activeId) ?? tenants[0])?.tenantId ?? '';
  }
  errorFor(controlName: FieldName): string | null {
    const control = this.form.controls[controlName];
    if (!control.invalid || (!control.dirty && !control.touched)) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Este campo es obligatorio';
    }
    if (control.hasError('email')) {
      return 'Ingresa un correo electrónico válido';
    }
    if (control.hasError('maxlength')) {
      return 'El texto es demasiado largo';
    }
    if (control.hasError('min')) {
      return 'El valor no puede ser negativo';
    }
    if (control.hasError('pattern')) {
      return 'Ingresa un número entero';
    }
    return 'Valor no válido';
  }

  onSubmit(): void {
    if (this.saving()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const request: CreateProjectRequest = {
      name: value.name.trim(),
      clientName: textOrNull(value.clientName),
      location: textOrNull(value.location),
      contactEmail: textOrNull(value.contactEmail),
      contactPhone: textOrNull(value.contactPhone),
      projectType: value.projectType ? (value.projectType as ProjectType) : null,
      propertyUse: value.propertyUse ? (value.propertyUse as ProjectType) : null,
      estimatedArea: value.estimatedArea,
      occupantCount: value.occupantCount,
      requiredSpaces: textOrNull(value.requiredSpaces),
      styleReferences: textOrNull(value.styleReferences),
      estimatedBudgetThousands: value.estimatedBudgetThousands,
      estimatedStartDate: value.estimatedStartDate || null,
      estimatedDeliveryDate: value.estimatedDeliveryDate || null,
      lotOwnership: value.lotOwnership ? (value.lotOwnership as LotOwnership) : null,
      hasDeeds: value.hasDeeds,
      hasTopographicSurvey: value.hasTopographicSurvey,
      hasPreviousPlans: value.hasPreviousPlans,
      hasSitePhotos: value.hasSitePhotos,
      ...(this.project || !value.targetTenantId ? {} : { targetTenantId: value.targetTenantId })
    };

    this.saving.set(true);
    this.error.set(null);

    const operation = this.project ? this.projects.update(this.project.id, request) : this.projects.create(request);

    operation.subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(projectErrorMessage(err));
      }
    });
  }
}

function textOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}
