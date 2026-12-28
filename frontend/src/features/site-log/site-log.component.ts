import { CommonModule } from '@angular/common';
import { Component, effect, HostListener, OnDestroy, inject, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  LucideBookOpen,
  LucideCircleCheck,
  LucideClock,
  LucideImage,
  LucideListChecks,
  LucideMapPin,
  LucidePlus,
  LucideRefreshCw,
  LucideSearch,
  LucideSquarePen,
  LucideTrash2,
  LucideUserRound,
  LucideX
} from '@lucide/angular';
import { AuthService } from '@features/identity';
import { ActiveProjectService } from '@features/projects';
import { watchProjectChanges } from '@features/projects';
import { RealtimeService } from '@shared/api/realtime.service';
import { ProjectAssignment } from '@contracts/project';
import { ProjectService, projectErrorMessage } from '@features/projects';
import { SiteLogEntry, SiteLogRecordRequest, SiteLogStatus, SiteLogType } from './site-log.model';
import { SiteLogService, siteLogErrorMessage } from './site-log.service';
import { SageAlertService } from '@shared/components/sage-alert.service';

@Component({
  selector: 'app-site-log',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    LucideBookOpen,
    LucideCircleCheck,
    LucideClock,
    LucideImage,
    LucideListChecks,
    LucideMapPin,
    LucidePlus,
    LucideRefreshCw,
    LucideSearch,
    LucideSquarePen,
    LucideTrash2,
    LucideUserRound,
    LucideX
  ],
  template: `
    <div class="page-shell site-log-page">
      <header class="topbar">
        <div class="topbar-actions">
          <button
            class="sage-button sage-button--primary"
            type="button"
            [disabled]="!activeProject.projectId()"
            (click)="openForm()"
          >
            <svg lucidePlus [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
            Nueva entrada
          </button>
        </div>
      </header>

      @if (loading()) {
        <p class="log-loading" role="status">Cargando bitácora…</p>
      }

      @if (!activeProject.projectId()) {
        <section class="log-empty" aria-live="polite">
          <span class="log-empty-icon" aria-hidden="true">
            <svg lucideBookOpen [size]="24" [strokeWidth]="1.6"></svg>
          </span>
          <h2>Selecciona un proyecto</h2>
          <p>Elige un proyecto en la barra superior para ver y registrar su bitácora.</p>
        </section>
      } @else {
        <section class="log-toolbar" aria-label="Controles de la bitácora">
          <label class="log-field log-field--search">
            <span class="field-label">Buscar</span>
            <span class="search-wrap">
              <svg lucideSearch [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
              <input
                type="search"
                class="sage-input"
                placeholder="Buscar novedades..."
                [value]="search()"
                (input)="search.set(searchInput($event))"
              />
            </span>
          </label>

          <div class="log-field log-field--filters">
            <span class="field-label">Tipo de registro</span>
            <div class="filter-chips" role="group" aria-label="Filtrar por tipo">
              <button
                type="button"
                class="filter-chip"
                [class.is-active]="typeFilter() === 'TODOS'"
                [attr.aria-pressed]="typeFilter() === 'TODOS'"
                (click)="typeFilter.set('TODOS')"
              >
                Todos
              </button>
              <button
                type="button"
                class="filter-chip"
                [class.is-active]="typeFilter() === 'AVANCE'"
                [attr.aria-pressed]="typeFilter() === 'AVANCE'"
                (click)="typeFilter.set('AVANCE')"
              >
                Avances
              </button>
              <button
                type="button"
                class="filter-chip"
                [class.is-active]="typeFilter() === 'NOVEDAD'"
                [attr.aria-pressed]="typeFilter() === 'NOVEDAD'"
                (click)="typeFilter.set('NOVEDAD')"
              >
                Novedades
              </button>
              <button
                type="button"
                class="filter-chip"
                [class.is-active]="typeFilter() === 'RETRASO'"
                [attr.aria-pressed]="typeFilter() === 'RETRASO'"
                (click)="typeFilter.set('RETRASO')"
              >
                Retrasos
              </button>
            </div>
          </div>
        </section>

        <section class="summary-grid" aria-label="Resumen de actividad">
          <article class="summary-card">
            <span class="summary-icon summary-icon--today" aria-hidden="true">
              <svg lucideListChecks [size]="20" [strokeWidth]="1.8"></svg>
            </span>
            <div class="summary-copy">
              <strong class="summary-value">{{ entriesToday().length }}</strong>
              <span class="summary-label">Entradas hoy</span>
            </div>
          </article>
          <article class="summary-card">
            <span class="summary-icon summary-icon--open" aria-hidden="true">
              <svg lucideClock [size]="20" [strokeWidth]="1.8"></svg>
            </span>
            <div class="summary-copy">
              <strong class="summary-value">{{ openCount() }}</strong>
              <span class="summary-label">Novedades abiertas</span>
            </div>
          </article>
          <article class="summary-card">
            <span class="summary-icon summary-icon--resolved" aria-hidden="true">
              <svg lucideCircleCheck [size]="20" [strokeWidth]="1.8"></svg>
            </span>
            <div class="summary-copy">
              <strong class="summary-value">{{ resolvedCount() }}</strong>
              <span class="summary-label">Resueltos</span>
            </div>
          </article>
        </section>

        @if (formOpen()) {
          <section class="entry-panel" aria-labelledby="entry-form-title">
            <header class="entry-panel-header">
              <div class="entry-panel-copy">
                <p class="entry-kicker">{{ editingId() ? 'Editar registro' : 'Nuevo registro' }}</p>
                <h2 id="entry-form-title">{{ editingId() ? 'Actualizar entrada' : 'Agregar a la bitácora' }}</h2>
              </div>
              <button class="dialog-close" type="button" aria-label="Cerrar formulario" (click)="closeForm()">
                <svg lucideX [size]="20" [strokeWidth]="1.8" aria-hidden="true"></svg>
              </button>
            </header>

            <form [formGroup]="entryForm" (ngSubmit)="saveEntry()">
              <div class="form-grid">
                <label class="form-field">
                  <span class="field-label">Tipo de registro</span>
                  <select class="sage-select" formControlName="type">
                    <option value="AVANCE">Avance</option>
                    <option value="NOVEDAD">Novedad</option>
                    <option value="RETRASO">Retraso</option>
                  </select>
                </label>
                <label class="form-field">
                  <span class="field-label">Estado</span>
                  <select class="sage-select" formControlName="status">
                    <option value="ABIERTO">Abierto</option>
                    <option value="EN_PROCESO">En proceso</option>
                    <option value="RESUELTO">Resuelto</option>
                  </select>
                </label>
                <label class="form-field">
                  <span class="field-label">Fecha y hora</span>
                  <input type="datetime-local" class="sage-input" formControlName="when" />
                </label>
                <label class="form-field">
                  <span class="field-label">Ubicación</span>
                  <input type="text" class="sage-input" formControlName="where" placeholder="Ej. Piso 3 - Torre A" />
                </label>
                <label class="form-field">
                  <span class="field-label">Usuario responsable</span>
                  <select class="sage-select" formControlName="assigneeId">
                    <option value="">Sin asignar</option>
                    @for (assignment of assignments(); track assignment.userId) {
                      <option [value]="assignment.userId">
                        {{ assignment.userFullName || assignment.userEmail || 'Usuario asignado' }}
                      </option>
                    }
                  </select>
                </label>
                <label class="form-field field--wide">
                  <span class="field-label">¿Qué ocurrió?</span>
                  <input
                    type="text"
                    class="sage-input"
                    formControlName="what"
                    placeholder="Describe el avance o la novedad"
                  />
                </label>
                <label class="form-field field--wide">
                  <span class="field-label">¿Cómo se realizó o qué se encontró?</span>
                  <textarea
                    class="sage-input"
                    formControlName="how"
                    rows="3"
                    placeholder="Incluye métodos, detalles técnicos o evidencias"
                  ></textarea>
                </label>
                <label class="form-field field--wide">
                  <span class="field-label">¿Por qué ocurrió?</span>
                  <textarea
                    class="sage-input"
                    formControlName="why"
                    rows="2"
                    placeholder="Causa, contexto o razón"
                  ></textarea>
                </label>
              </div>

              <div class="entry-form-actions">
                <button class="sage-button sage-button--ghost" type="button" (click)="closeForm()">Cancelar</button>
                <button
                  class="sage-button sage-button--primary"
                  type="submit"
                  [disabled]="entryForm.invalid || saving()"
                >
                  Guardar entrada
                </button>
              </div>
            </form>
          </section>
        }

        <section class="log-section" aria-labelledby="log-title">
          <div class="log-heading">
            <div>
              <h2 id="log-title">Actividad reciente</h2>
              <p class="log-count">
                <span class="log-count-pill">{{ filteredEntries().length }}</span>
                registros encontrados
              </p>
            </div>
          </div>

          @if (filteredEntries().length === 0) {
            <div class="log-empty">
              <span class="log-empty-icon" aria-hidden="true">
                <svg lucideBookOpen [size]="24" [strokeWidth]="1.6"></svg>
              </span>
              <h3>No hay registros que mostrar</h3>
              <p>Agrega una entrada para iniciar la trazabilidad de este proyecto.</p>
            </div>
          } @else {
            <div class="timeline">
              @for (entry of filteredEntries(); track entry.id) {
                <article class="timeline-entry" [class]="'tone-' + entry.type.toLowerCase()">
                  <div class="timeline-marker" aria-hidden="true"></div>
                  <div class="timeline-card">
                    <header class="entry-header">
                      <div class="entry-meta">
                        <span class="type-badge">{{ typeLabel(entry.type) }}</span>
                        <span class="entry-date">{{ entry.when | date: 'dd MMM yyyy · HH:mm' }}</span>
                      </div>
                      <span class="status-badge" [class.status-resolved]="entry.status === 'RESUELTO'">
                        <span class="status-dot" aria-hidden="true"></span>
                        {{ statusLabel(entry.status) }}
                      </span>
                    </header>

                    <h3 class="entry-title">{{ entry.what }}</h3>
                    <p class="entry-location">
                      <svg lucideMapPin [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                      {{ entry.where }}
                    </p>
                    <div class="entry-details">
                      <p><span>Cómo</span>{{ entry.how }}</p>
                      @if (entry.why) {
                        <p><span>Por qué</span>{{ entry.why }}</p>
                      }
                    </div>
                    <footer class="entry-footer">
                      @if (entry.assigneeName) {
                        <span class="assignee-chip" [attr.title]="'Responsable: ' + entry.assigneeName">
                          <svg lucideUserRound [size]="14" [strokeWidth]="1.8" aria-hidden="true"></svg>
                          Responsable: {{ entry.assigneeName }}
                        </span>
                      }
                      <div class="entry-footer-actions">
                        @if (entry.photos > 0) {
                          <button
                            type="button"
                            class="photo-count"
                            (click)="notice.set(entry.photos + ' evidencia(s) adjunta(s).')"
                          >
                            <svg lucideImage [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                            {{ entry.photos }}
                          </button>
                        }
                        <div class="entry-actions" aria-label="Acciones de la entrada">
                          <button
                            type="button"
                            class="entry-action"
                            title="Actualizar entrada"
                            aria-label="Actualizar entrada"
                            (click)="refreshEntry(entry)"
                          >
                            <svg lucideRefreshCw [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                          </button>
                          <button
                            type="button"
                            class="entry-action"
                            title="Editar entrada"
                            aria-label="Editar entrada"
                            (click)="editEntry(entry)"
                          >
                            <svg lucideSquarePen [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                          </button>
                          <button
                            type="button"
                            class="entry-action entry-action--danger"
                            title="Eliminar entrada"
                            aria-label="Eliminar entrada"
                            (click)="deleteEntry(entry)"
                          >
                            <svg lucideTrash2 [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                          </button>
                        </div>
                      </div>
                    </footer>
                  </div>
                </article>
              }
            </div>
          }
        </section>
      }
    </div>
  `
})
export class SiteLogComponent implements OnDestroy {
  private readonly projectsService = inject(ProjectService);
  private readonly siteLogService = inject(SiteLogService);
  private readonly auth = inject(AuthService);
  private readonly realtime = inject(RealtimeService);
  readonly activeProject = inject(ActiveProjectService);
  private stopWatchingChanges: (() => void) | null = null;

  readonly search = signal('');
  readonly typeFilter = signal<'TODOS' | SiteLogType>('TODOS');
  readonly formOpen = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  private readonly alerts = inject(SageAlertService);
  private readonly errorToast = this.alerts.toastOnMessage(this.error, 'error', 'Error en la bitácora');
  private readonly noticeToast = this.alerts.toastOnMessage(this.notice, 'success');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly entries = signal<SiteLogEntry[]>([]);
  readonly editingId = signal<string | null>(null);
  readonly assignments = signal<ProjectAssignment[]>([]);

  readonly entryForm = new FormGroup({
    type: new FormControl<SiteLogType>('AVANCE', { nonNullable: true }),
    status: new FormControl<SiteLogStatus>('ABIERTO', { nonNullable: true }),
    when: new FormControl(this.localDateTime(), { nonNullable: true, validators: [Validators.required] }),
    where: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    what: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    how: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    why: new FormControl('', { nonNullable: true }),
    assigneeId: new FormControl('', { nonNullable: true })
  });

  constructor() {
    effect(() => {
      const projectId = this.activeProject.projectId();
      untracked(() => this.applyProject(projectId));
    });
  }

  ngOnDestroy(): void {
    this.stopWatchingChanges?.();
    this.stopWatchingChanges = null;
  }

  /** Carga la bitácora del proyecto activo; vacío = estado sin selección. */
  private applyProject(projectId: string): void {
    this.closeForm();
    this.entryForm.patchValue({ assigneeId: '' });
    this.loadAssignments(projectId, true);
    this.loadEntries(projectId);
    this.subscribeToProject(projectId);
  }

  @HostListener('window:focus')
  onWindowFocus(): void {
    const projectId = this.activeProject.projectId();
    if (projectId) {
      this.loadEntries(projectId);
    }
  }

  private subscribeToProject(projectId: string): void {
    this.stopWatchingChanges?.();
    this.stopWatchingChanges = null;
    if (!projectId) {
      return;
    }
    this.stopWatchingChanges = watchProjectChanges(this.realtime, {
      projectId,
      sections: ['SITE_LOG', 'DOCUMENT'],
      onReload: event => {
        const currentProjectId = this.activeProject.projectId();
        if (!currentProjectId) {
          return;
        }
        this.loadEntries(currentProjectId);
        // En reconexión (sin evento) se resincroniza todo; ante un evento
        // DOCUMENT basta con recargar las entradas.
        if (!event || event.section === 'SITE_LOG') {
          this.loadAssignments(currentProjectId, false);
        }
      }
    });
  }

  openForm(): void {
    this.notice.set(null);
    this.editingId.set(null);
    const session = this.auth.session();
    this.entryForm.reset({
      type: 'AVANCE',
      status: 'ABIERTO',
      when: this.localDateTime(),
      where: '',
      what: '',
      how: '',
      why: '',
      assigneeId: this.assignments().some(item => item.userId === session?.user.id) ? (session?.user.id ?? '') : ''
    });
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
  }

  saveEntry(): void {
    if (this.entryForm.invalid || this.saving()) return;
    const value = this.entryForm.getRawValue();
    const projectId = this.activeProject.projectId();
    if (!projectId) {
      this.error.set('Selecciona un proyecto para guardar la entrada.');
      return;
    }

    const req: SiteLogRecordRequest = {
      type: value.type,
      status: value.status,
      when: value.when,
      where: value.where.trim(),
      what: value.what.trim(),
      how: value.how.trim(),
      why: value.why.trim() || null,
      assigneeId: value.assigneeId || null
    };
    const editingId = this.editingId();
    this.saving.set(true);
    this.error.set(null);
    const request$ = editingId
      ? this.siteLogService.update(projectId, editingId, req)
      : this.siteLogService.create(projectId, req);

    request$.subscribe({
      next: entry => {
        this.saving.set(false);
        this.entries.update(items =>
          editingId ? items.map(item => (item.id === editingId ? entry : item)) : [entry, ...items]
        );
        this.notice.set(
          editingId ? 'Entrada actualizada correctamente.' : 'Entrada agregada correctamente a la bitácora.'
        );
        this.closeForm();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(siteLogErrorMessage(err));
      }
    });
  }

  editEntry(entry: SiteLogEntry): void {
    this.notice.set(null);
    this.error.set(null);
    this.editingId.set(entry.id);
    if (entry.projectId) {
      this.loadAssignments(entry.projectId, false);
    }
    this.entryForm.reset({
      type: entry.type,
      status: entry.status,
      when: entry.when.slice(0, 16),
      where: entry.where,
      what: entry.what,
      how: entry.how,
      why: entry.why ?? '',
      assigneeId: entry.assigneeId ?? ''
    });
    this.formOpen.set(true);
  }

  refreshEntry(entry: SiteLogEntry): void {
    const projectId = entry.projectId || this.activeProject.projectId();
    if (!projectId) return;
    this.notice.set(null);
    this.siteLogService.touch(projectId, entry.id).subscribe({
      next: updated => {
        this.entries.update(items => items.map(item => (item.id === updated.id ? updated : item)));
        this.notice.set('Entrada actualizada con la fecha de modificación.');
      },
      error: err => this.error.set(siteLogErrorMessage(err))
    });
  }

  async deleteEntry(entry: SiteLogEntry): Promise<void> {
    const confirmed = await this.alerts.confirm({
      title: `¿Eliminar la entrada "${entry.what}"?`,
      text: 'Esta acción no se puede deshacer.',
      confirmText: 'Eliminar'
    });
    if (!confirmed) {
      return;
    }
    const projectId = entry.projectId || this.activeProject.projectId();
    if (!projectId) return;
    this.notice.set(null);
    this.siteLogService.remove(projectId, entry.id).subscribe({
      next: () => {
        this.entries.update(items => items.filter(item => item.id !== entry.id));
        if (this.editingId() === entry.id) {
          this.closeForm();
        }
        this.notice.set('Entrada eliminada correctamente.');
      },
      error: err => this.error.set(siteLogErrorMessage(err))
    });
  }

  searchInput(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  filteredEntries(): SiteLogEntry[] {
    const term = this.search().trim().toLowerCase();
    const projectId = this.activeProject.projectId();
    return this.entries().filter(
      entry =>
        (!projectId || entry.projectId === projectId || entry.projectId === '') &&
        (this.typeFilter() === 'TODOS' || entry.type === this.typeFilter()) &&
        (!term || `${entry.what} ${entry.how} ${entry.where} ${entry.why}`.toLowerCase().includes(term))
    );
  }

  entriesToday(): SiteLogEntry[] {
    const today = new Date().toISOString().slice(0, 10);
    return this.filteredEntries().filter(entry => entry.when.startsWith(today));
  }

  openCount(): number {
    return this.filteredEntries().filter(entry => entry.status !== 'RESUELTO').length;
  }

  resolvedCount(): number {
    return this.filteredEntries().filter(entry => entry.status === 'RESUELTO').length;
  }

  typeLabel(type: SiteLogType): string {
    return type === 'AVANCE' ? 'Avance' : type === 'NOVEDAD' ? 'Novedad' : 'Retraso';
  }

  statusLabel(status: SiteLogStatus): string {
    return status === 'ABIERTO' ? 'Abierto' : status === 'EN_PROCESO' ? 'En proceso' : 'Resuelto';
  }

  initials(name: string): string {
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase();
  }

  private loadAssignments(projectId: string, setCurrentUserAsDefault: boolean): void {
    if (!projectId) {
      this.assignments.set([]);
      return;
    }
    this.projectsService.listAssignments(projectId).subscribe({
      next: assignments => {
        const session = this.auth.session();
        const merged = [...assignments];
        if (session && !merged.some(item => item.userId === session.user.id)) {
          merged.push({
            id: `session-${session.user.id}`,
            projectId,
            userId: session.user.id,
            userFullName: session.user.fullName,
            userEmail: session.user.email,
            userRole: session.user.role,
            assignedAt: new Date().toISOString()
          });
        }
        this.assignments.set(merged);
        if (setCurrentUserAsDefault) {
          this.entryForm.patchValue({
            assigneeId: merged.some(item => item.userId === session?.user.id) ? (session?.user.id ?? '') : ''
          });
        }
      },
      error: err => {
        const session = this.auth.session();
        if (session) {
          this.assignments.set([
            {
              id: `session-${session.user.id}`,
              projectId,
              userId: session.user.id,
              userFullName: session.user.fullName,
              userEmail: session.user.email,
              userRole: session.user.role,
              assignedAt: new Date().toISOString()
            }
          ]);
          if (setCurrentUserAsDefault) {
            this.entryForm.patchValue({ assigneeId: session.user.id });
          }
        } else {
          this.assignments.set([]);
        }
        if (err.status !== 403) {
          this.error.set(projectErrorMessage(err));
        }
      }
    });
  }

  private loadEntries(projectId: string): void {
    if (!projectId) {
      this.entries.set([]);
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.siteLogService.list(projectId).subscribe({
      next: entries => {
        this.loading.set(false);
        this.entries.set(entries);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(siteLogErrorMessage(err));
      }
    });
  }

  private localDateTime(): string {
    const now = new Date();
    const offset = now.getTimezoneOffset();
    return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 16);
  }
}
