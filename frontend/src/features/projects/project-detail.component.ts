import { AssignmentDetailsComponent } from './assignment-details.component';
import { CommonModule } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideArrowLeft, LucidePalette, LucideSquarePen, LucideUsers } from '@lucide/angular';
import { AuthService } from '@features/identity';
import { watchProjectChanges } from './application/project-changes';
import { RealtimeService } from '@shared/api/realtime.service';
import { ProjectAssignmentsComponent } from './project-assignments.component';
import { Project, ProjectAssignment, ProjectStage } from '@contracts/project';
import { ProjectFormComponent } from './project-form.component';
import { ProjectService, projectErrorMessage } from './project.service';
import { ProjectStagesComponent } from './project-stages.component';
import { stageColorToken as resolveStageColorToken } from './stage-colors';
import { SageAlertService } from '@shared/components/sage-alert.service';

/**
 * Vista de un proyecto: sustituye al listado dentro del dashboard y muestra
 * su información, el personal asignado y sus etapas. Los formularios se
 * montan en el mismo apartado, sin ventana modal.
 */
@Component({
  selector: 'app-project-detail',
  standalone: true,
  imports: [
    CommonModule,
    AssignmentDetailsComponent,
    LucideArrowLeft,
    LucidePalette,
    LucideSquarePen,
    LucideUsers,
    ProjectFormComponent,
    ProjectAssignmentsComponent,
    ProjectStagesComponent
  ],
  template: `
    <div class="page-shell projects-page project-detail-page">
      <header class="topbar">
        <button class="sage-button sage-button--ghost" type="button" (click)="back()">
          <svg lucideArrowLeft [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
          Volver a proyectos
        </button>
        @if (project(); as project) {
          <button class="sage-button sage-button--ghost" type="button" (click)="openInventory(project.id)">
            Inventario
          </button>
        }
      </header>

      @if (loading()) {
        <p class="muted" role="status">Cargando proyecto…</p>
      } @else if (project(); as project) {
        <section class="sage-panel detail-summary" aria-label="Información del proyecto">
          <header class="panel-header">
            <div>
              <p class="project-detail-caption">Proyecto seleccionado</p>
              <h2 class="panel-title">{{ project.name }}</h2>
              <p class="panel-subtitle">{{ statusLabel(project.status) }} · Etapa actual: {{ currentStageLabel() }}</p>
            </div>
            @if (!editingInfo()) {
              <button class="sage-button sage-button--ghost" type="button" (click)="editingInfo.set(true)">
                <svg lucideSquarePen [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
                Editar información
              </button>
            }
          </header>

          @if (editingInfo()) {
            <app-project-form [project]="project" (saved)="onSaved()" (cancelled)="editingInfo.set(false)" />
          } @else {
            <dl class="detail-grid">
              <div class="detail-field">
                <dt class="field-label">Cliente</dt>
                <dd class="detail-value">{{ textOrDash(project.clientName) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Ubicación</dt>
                <dd class="detail-value">{{ textOrDash(project.location) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Tipo de proyecto</dt>
                <dd class="detail-value">{{ projectTypeLabel(project.projectType) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Uso del inmueble</dt>
                <dd class="detail-value">{{ projectTypeLabel(project.propertyUse) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Área estimada</dt>
                <dd class="detail-value">{{ numberOrDash(project.estimatedArea) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Ocupantes</dt>
                <dd class="detail-value">{{ numberOrDash(project.occupantCount) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Presupuesto</dt>
                <dd class="detail-value">{{ budgetLabel(project.estimatedBudgetThousands) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Propiedad del lote</dt>
                <dd class="detail-value">{{ ownershipLabel(project.lotOwnership) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Inicio estimado</dt>
                <dd class="detail-value">{{ dateLabel(project.estimatedStartDate) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Entrega estimada</dt>
                <dd class="detail-value">{{ dateLabel(project.estimatedDeliveryDate) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Escrituras</dt>
                <dd class="detail-value">{{ yesNo(project.hasDeeds) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Levantamiento topográfico</dt>
                <dd class="detail-value">{{ yesNo(project.hasTopographicSurvey) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Planos previos</dt>
                <dd class="detail-value">{{ yesNo(project.hasPreviousPlans) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Fotografías del sitio</dt>
                <dd class="detail-value">{{ yesNo(project.hasSitePhotos) }}</dd>
              </div>
              <div class="detail-field field--wide">
                <dt class="field-label">Espacios requeridos</dt>
                <dd class="detail-value">{{ textOrDash(project.requiredSpaces) }}</dd>
              </div>
              <div class="detail-field field--wide">
                <dt class="field-label">Referencias de estilo</dt>
                <dd class="detail-value">{{ textOrDash(project.styleReferences) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Correo de contacto</dt>
                <dd class="detail-value">{{ textOrDash(project.contactEmail) }}</dd>
              </div>
              <div class="detail-field">
                <dt class="field-label">Teléfono de contacto</dt>
                <dd class="detail-value">{{ textOrDash(project.contactPhone) }}</dd>
              </div>
            </dl>
          }
        </section>

        <section class="sage-panel" aria-label="Personas asignadas al proyecto">
          <header class="panel-header">
            <div>
              <h2 class="panel-title">Personas asignadas</h2>
              <p class="panel-subtitle">Personal vinculado a {{ project.name }}.</p>
            </div>
            @if (isAdmin() && !editingUsers()) {
              <button class="sage-button sage-button--ghost" type="button" (click)="editingUsers.set(true)">
                <svg lucideUsers [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
                Editar usuarios
              </button>
            }
          </header>

          @if (editingUsers()) {
            <app-project-assignments [projectId]="project.id" [projectName]="project.name" (closed)="finishUsers()" />
          } @else if (assignments().length === 0) {
            <p class="muted">Este proyecto todavía no tiene usuarios asignados.</p>
          } @else {
            <ul class="detail-list">
              @for (assignment of assignments(); track assignment.id) {
                <li class="detail-list-item">
                  <div>
                    <button
                      class="detail-item-title detail-person-button"
                      type="button"
                      (click)="showAssignment(assignment, $event)"
                    >
                      {{ assignment.userFullName ?? 'Usuario' }}
                    </button>
                    <p class="detail-item-meta">
                      {{ assignment.userEmail ?? '—' }} · Rol: {{ assignment.userRole ?? '—' }}
                    </p>
                  </div>
                </li>
              }
            </ul>
          }
        </section>

        <section class="sage-panel" aria-label="Etapas del proyecto">
          <header class="panel-header">
            <div>
              <h2 class="panel-title">Etapas del proyecto</h2>
              <p class="panel-subtitle">Los colores coinciden con el tablero Kanban.</p>
            </div>
            @if (!editingStages()) {
              <button class="sage-button sage-button--ghost" type="button" (click)="editingStages.set(true)">
                <svg lucidePalette [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
                Editar etapas
              </button>
            }
          </header>

          @if (editingStages()) {
            <app-project-stages [projectId]="project.id" [projectName]="project.name" (closed)="finishStages()" />
          } @else if (stages().length === 0) {
            <p class="muted">Este proyecto todavía no tiene etapas.</p>
          } @else {
            <ol class="detail-stage-list">
              @for (stage of stages(); track stage.id) {
                <li
                  class="detail-stage-item"
                  [class.detail-stage-item--current]="stage.id === project.currentStageId"
                  [style.--stage-color]="'var(' + stageColorToken(stage.color) + ')'"
                >
                  <span class="stage-color-dot" aria-hidden="true"></span>
                  <span class="detail-stage-order">{{ stage.order }}</span>
                  <span class="detail-stage-name">{{ stage.name }}</span>
                  @if (stage.id === project.currentStageId) {
                    <span class="status-badge">Etapa actual</span>
                  }
                </li>
              }
            </ol>
          }
        </section>
      } @else {
        <section class="empty-state">
          <h2 class="panel-title">No se encontró el proyecto</h2>
          <p class="muted">Puede que haya sido eliminado o que no tengas acceso a él.</p>
          <button class="sage-button sage-button--primary" type="button" (click)="back()">Volver a proyectos</button>
        </section>
      }
    </div>

    @if (selectedAssignment(); as assignment) {
      <app-assignment-details
        [assignment]="assignment"
        [returnFocusTo]="assignmentTrigger"
        (closed)="selectedAssignment.set(null)"
      />
    }
  `,
  styles: [
    `
      .detail-person-button {
        border: 0;
        padding: 0;
        background: transparent;
        color: inherit;
        text-align: left;
        cursor: pointer;
      }
      .detail-person-button:hover {
        text-decoration: underline;
      }
      .detail-person-button:focus-visible {
        outline: 2px solid var(--sage-accent);
      }
    `
  ]
})
export class ProjectDetailComponent implements OnInit, OnDestroy {
  readonly selectedAssignment = signal<ProjectAssignment | null>(null);
  assignmentTrigger: HTMLElement | null = null;
  showAssignment(assignment: ProjectAssignment, event: Event): void {
    this.assignmentTrigger = event.currentTarget as HTMLElement;
    this.selectedAssignment.set(assignment);
  }

  private readonly projectsService = inject(ProjectService);
  private readonly realtime = inject(RealtimeService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private stopWatchingChanges: (() => void) | null = null;

  readonly project = signal<Project | null>(null);
  readonly stages = signal<ProjectStage[]>([]);
  readonly assignments = signal<ProjectAssignment[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  private readonly alerts = inject(SageAlertService);
  private readonly errorToast = this.alerts.toastOnMessage(this.error, 'error', 'No se pudo cargar el proyecto');
  private readonly noticeToast = this.alerts.toastOnMessage(this.notice, 'success');
  readonly editingInfo = signal(false);
  readonly editingUsers = signal(false);
  readonly editingStages = signal(false);
  readonly isAdmin = computed(() => this.auth.session()?.user.role === 'ADMIN');

  ngOnInit(): void {
    this.load();
    this.stopWatchingChanges = watchProjectChanges(this.realtime, {
      excludeSections: ['SITE_LOG', 'DOCUMENT'],
      onReload: () => this.load()
    });
  }

  ngOnDestroy(): void {
    this.stopWatchingChanges?.();
    this.stopWatchingChanges = null;
  }

  @HostListener('window:focus')
  onWindowFocus(): void {
    this.load();
  }

  back(): void {
    void this.router.navigate(['/app/proyectos']);
  }

  openInventory(projectId: string): void {
    void this.router.navigate(['/app/proyecto', projectId, 'inventario']);
  }

  onSaved(): void {
    this.editingInfo.set(false);
    this.notice.set('Proyecto actualizado correctamente.');
    this.load();
  }

  finishUsers(): void {
    this.editingUsers.set(false);
    this.loadAssignments();
  }

  finishStages(): void {
    this.editingStages.set(false);
    this.loadStages();
  }

  stageColorToken(color: ProjectStage['color']): string {
    return resolveStageColorToken(color);
  }

  currentStageLabel(): string {
    return this.stages().find(stage => stage.id === this.project()?.currentStageId)?.name ?? '—';
  }

  textOrDash(value: string | null): string {
    return value?.trim() ? value : '—';
  }

  numberOrDash(value: number | null): string {
    return value === null ? '—' : String(value);
  }

  dateLabel(value: string | null): string {
    if (!value) {
      return '—';
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('es-CO').format(date);
  }

  yesNo(value: boolean): string {
    return value ? 'Sí' : 'No';
  }

  statusLabel(status: string): string {
    return status === 'ACTIVE' ? 'Activo' : status === 'COMPLETED' ? 'Completado' : status;
  }

  projectTypeLabel(type: Project['projectType']): string {
    switch (type) {
      case 'RESIDENTIAL':
        return 'Residencial';
      case 'COMMERCIAL':
        return 'Comercial';
      case 'INDUSTRIAL':
        return 'Industrial';
      case 'MIXED':
        return 'Mixto';
      default:
        return '—';
    }
  }

  budgetLabel(value: Project['estimatedBudgetThousands']): string {
    if (value === null) {
      return '—';
    }
    const amount = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(value);
    return `${amount} miles de pesos`;
  }

  ownershipLabel(ownership: Project['lotOwnership']): string {
    switch (ownership) {
      case 'OWNED':
        return 'Propio';
      case 'IN_PURCHASE':
        return 'En compra';
      case 'RENTED':
        return 'Arrendado';
      default:
        return '—';
    }
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.projectsService.list().subscribe({
      next: projects => {
        const reference = this.reference();
        const found =
          projects.find(item => item.id === reference) ??
          projects.find(item => this.compact(item.name) === this.compact(reference)) ??
          null;
        this.project.set(found);
        this.loading.set(false);
        if (found) {
          this.loadStages(found.id);
          this.loadAssignments(found.id);
        }
      },
      error: err => {
        this.loading.set(false);
        this.error.set(projectErrorMessage(err));
      }
    });
  }

  private loadStages(projectId = this.project()?.id): void {
    if (!projectId) {
      this.stages.set([]);
      return;
    }
    this.projectsService.listStages(projectId).subscribe({
      next: stages => this.stages.set(stages),
      error: err => this.error.set(projectErrorMessage(err))
    });
  }

  private loadAssignments(projectId = this.project()?.id): void {
    if (!projectId) {
      this.assignments.set([]);
      return;
    }
    this.projectsService.listAssignments(projectId).subscribe({
      next: assignments => this.assignments.set(assignments),
      error: err => this.error.set(projectErrorMessage(err))
    });
  }

  private reference(): string {
    return this.route.snapshot.paramMap.get('projectRef') ?? '';
  }

  private compact(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }
}
