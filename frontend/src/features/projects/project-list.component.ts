import { CommonModule } from '@angular/common';
import { Component, HostListener, Input, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LucideChevronDown, LucidePlus } from '@lucide/angular';
import { catchError, forkJoin, of } from 'rxjs';
import { watchProjectChanges } from './application/project-changes';
import { RealtimeService } from '@shared/api/realtime.service';
import { Project, ProjectAssignment, ProjectStage } from '@contracts/project';
import { ProjectFormComponent } from './project-form.component';
import { ProjectAssignmentsComponent } from './project-assignments.component';
import { ProjectStagesComponent } from './project-stages.component';
import { ProjectService, projectErrorMessage } from './project.service';
import { AuthService } from '@features/identity';
import { SageAlertService } from '@shared/components/sage-alert.service';

/**
 * Listado de los proyectos de la empresa del usuario autenticado.
 * El backend filtra por tenant a partir del JWT: ADMIN ve todos y MEMBER
 * solo los que tiene asignados.
 */
@Component({
  selector: 'app-project-list',
  standalone: true,
  imports: [
    CommonModule,
    LucideChevronDown,
    LucidePlus,
    ProjectFormComponent,
    ProjectAssignmentsComponent,
    ProjectStagesComponent
  ],
  template: `
    <div class="page-shell projects-page">
      <header class="topbar">
        <div class="topbar-actions">
          @if (!formOpen()) {
            <button class="sage-button sage-button--primary" type="button" (click)="openCreate()">
              <svg lucidePlus [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
              Nuevo proyecto
            </button>
          }
        </div>
      </header>

      @if (formOpen()) {
        <app-project-form [project]="editing()" (saved)="onSaved()" (cancelled)="closeForm()" />
      }

      @if (assigning(); as project) {
        <app-project-assignments
          [projectId]="project.id"
          [projectName]="project.name"
          (closed)="onAssignmentsClosed()"
        />
      }

      @if (stagesOf(); as project) {
        <app-project-stages [projectId]="project.id" [projectName]="project.name" (closed)="onStagesClosed()" />
      }

      @if (!loading() && !stagesLoading() && projects().length > 0) {
        <section class="kpi-grid" aria-label="Indicadores de proyectos">
          <article class="kpi-card">
            <p class="kpi-label">Proyectos Activos</p>
            <p class="kpi-value">{{ activeProjectsCount() }}</p>
            <p class="kpi-caption">Proyectos con estado activo</p>
          </article>
          <article class="kpi-card">
            <p class="kpi-label">Etapas en Progreso</p>
            <p class="kpi-value">{{ stagesInProgressCount() }}</p>
            <p class="kpi-caption">Proyectos activos antes de su etapa final</p>
          </article>
          <article class="kpi-card">
            <p class="kpi-label">Avance Promedio</p>
            <p class="kpi-value">
              @if (averageProgressPercentage() !== null) {
                {{ averageProgressPercentage() }}%
              } @else {
                —
              }
            </p>
            <p class="kpi-caption">Promedio según la etapa actual</p>
          </article>
        </section>
      }

      @if (loading()) {
        <p class="muted">Cargando proyectos…</p>
      } @else if (projects().length === 0) {
        <section class="empty-state">
          <h2 class="panel-title">Aún no hay proyectos</h2>
          <p class="muted">
            @if (isAdmin) {
              Crea el primer proyecto de tu empresa.
            } @else {
              Tu empresa todavía no te ha asignado proyectos.
            }
          </p>
        </section>
      } @else {
        <div class="table-card">
          <table class="data-table">
            <thead>
              <tr>
                <th>Proyecto</th>
                <th>Cliente</th>
                <th>Ubicación</th>
                <th>Estado</th>
                @if (isAdmin) {
                  <th>Asignado a</th>
                }
                <th>Creado</th>
              </tr>
            </thead>
            <tbody>
              @for (project of projects(); track project.id) {
                <tr
                  [class.project-row--selected]="selectedProjectId() === project.id"
                  (click)="onRowClick($event, project)"
                >
                  <td class="cell-strong">
                    <button
                      class="project-cell-button"
                      type="button"
                      [attr.aria-label]="'Ver detalles de ' + project.name"
                      (click)="selectProject(project)"
                    >
                      {{ project.name }}
                    </button>
                  </td>
                  <td>{{ project.clientName || '—' }}</td>
                  <td>{{ project.location || '—' }}</td>
                  <td>
                    <span class="status-badge" [class.status-completed]="projectStatus(project) === 'COMPLETED'">
                      {{ statusLabel(projectStatus(project)) }}
                    </span>
                    @if (stagesFor(project.id).length > 0) {
                      <div class="stage-control">
                        <button
                          class="stage-trigger"
                          type="button"
                          [attr.aria-label]="'Etapa actual: ' + currentStageLabel(project.id)"
                          aria-haspopup="true"
                          (click)="toggleStageOptions($event)"
                        >
                          {{ currentStageLabel(project.id) }}
                          <svg lucideChevronDown [size]="15" [strokeWidth]="1.8" aria-hidden="true"></svg>
                        </button>
                        <div
                          class="stage-options"
                          popover="manual"
                          role="group"
                          [attr.aria-label]="'Etapas de ' + project.name"
                        >
                          @for (stage of stagesFor(project.id); track stage.id) {
                            <button class="stage-option" type="button" (click)="changeStage(project, stage)">
                              {{ stage.order }}. {{ stage.name }}
                            </button>
                          }
                        </div>
                      </div>
                    }
                  </td>
                  @if (isAdmin) {
                    <td>
                      @if (assignmentsLoading()) {
                        <span class="muted">Cargando…</span>
                      } @else if (assignmentsError()) {
                        <span class="muted">No se pudo cargar</span>
                      } @else if (assignmentsFor(project.id).length === 0) {
                        <span class="muted">Sin asignar</span>
                      } @else {
                        <div class="assigned-users" [attr.aria-label]="'Personal asignado a ' + project.name">
                          @for (assignment of assignmentsFor(project.id); track assignment.id) {
                            <span class="assigned-user" [attr.title]="assignment.userEmail ?? undefined">
                              {{ assignment.userFullName ?? 'Usuario' }}
                            </span>
                          }
                        </div>
                      }
                    </td>
                  }
                  <td>{{ project.createdAt | date: 'dd/MM/yyyy' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .stage-control {
        display: inline-flex;
        margin-top: 8px;
      }
      .stage-trigger {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 9px;
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-compact);
        color: var(--sage-text-primary);
        background: var(--sage-surface);
        cursor: pointer;
        font: 500 12px/18px var(--sage-font-meta);
      }
      .stage-options {
        position: fixed;
        z-index: 1000;
        min-width: 180px;
        max-height: min(320px, calc(100vh - 16px));
        overflow-y: visible;
        padding: 6px;
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-compact);
        color: var(--sage-text-primary);
        background: var(--sage-surface);
        box-shadow: 0 4px 12px rgba(32, 31, 35, 0.08);
      }
      .stage-option {
        display: block;
        width: 100%;
        padding: 8px 10px;
        border: 0;
        border-radius: 4px;
        color: inherit;
        background: transparent;
        cursor: pointer;
        font: 500 13px/20px var(--sage-font-display);
        text-align: left;
      }
      .stage-option:hover,
      .stage-option:focus-visible {
        background: var(--sage-surface-accent);
      }
    `
  ]
})
export class ProjectListComponent implements OnInit, OnDestroy {
  private readonly projectsService = inject(ProjectService);
  private readonly realtime = inject(RealtimeService);
  private readonly router = inject(Router);
  private stopWatchingChanges: (() => void) | null = null;
  readonly auth = inject(AuthService);

  @Input() role = '';

  readonly session = this.auth.session;
  readonly projects = signal<Project[]>([]);
  readonly stages = signal<Record<string, ProjectStage[]>>({});
  readonly assignments = signal<Record<string, ProjectAssignment[]>>({});
  readonly stagesLoading = signal(false);
  readonly assignmentsLoading = signal(false);
  readonly assignmentsError = signal(false);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  private readonly alerts = inject(SageAlertService);
  private readonly errorToast = this.alerts.toastOnMessage(this.error, 'error', 'No se pudieron cargar los proyectos');
  private readonly noticeToast = this.alerts.toastOnMessage(this.notice, 'success');
  readonly formOpen = signal(false);
  readonly editing = signal<Project | null>(null);
  readonly assigning = signal<Project | null>(null);
  readonly stagesOf = signal<Project | null>(null);
  readonly selectedProjectId = signal<string | null>(null);

  activeProjectsCount(): number {
    return this.projects().filter(project => this.projectStatus(project) === 'ACTIVE').length;
  }

  stagesInProgressCount(): number {
    return this.projects().filter(project => {
      if (this.projectStatus(project) !== 'ACTIVE') {
        return false;
      }
      const stages = this.stagesFor(project.id);
      const currentIndex = stages.findIndex(stage => stage.id === this.currentStageId(project.id));
      return currentIndex >= 0 && currentIndex < stages.length - 1;
    }).length;
  }

  averageProgressPercentage(): number | null {
    const progressValues = this.projects()
      .filter(project => this.projectStatus(project) === 'ACTIVE')
      .map(project => {
        const stages = this.stagesFor(project.id);
        const currentIndex = stages.findIndex(stage => stage.id === this.currentStageId(project.id));
        return currentIndex >= 0 ? ((currentIndex + 1) / stages.length) * 100 : null;
      })
      .filter((progress): progress is number => progress !== null);

    if (progressValues.length === 0) {
      return null;
    }

    return Math.round(progressValues.reduce((total, progress) => total + progress, 0) / progressValues.length);
  }

  get isAdmin(): boolean {
    return this.role === 'ADMIN';
  }

  /** Al presionar la celda se sustituye el listado por la vista del proyecto. */
  selectProject(project: Project): void {
    this.selectedProjectId.set(project.id);
    void this.router.navigate(['/app/proyecto', this.projectReference(project)]);
  }

  /** Permite URLs como /app/proyecto/proyectoUnivalle. */
  private projectReference(project: Project): string {
    return (
      project.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '') || project.id
    );
  }

  /** La fila es seleccionable, salvo en sus controles interactivos. */
  onRowClick(event: MouseEvent, project: Project): void {
    const target = event.target;
    if (target instanceof Element && target.closest('button, a, input, select, .stage-options, .action-menu')) {
      return;
    }
    this.selectProject(project);
  }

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

  /** Respaldo si el canal SSE no estuvo disponible al volver a la pestaña. */
  @HostListener('window:focus')
  onWindowFocus(): void {
    this.load();
  }

  openCreate(): void {
    this.notice.set(null);
    this.selectedProjectId.set(null);
    this.editing.set(null);
    this.formOpen.set(true);
  }

  openEdit(project: Project): void {
    this.notice.set(null);
    this.selectedProjectId.set(project.id);
    this.editing.set(project);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editing.set(null);
  }

  onSaved(): void {
    const wasEdit = this.editing() !== null;
    this.closeForm();
    this.notice.set(wasEdit ? 'Proyecto actualizado correctamente.' : 'Proyecto creado correctamente.');
    this.load();
  }

  openAssignments(project: Project): void {
    this.selectedProjectId.set(project.id);
    this.assigning.set(project);
  }

  openStages(project: Project): void {
    this.notice.set(null);
    this.selectedProjectId.set(project.id);
    this.stagesOf.set(project);
  }

  /** Al cerrar las etapas, refresca el listado para reflejar altas o cambios. */
  onStagesClosed(): void {
    this.stagesOf.set(null);
    this.loadStages(this.projects());
  }

  onAssignmentsClosed(): void {
    this.assigning.set(null);
    this.loadAssignments(this.projects());
  }

  /** Etapas del proyecto, en el orden definido por el backend. */
  stagesFor(projectId: string): ProjectStage[] {
    return this.stages()[projectId] ?? [];
  }

  assignmentsFor(projectId: string): ProjectAssignment[] {
    return this.assignments()[projectId] ?? [];
  }

  /**
   * Etapa actual del proyecto: la que guardó el backend o, si nunca se cambió,
   * la primera etapa (donde el backend deja todo proyecto nuevo).
   */
  currentStageId(projectId: string): string | null {
    const stages = this.stagesFor(projectId);
    if (stages.length === 0) {
      return null;
    }
    const saved = this.projects().find(project => project.id === projectId)?.currentStageId ?? null;
    return (stages.find(stage => stage.id === saved) ?? stages[0]).id;
  }

  currentStageLabel(projectId: string): string {
    const stage = this.stagesFor(projectId).find(item => item.id === this.currentStageId(projectId));
    return stage ? `${stage.order}. ${stage.name}` : '—';
  }

  projectStatus(project: Project): string {
    if (project.status === 'COMPLETED') {
      return project.status;
    }

    const currentStage = this.stagesFor(project.id).find(stage => stage.id === this.currentStageId(project.id));
    return project.status === 'ACTIVE' && currentStage?.order === 6 ? 'COMPLETED' : project.status;
  }

  toggleStageOptions(event: MouseEvent): void {
    const trigger = event.currentTarget as HTMLButtonElement;
    const options = trigger.nextElementSibling as HTMLElement;
    if (options.matches(':popover-open')) {
      options.hidePopover();
      return;
    }

    options.showPopover();
    this.positionPopover(trigger, options, false);
  }

  toggleActionMenu(event: MouseEvent): void {
    const trigger = event.currentTarget as HTMLButtonElement;
    const menu = trigger.nextElementSibling as HTMLElement;
    if (menu.matches(':popover-open')) {
      menu.hidePopover();
      return;
    }

    menu.showPopover();
    this.positionPopover(trigger, menu, true);
  }

  private positionPopover(trigger: HTMLButtonElement, popover: HTMLElement, alignRight: boolean): void {
    const triggerBounds = trigger.getBoundingClientRect();
    const popoverBounds = popover.getBoundingClientRect();
    const gap = 6;
    const viewportPadding = 8;
    const belowTop = triggerBounds.bottom + gap;
    const fitsBelow = belowTop + popoverBounds.height <= window.innerHeight - viewportPadding;
    const fitsAbove = triggerBounds.top - popoverBounds.height - gap >= viewportPadding;
    const top =
      fitsBelow || !fitsAbove
        ? Math.min(belowTop, window.innerHeight - popoverBounds.height - viewportPadding)
        : triggerBounds.top - popoverBounds.height - gap;
    const preferredLeft = alignRight ? triggerBounds.right - popoverBounds.width : triggerBounds.left;
    const left = Math.min(
      Math.max(viewportPadding, preferredLeft),
      window.innerWidth - popoverBounds.width - viewportPadding
    );

    popover.style.top = `${Math.max(viewportPadding, top)}px`;
    popover.style.left = `${Math.max(viewportPadding, left)}px`;
  }

  @HostListener('document:click', ['$event'])
  closeStageOptionsOnOutsideClick(event: MouseEvent): void {
    if (!(event.target instanceof Element)) {
      return;
    }
    const target = event.target;

    document
      .querySelectorAll<HTMLElement>('.stage-options:popover-open, .action-menu:popover-open')
      .forEach(options => {
        if (!options.parentElement?.contains(target)) {
          options.hidePopover();
        }
      });
  }

  changeStage(project: Project, stage: ProjectStage): void {
    if (!this.stagesFor(project.id).some(item => item.id === stage.id)) {
      return;
    }

    this.error.set(null);
    this.projectsService.selectStage(project.id, stage.id).subscribe({
      next: progress => {
        this.projects.update(items =>
          items.map(item => (item.id === project.id ? { ...item, currentStageId: progress.currentStageId } : item))
        );
        this.notice.set(`"${project.name}" ahora está en la etapa "${stage.name}".`);
      },
      error: err => this.error.set(projectErrorMessage(err))
    });
  }

  async confirmDelete(project: Project): Promise<void> {
    const confirmed = await this.alerts.confirm({
      title: `¿Eliminar el proyecto "${project.name}"?`,
      text: 'Esta acción no se puede deshacer.',
      confirmText: 'Eliminar'
    });
    if (!confirmed) {
      return;
    }

    this.error.set(null);
    this.notice.set(null);
    this.projectsService.delete(project.id).subscribe({
      next: () => {
        if (this.editing()?.id === project.id) {
          this.closeForm();
        }
        if (this.assigning()?.id === project.id) {
          this.assigning.set(null);
        }
        if (this.stagesOf()?.id === project.id) {
          this.stagesOf.set(null);
        }
        if (this.selectedProjectId() === project.id) {
          this.selectedProjectId.set(null);
        }
        this.notice.set('Proyecto eliminado correctamente.');
        this.load();
      },
      error: err => this.error.set(projectErrorMessage(err))
    });
  }

  statusLabel(status: string): string {
    if (status === 'ACTIVE') {
      return 'Activo';
    }
    if (status === 'COMPLETED') {
      return 'Completado';
    }
    return status;
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.projectsService.list().subscribe({
      next: projects => {
        this.projects.set(projects);
        this.loading.set(false);
        this.loadStages(projects);
        this.loadAssignments(projects);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(projectErrorMessage(err));
      }
    });
  }

  /** Carga las etapas de todos los proyectos para poder elegir la actual. */
  private loadStages(projects: Project[]): void {
    if (projects.length === 0) {
      this.stages.set({});
      this.stagesLoading.set(false);
      return;
    }

    this.stagesLoading.set(true);
    forkJoin(
      projects.map(project =>
        this.projectsService.listStages(project.id).pipe(catchError(() => of<ProjectStage[]>([])))
      )
    ).subscribe(stageLists => {
      const byProject: Record<string, ProjectStage[]> = {};
      projects.forEach((project, index) => {
        byProject[project.id] = stageLists[index] ?? [];
      });
      this.stages.set(byProject);
      this.stagesLoading.set(false);
    });
  }

  private loadAssignments(projects: Project[]): void {
    if (!this.isAdmin || projects.length === 0) {
      this.assignments.set({});
      this.assignmentsLoading.set(false);
      this.assignmentsError.set(false);
      return;
    }

    this.assignmentsLoading.set(true);
    this.assignmentsError.set(false);
    forkJoin(projects.map(project => this.projectsService.listAssignments(project.id))).subscribe({
      next: assignmentLists => {
        const byProject: Record<string, ProjectAssignment[]> = {};
        projects.forEach((project, index) => {
          byProject[project.id] = assignmentLists[index] ?? [];
        });
        this.assignments.set(byProject);
        this.assignmentsLoading.set(false);
      },
      error: err => {
        this.assignmentsLoading.set(false);
        this.assignmentsError.set(true);
        this.error.set(projectErrorMessage(err));
      }
    });
  }
}
