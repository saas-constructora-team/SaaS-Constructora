import { passwordPolicy, passwordError } from '@shared/utils/password-policy';
import { applyValidationErrors } from '@shared/api/api-error';
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, map, switchMap, of, catchError, filter, takeUntil, finalize } from 'rxjs';
import { AuthService } from './auth.service';
import { InvitationService } from './invitation.service';
import { InvitationPreview } from './invitation.model';
import { FeedbackAlertComponent } from '@shared/components/feedback-alert.component';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, FeedbackAlertComponent],
  template: `<main class="page-shell">
    <section class="panel invitation-card" aria-labelledby="accept-title">
      <p class="brand">SaaS Constructora</p>
      <h1 id="accept-title" class="page-title">Aceptar invitación</h1>
      @if (loading()) {
        <p role="status">Consultando invitación…</p>
      }
      @if (error(); as message) {
        <app-feedback-alert tone="error" title="No se pudo aceptar la invitación" [message]="message" />
      }
      @if (preview(); as invitation) {
        <dl>
          <dt>Constructora</dt>
          <dd>{{ invitation.companyName }}</dd>
          <dt>Correo invitado</dt>
          <dd>{{ invitation.email }}</dd>
          <dt>Vencimiento</dt>
          <dd>{{ invitation.expiresAt | date: 'medium' }}</dd>
        </dl>
        <form [formGroup]="form" (ngSubmit)="accept()" novalidate [attr.aria-busy]="saving()">
          <fieldset [disabled]="saving() || accepted()">
            <legend>Tu cuenta</legend>
            @if (invitation.requiresPassword) {
              <p class="muted">Esta invitación requiere que definas una contraseña para activar tu cuenta.</p>
              <div class="auth-field">
                <label class="form-label" for="invitation-password">Nueva contraseña</label>
                <input
                  id="invitation-password"
                  class="form-input"
                  type="password"
                  autocomplete="new-password"
                  formControlName="password"
                />
                @if (passwordInvalid()) {
                  <span class="auth-field-error">{{ passwordMessage() }}</span>
                }
              </div>
              <div class="auth-field">
                <label class="form-label" for="invitation-confirm">Confirmar contraseña</label>
                <input
                  id="invitation-confirm"
                  class="form-input"
                  type="password"
                  autocomplete="new-password"
                  formControlName="confirmPassword"
                />
                @if (form.controls.confirmPassword.touched && passwordsDiffer()) {
                  <span class="auth-field-error">Las contraseñas no coinciden.</span>
                }
              </div>
            } @else {
              <p class="muted">
                Ya tienes una cuenta activa. Al aceptar la invitación, se conservará tu acceso actual y se activará tu
                membresía en esta empresa.
              </p>
            }
            @if (auth.session()) {
              <p role="status">
                Hay una sesión abierta. Aceptar abrirá la cuenta invitada en {{ invitation.companyName }} y cambiará la
                sesión activa a esa empresa. Podrás volver a tu empresa anterior desde el selector de empresa en la
                barra superior.
              </p>
              <label class="account-choice"
                ><input type="checkbox" formControlName="switchSession" /> Entiendo que cambiará la sesión
                activa.</label
              >
            }
          </fieldset>
          <button class="btn btn-primary" type="submit" [disabled]="saving() || accepted()">
            {{ saving() ? 'Aceptando…' : 'Aceptar invitación' }}
          </button>
        </form>
      }
      @if (accepted()) {
        <p class="alert alert-success" role="status">Invitación aceptada. Tu membresía está activa.</p>
        <a class="btn btn-ghost" routerLink="/app/proyectos">Ir a mis proyectos</a>
      }
      <p><a class="auth-link" routerLink="/login">Ir al inicio de sesión</a></p>
    </section>
  </main>`,
  styles: [
    `
      .invitation-card {
        max-width: 640px;
        margin: 1rem auto;
      }
      .account-choice {
        display: block;
        margin: 1rem 0;
      }
      fieldset {
        border: 0;
        padding: 0;
        min-width: 0;
      }
      dd {
        margin: 0.25rem 0 1rem;
        overflow-wrap: anywhere;
      }
    `
  ]
})
export class AcceptInvitationComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(InvitationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);
  private token = '';
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly accepted = signal(false);
  readonly preview = signal<InvitationPreview | null>(null);
  readonly error = signal<string | null>(null);
  readonly form = this.fb.nonNullable.group({
    password: ['', [Validators.required, passwordPolicy, Validators.maxLength(100)]],
    confirmPassword: [''],
    switchSession: [false]
  });

  constructor() {
    this.route.queryParamMap
      .pipe(
        map(params => params.get('token')?.trim() ?? ''),
        distinctUntilChanged(),
        switchMap(token => {
          this.token = token;
          this.saving.set(false);
          this.preview.set(null);
          this.error.set(null);
          this.accepted.set(false);
          this.form.reset({ password: '', confirmPassword: '', switchSession: false });
          this.loading.set(!!token);
          if (!token) {
            this.error.set('El enlace no contiene una invitación. Solicita uno nuevo.');
            return of(null);
          }
          return this.api.preview(token).pipe(
            catchError(error => {
              this.error.set(
                error.status === 400
                  ? 'La invitación no es válida, ha vencido o ya fue utilizada. Solicita un nuevo enlace.'
                  : error.status === 0
                    ? 'No se pudo conectar. Inténtalo nuevamente.'
                    : 'La invitación no está disponible. Solicita un nuevo enlace.'
              );
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(preview => {
        this.loading.set(false);
        this.preview.set(preview);
      });
  }
  passwordsDiffer(): boolean {
    return this.form.controls.password.value !== this.form.controls.confirmPassword.value;
  }
  passwordMessage(): string {
    return passwordError(this.form.controls.password);
  }
  passwordInvalid(): boolean {
    const c = this.form.controls.password;
    return c.invalid && c.touched;
  }

  accept(): void {
    const invitation = this.preview();
    if (!this.token || !invitation || this.loading() || this.saving() || this.accepted()) return;
    this.form.markAllAsTouched();
    const values = this.form.getRawValue();
    if (typeof invitation.requiresPassword !== 'boolean') {
      this.error.set('No se pudo verificar la invitación. Abre el enlace nuevamente.');
      return;
    }
    if (invitation.requiresPassword && (this.form.controls.password.invalid || this.passwordsDiffer())) return;
    if (this.auth.session() && !values.switchSession) {
      this.error.set('Confirma el cambio de sesión antes de continuar.');
      return;
    }
    const token = this.token;
    this.saving.set(true);
    this.error.set(null);
    this.auth
      .acceptInvitation({ token, ...(invitation.requiresPassword ? { password: values.password } : {}) })
      .pipe(
        takeUntil(this.route.queryParamMap.pipe(filter(params => (params.get('token')?.trim() ?? '') !== token))),
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.accepted.set(true);
          this.preview.set(null);
          this.form.controls.password.reset();
          this.form.controls.confirmPassword.reset();
          void this.router.navigateByUrl('/app/proyectos', { replaceUrl: true });
        },
        error: error => {
          this.saving.set(false);
          if (this.token !== token) return;
          applyValidationErrors(this.form, error);
          this.error.set(
            error.status === 400
              ? 'Revisa los datos indicados. Si el enlace venció o ya fue utilizado, solicita uno nuevo.'
              : error.status === 0
                ? 'No se pudo conectar. Inténtalo nuevamente.'
                : 'No se pudo aceptar la invitación. Inténtalo de nuevo.'
          );
        }
      });
  }
}
