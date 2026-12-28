import { applyValidationErrors } from '@shared/api/api-error';
import { CommonModule } from '@angular/common';
import { LucideChevronDown, LucideSend, LucideX } from '@lucide/angular';
import {
  Component,
  DestroyRef,
  EventEmitter,
  Output,
  computed,
  effect,
  inject,
  signal,
  untracked
} from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../auth/auth.service';
import { InvitationService, invitationError } from '../auth/invitation.service';
import { DocumentType, InviteWorkerResponse } from '../auth/invitation.model';
import { PermissionService } from '../application/permission.service';
import { ProjectService } from '@features/projects';
import { ActiveProjectService } from '@features/projects';
import { FeedbackAlertComponent } from '@shared/components/feedback-alert.component';
import { SageAlertService } from '@shared/components/sage-alert.service';

@Component({
  selector: 'app-invite-worker-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideChevronDown, LucideSend, LucideX, FeedbackAlertComponent],
  template: ` <section class="invite-card" aria-labelledby="invite-title">
    <header class="invite-header">
      <div class="invite-header-copy">
        <p class="brand">Constructora · Nueva vinculación</p>
        <h2 id="invite-title" class="invite-title">Invitar trabajador</h2>
        <p class="invite-subtitle">Registra los datos y envía la invitación para unirse a la constructora.</p>
      </div>
      <button type="button" class="invite-close" aria-label="Cerrar formulario" (click)="closed.emit()">
        <svg lucideX [size]="20" [strokeWidth]="1.8" aria-hidden="true"></svg>
      </button>
    </header>

    @if (!allowed()) {
      <app-feedback-alert
        tone="error"
        title="Invitación no autorizada"
        message="No tienes autorización para enviar esta invitación."
      />
    } @else {
      @if (canResend()) {
        <div class="invite-actions">
          <button
            class="sage-button sage-button--ghost"
            type="button"
            [disabled]="saving() || !allowed()"
            (click)="resend()"
          >
            {{ saving() ? 'Reenviando…' : 'Reenviar invitación' }}
          </button>
        </div>
        <p class="invite-help">El reenvío reemplaza el enlace anterior.</p>
      }
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate [attr.aria-busy]="saving()">
        <fieldset [disabled]="saving() || sent()">
          <legend>Datos del trabajador</legend>
          <div class="invite-grid">
            @for (field of fields; track field.key) {
              <label class="board-field" [for]="'invite-' + field.key">
                <span class="field-label">{{ field.label }}</span>
                <input
                  class="sage-input"
                  [id]="'invite-' + field.key"
                  [type]="field.type"
                  [formControlName]="field.key"
                  [attr.aria-invalid]="invalid(field.key)"
                  [attr.aria-describedby]="invalid(field.key) ? 'invite-error-' + field.key : null"
                />
                @if (invalid(field.key)) {
                  <span class="field-error" [id]="'invite-error-' + field.key">{{ fieldError(field.key) }}</span>
                }
              </label>
            }
            <label class="board-field" for="invite-documentType">
              <span class="field-label">Tipo de documento</span>
              <span class="select-wrap">
                <svg lucideChevronDown class="select-chevron" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                <select id="invite-documentType" class="sage-select" formControlName="documentType">
                  @for (option of documents; track option.value) {
                    <option [value]="option.value">{{ option.label }}</option>
                  }
                </select>
              </span>
              @if (invalid('documentType')) {
                <span class="field-error">{{ fieldError('documentType') }}</span>
              }
            </label>
          </div>
        </fieldset>
        <fieldset [disabled]="saving() || sent()">
          <legend>Vinculación a la constructora</legend>
          <div class="invite-grid">
            <label class="board-field" for="invite-project">
              <span class="field-label">Proyecto (opcional)</span>
              <span class="select-wrap">
                <svg lucideChevronDown class="select-chevron" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                <select
                  id="invite-project"
                  class="sage-select"
                  formControlName="projectId"
                  [attr.aria-describedby]="'invite-project-help'"
                >
                  <option value="">Sin proyecto</option>
                  @for (project of projects(); track project.id) {
                    <option [value]="project.id">{{ project.name }}</option>
                  }
                </select>
              </span>
              <span id="invite-project-help" class="invite-help"
                >Si eliges un proyecto, la persona quedará vinculada a ese proyecto (si ya es miembro activo de la
                empresa, se asigna de inmediato; si no, al aceptar la invitación). La membresía del tenant no se
                re-invita. Puedes invitarla a otros proyectos después.</span
              >
              @if (invalid('projectId')) {
                <span class="field-error">{{ fieldError('projectId') }}</span>
              }
              @if (projectError()) {
                <span class="invite-help" role="status">{{ projectError() }}</span>
              }
            </label>
          </div>
        </fieldset>
        <div class="invite-actions">
          <button class="sage-button sage-button--primary" type="submit" [disabled]="saving() || sent()">
            <svg lucideSend [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
            {{ saving() ? 'Enviando…' : 'Enviar invitación' }}
          </button>
          <button class="sage-button sage-button--ghost" type="button" [disabled]="saving()" (click)="closed.emit()">
            Cerrar
          </button>
        </div>
      </form>
    }
  </section>`,
  styles: [
    `
      .invite-card {
        box-sizing: border-box;
        width: 100%;
        padding: 28px;
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-card);
        background: var(--sage-surface);
      }
      .invite-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 24px;
      }
      .invite-header-copy {
        min-width: 0;
      }
      .brand {
        margin: 0 0 6px;
        color: var(--sage-accent);
        font: 500 12px/normal var(--sage-font-meta);
        letter-spacing: 0;
        text-transform: uppercase;
      }
      .invite-title {
        margin: 0;
        color: var(--sage-text-primary);
        font: 500 24px/1.3 var(--sage-font-display);
        letter-spacing: 0;
      }
      .invite-subtitle {
        margin: 6px 0 0;
        color: var(--sage-text-secondary);
        font: 400 14px/1.4 var(--sage-font-display);
        letter-spacing: 0.03em;
      }
      .invite-close {
        display: grid;
        width: 36px;
        height: 36px;
        flex: 0 0 36px;
        place-items: center;
        padding: 0;
        border: 1px solid transparent;
        border-radius: var(--sage-radius-pill);
        color: var(--sage-text-secondary);
        background: transparent;
        cursor: pointer;
        transition:
          background-color 160ms ease,
          border-color 160ms ease,
          color 160ms ease;
      }
      .invite-close:hover {
        border-color: var(--sage-chart-sage);
        color: var(--sage-accent-strong);
        background: var(--sage-accent-soft);
      }
      .invite-close:focus-visible {
        outline: 2px solid var(--sage-accent);
        outline-offset: 2px;
      }

      .alert {
        margin: 0 0 20px;
      }
      .alert-success {
        border: 1px solid var(--sage-chart-sage);
        color: var(--sage-status-positive);
        background: var(--sage-accent-soft);
      }

      fieldset {
        min-width: 0;
        margin: 0 0 24px;
        padding: 0;
        border: 0;
      }
      legend {
        padding: 0;
        margin-bottom: 14px;
        color: var(--sage-accent-strong);
        font: 600 14px/1.4 var(--sage-font-display);
        letter-spacing: 0.03em;
      }
      .invite-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px 18px;
      }
      .board-field {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 6px;
      }
      .field-label {
        color: var(--sage-text-secondary);
        font: 500 12px/20px var(--sage-font-display);
        letter-spacing: 0;
      }
      .sage-input,
      .sage-select {
        box-sizing: border-box;
        width: 100%;
        min-height: 44px;
        padding: 10px 14px;
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-compact);
        color: var(--sage-text-primary);
        background: var(--sage-surface);
        font: 400 14px/1.4 var(--sage-font-display);
        letter-spacing: 0.01em;
        transition:
          border-color 160ms ease,
          background-color 160ms ease;
      }
      .sage-select {
        padding-right: 38px;
        appearance: none;
        cursor: pointer;
      }
      .sage-input:focus-visible,
      .sage-select:focus-visible {
        border-color: var(--sage-accent);
        outline: 2px solid var(--sage-accent);
        outline-offset: 2px;
      }
      .sage-input[aria-invalid='true'] {
        border-color: var(--sage-status-negative);
      }
      fieldset:disabled .sage-input,
      fieldset:disabled .sage-select {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .select-wrap {
        position: relative;
        display: block;
      }
      .select-chevron {
        position: absolute;
        top: 50%;
        right: 14px;
        color: var(--sage-text-secondary);
        pointer-events: none;
        transform: translateY(-50%);
      }
      .field-error {
        color: var(--sage-status-negative);
        font: 500 12px/20px var(--sage-font-display);
      }
      .invite-help {
        color: var(--sage-text-secondary);
        font: 500 12px/20px var(--sage-font-meta);
      }
      .invite-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-top: 8px;
      }
      .sage-button svg {
        flex: 0 0 auto;
      }

      @media (max-width: 720px) {
        .invite-card {
          padding: 20px;
        }
        .invite-grid {
          grid-template-columns: 1fr;
        }
      }
    `
  ]
})
export class InviteWorkerFormComponent {
  private readonly auth = inject(AuthService);
  private readonly scope = this.auth.session();
  private readonly permissions = inject(PermissionService);
  private readonly api = inject(InvitationService);
  private readonly projectService = inject(ProjectService);
  private readonly activeProject = inject(ActiveProjectService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);
  @Output() readonly closed = new EventEmitter<void>();
  readonly allowed = computed(
    () =>
      !!this.scope &&
      this.auth.session() === this.scope &&
      this.permissions.capabilities().managePersonnel === 'granted'
  );
  readonly lastInvitation = signal<InviteWorkerResponse | null>(null);
  readonly canResend = computed(() => {
    const invitation = this.lastInvitation();
    return (
      this.allowed() &&
      invitation?.emailSent === false &&
      invitation.status === 'INVITED' &&
      typeof invitation.membershipId === 'string' &&
      !!invitation.membershipId.trim()
    );
  });
  readonly saving = signal(false);
  readonly sent = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);
  private readonly alerts = inject(SageAlertService);
  private readonly errorToast = this.alerts.toastOnMessage(this.error, 'error', 'No se pudo enviar la invitación');
  private readonly successToast = effect(() => {
    const message = this.success();
    if (!message) return;
    untracked(() => {
      const invitation = this.lastInvitation();
      const delivered = invitation?.emailSent === true || invitation?.status === 'ACTIVE';
      this.alerts.toast(delivered ? 'success' : 'warning', message);
    });
  });
  readonly projects = signal<{ id: string; name: string }[]>([]);
  readonly projectError = signal<string | null>(null);
  readonly fields = [
    { key: 'fullName', label: 'Nombre completo', type: 'text' },
    { key: 'username', label: 'Username (opcional)', type: 'text' },
    { key: 'documentNumber', label: 'Número de documento', type: 'text' },
    { key: 'phone', label: 'Teléfono', type: 'tel' },
    { key: 'email', label: 'Correo electrónico', type: 'email' },
    { key: 'emergencyContactName', label: 'Nombre del contacto de emergencia', type: 'text' },
    { key: 'emergencyContactPhone', label: 'Teléfono del contacto de emergencia', type: 'tel' },
    { key: 'position', label: 'Cargo', type: 'text' }
  ];
  readonly documents = [
    { value: 'NATIONAL_ID', label: 'Cédula de ciudadanía' },
    { value: 'FOREIGN_ID', label: 'Cédula de extranjería' },
    { value: 'PASSPORT', label: 'Pasaporte' },
    { value: 'IDENTITY_CARD', label: 'Tarjeta de identidad' },
    { value: 'OTHER', label: 'Otro' }
  ];
  readonly form = this.fb.nonNullable.group({
    fullName: ['', [notBlank, Validators.maxLength(150)]],
    username: ['', [Validators.maxLength(30), Validators.pattern(/^[a-zA-Z0-9._-]+$/)]],
    documentType: this.fb.nonNullable.control<DocumentType>('NATIONAL_ID', [
      Validators.required,
      Validators.pattern(/^(NATIONAL_ID|FOREIGN_ID|PASSPORT|IDENTITY_CARD|OTHER)$/)
    ]),
    documentNumber: ['', [notBlank, Validators.maxLength(50)]],
    phone: ['', [notBlank, Validators.maxLength(30)]],
    email: ['', [notBlank, Validators.email, Validators.maxLength(255)]],
    emergencyContactName: ['', [notBlank, Validators.maxLength(150)]],
    emergencyContactPhone: ['', [notBlank, Validators.maxLength(30)]],
    position: ['', [notBlank, Validators.maxLength(50)]],
    projectId: ['']
  });

  constructor() {
    if (this.allowed())
      this.projectService
        .list()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: projects => {
            if (!this.allowed()) return;
            this.projects.set(projects);
            const activeProjectId = this.activeProject.projectId();
            if (activeProjectId && projects.some(project => project.id === activeProjectId)) {
              this.form.controls.projectId.setValue(activeProjectId);
            }
          },
          error: () => {
            if (this.allowed())
              this.projectError.set('No se pudieron cargar los proyectos. Puedes invitar sin seleccionar uno.');
          }
        });
  }
  invalid(key: string): boolean {
    const control = this.form.get(key);
    return !!control && control.invalid && (control.touched || control.dirty);
  }
  fieldError(key: string): string {
    const errors = this.form.get(key)?.errors;
    if (errors?.['server']) return 'Revisa el valor de este campo.';
    if (errors?.['required']) return 'Este campo es obligatorio.';
    if (errors?.['maxlength']) return `Máximo ${errors['maxlength'].requiredLength} caracteres.`;
    return 'Introduce un correo electrónico válido.';
  }
  submit(): void {
    if (!this.allowed() || this.saving() || this.sent()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { projectId, username, ...values } = this.form.getRawValue();
    if (projectId && !this.projects().some(project => project.id === projectId)) {
      this.error.set('Selecciona un proyecto disponible.');
      return;
    }
    const normalizedUsername = username.trim().toLowerCase();
    this.saving.set(true);
    this.error.set(null);
    this.api
      .invite({
        ...values,
        ...(normalizedUsername ? { username: normalizedUsername } : {}),
        ...(projectId ? { projectId } : {})
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.saving.set(false);
          if (!this.allowed()) return;
          this.recordResult(response);
        },
        error: error => {
          this.saving.set(false);
          if (this.allowed()) {
            applyValidationErrors(this.form, error);
            this.error.set(invitationError(error.status));
          }
        }
      });
  }
  resend(): void {
    const invitation = this.lastInvitation();
    if (!this.canResend() || this.saving() || !invitation) return;
    this.saving.set(true);
    this.error.set(null);
    this.api
      .resend(invitation.membershipId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.saving.set(false);
          if (this.allowed()) this.recordResult(response);
        },
        error: error => {
          this.saving.set(false);
          if (this.allowed()) this.error.set(invitationError(error.status));
        }
      });
  }

  private recordResult(response: InviteWorkerResponse): void {
    this.sent.set(true);
    this.lastInvitation.set(response);
    if (response.status === 'ACTIVE') {
      this.success.set(
        `${response.email} ya era miembro activo de la empresa. Se asignó al proyecto seleccionado (si no lo estaba).`
      );
      return;
    }
    this.success.set(
      response.emailSent === true
        ? `Invitación registrada para ${response.email}. El sistema aceptó el envío del correo; esto no confirma su entrega. Está pendiente de aceptación. El acceso a proyectos se asigna posteriormente.`
        : response.emailSent === false
          ? 'Invitación registrada, pero el correo no pudo enviarse. La membresía sigue pendiente de aceptación. Puedes reintentar el envío.'
          : 'Invitación registrada. No se pudo confirmar el estado del envío.'
    );
    // emailError may contain provider diagnostics and is never rendered.
  }
}
function notBlank(control: AbstractControl) {
  return typeof control.value === 'string' && control.value.trim() ? null : { required: true };
}
