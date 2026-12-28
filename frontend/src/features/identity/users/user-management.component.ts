import { CommonModule } from '@angular/common';
import { CdkMenuModule } from '@angular/cdk/menu';
import { FormsModule } from '@angular/forms';
import {
  LucideCheck,
  LucideChevronDown,
  LucideFolder,
  LucideSearch,
  LucideShieldCheck,
  LucideUserPlus,
  LucideX
} from '@lucide/angular';
import { Component, Input, inject, OnInit, signal, computed, DestroyRef } from '@angular/core';
import { Project, ProjectAssignment } from '@contracts/project';
import { ProjectService } from '@features/projects';
import { UserDirectoryRecord } from './user.model';
import { InviteWorkerFormComponent } from './invite-worker-form.component';
import { UserService } from './user.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { PermissionService } from '../application/permission.service';
import { LoginResponse } from '@contracts/session';
import { AuthService } from '../auth/auth.service';
import { ActiveProjectService } from '@features/projects';
import { SageAlertService } from '@shared/components/sage-alert.service';

type PermissionAction =
  | 'promote'
  | 'demote'
  | 'grantPersonnel'
  | 'revokePersonnel'
  | 'grantAssignmentCandidates'
  | 'revokeAssignmentCandidates'
  | 'grantTaskCreation'
  | 'revokeTaskCreation'
  | 'grantSiteLog'
  | 'revokeSiteLog';

type BooleanPermissionField =
  'canCreatePersonnel' | 'canViewAssignmentCandidates' | 'canCreateTasks' | 'canManageSiteLog';

interface PermissionOption {
  action: PermissionAction;
  label: string;
  enabled: boolean;
  granted: boolean;
}

const BOOLEAN_PERMISSIONS: Record<string, BooleanPermissionField> = {
  grantPersonnel: 'canCreatePersonnel',
  revokePersonnel: 'canCreatePersonnel',
  grantAssignmentCandidates: 'canViewAssignmentCandidates',
  revokeAssignmentCandidates: 'canViewAssignmentCandidates',
  grantTaskCreation: 'canCreateTasks',
  revokeTaskCreation: 'canCreateTasks',
  grantSiteLog: 'canManageSiteLog',
  revokeSiteLog: 'canManageSiteLog'
};

function normalize(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CdkMenuModule,
    InviteWorkerFormComponent,
    LucideUserPlus,
    LucideSearch,
    LucideChevronDown,
    LucideX,
    LucideShieldCheck,
    LucideCheck,
    LucideFolder
  ],
  templateUrl: './user-management.component.html',
  styles: [
    `
      :host {
        display: block;
      }

      .topbar-copy {
        min-width: 0;
      }
      .user-chip {
        display: inline-flex;
        align-items: center;
        padding: 6px 14px;
        border-radius: var(--sage-radius-pill);
        color: var(--sage-accent-strong);
        background: var(--sage-accent-soft);
        font: 500 12px/20px var(--sage-font-meta);
        letter-spacing: 0;
      }
      .sage-button svg {
        flex: 0 0 auto;
      }

      .alert {
        margin: 0;
      }
      .alert-success {
        border: 1px solid var(--sage-chart-sage);
        color: var(--sage-status-positive);
        background: var(--sage-accent-soft);
      }

      .info-card {
        box-sizing: border-box;
        width: 100%;
        padding: 28px;
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-card);
        background: var(--sage-surface);
      }
      .table-card {
        padding: 0;
        overflow-x: auto;
      }
      .empty-state {
        padding: 48px 28px;
        text-align: center;
      }
      .state-panel {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        padding: 48px 28px;
        text-align: center;
      }
      .state-spinner {
        width: 24px;
        height: 24px;
        border: 2px solid var(--sage-separator);
        border-top-color: var(--sage-accent);
        border-radius: 50%;
        animation: sage-spin 800ms linear infinite;
      }
      @keyframes sage-spin {
        to {
          transform: rotate(360deg);
        }
      }
      .card-title {
        margin: 0 0 8px;
        color: var(--sage-text-primary);
        font: 500 20px/1.4 var(--sage-font-display);
        letter-spacing: 0;
      }
      .save-indicator {
        align-self: flex-start;
        padding: 6px 12px;
        border-radius: var(--sage-radius-compact);
        background: var(--sage-tooltip);
        font: 500 12px/20px var(--sage-font-meta);
      }

      .directory-toolbar {
        align-items: flex-end;
      }
      .project-filter {
        min-width: 220px;
        max-width: 280px;
      }
      .toolbar-summary {
        display: flex;
        flex: 0 0 auto;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        margin-left: auto;
      }
      .result-count {
        color: var(--sage-text-secondary);
        font: 500 14px/24px var(--sage-font-display);
        font-variant-numeric: tabular-nums;
      }
      .toolbar-summary .sage-button {
        min-height: 40px;
        padding: 0 16px;
      }
      .project-context-note {
        color: var(--sage-text-secondary);
        font: 500 12px/20px var(--sage-font-meta);
      }

      .data-table {
        width: 100%;
        min-width: 1040px;
        border-collapse: collapse;
      }
      .data-table th {
        padding: 16px 20px;
        border-bottom: 1px solid var(--sage-separator);
        color: var(--sage-text-secondary);
        background: var(--sage-accent-soft);
        font: 500 12px/20px var(--sage-font-meta);
        letter-spacing: 0;
        text-align: left;
        text-transform: uppercase;
        white-space: nowrap;
      }
      .data-table td {
        padding: 16px 20px;
        border-bottom: 1px solid var(--sage-separator);
        color: var(--sage-text-primary);
        font: 500 14px/24px var(--sage-font-display);
        letter-spacing: 0;
        vertical-align: middle;
      }
      .data-table tbody tr:last-child td {
        border-bottom: 0;
      }
      .data-table tbody tr {
        transition: background-color 160ms ease;
      }
      .data-table tbody tr:hover {
        background: var(--sage-surface-accent);
      }
      .user-row {
        cursor: pointer;
      }
      .user-row.is-selected {
        background: var(--sage-surface-accent);
      }
      .user-row:focus-visible {
        outline: 2px solid var(--sage-accent);
        outline-offset: -2px;
      }
      .cell-strong {
        font-weight: 600;
      }
      .user-cell {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }
      .user-avatar {
        display: grid;
        width: 32px;
        height: 32px;
        flex: 0 0 32px;
        place-items: center;
        border-radius: 50%;
        color: var(--sage-accent-strong);
        background: var(--sage-accent-soft);
        font: 600 12px/1 var(--sage-font-numeric);
      }
      .user-handle,
      .user-id {
        display: block;
        color: var(--sage-text-secondary);
        font: 500 12px/18px var(--sage-font-meta);
        letter-spacing: 0;
      }
      .user-id {
        font-variant-numeric: tabular-nums;
      }
      .user-email {
        color: var(--sage-text-secondary);
      }
      .cell-note {
        margin-top: 4px;
        font-size: 12px;
        line-height: 20px;
      }

      .role-badge {
        display: inline-flex;
        align-items: center;
        padding: 4px 12px;
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-pill);
        color: var(--sage-text-secondary);
        background: var(--sage-surface-warm);
        font: 500 12px/20px var(--sage-font-numeric);
        letter-spacing: 0.005em;
        text-transform: uppercase;
        white-space: nowrap;
      }
      .role-badge.admin {
        border-color: var(--sage-chart-sage);
        color: var(--sage-accent-strong);
        background: var(--sage-accent-soft);
      }
      .role-badge.member {
        border-color: var(--sage-chart-tosca);
        color: var(--sage-text-chart);
        background: var(--sage-tooltip);
      }

      .status-active,
      .status-inactive {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font: 500 14px/1.4 var(--sage-font-display);
        white-space: nowrap;
      }
      .status-active {
        color: var(--sage-status-positive);
      }
      .status-inactive {
        color: var(--sage-status-negative);
      }
      .status-active::before,
      .status-inactive::before {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: currentColor;
        content: '';
      }

      .project-list {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        max-width: 280px;
      }
      button.project-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin: 0;
        padding: 3px 10px;
        border: 0;
        cursor: pointer;
        transition:
          background-color 160ms ease,
          color 160ms ease;
      }
      button.project-chip:hover:not(:disabled) {
        color: var(--sage-text-primary);
        background: var(--sage-chart-sage);
      }
      button.project-chip:focus-visible {
        outline: 2px solid var(--sage-accent);
        outline-offset: 2px;
      }

      .permission-tag {
        display: inline-flex;
        align-items: center;
        padding: 4px 10px;
        border-radius: var(--sage-radius-compact);
        color: var(--sage-text-secondary);
        background: var(--sage-surface-warm);
        font: 500 12px/20px var(--sage-font-meta);
        white-space: nowrap;
      }
      .user-permission-actions {
        min-width: 220px;
      }
      .permission-trigger {
        display: flex;
        width: 100%;
        min-height: 40px;
        align-items: center;
        gap: 8px;
        padding: 6px 12px;
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-compact);
        color: var(--sage-text-primary);
        background: var(--sage-surface);
        font: 500 13px/20px var(--sage-font-display);
        text-align: left;
        cursor: pointer;
        transition:
          background-color 160ms ease,
          border-color 160ms ease;
      }
      .permission-trigger:hover:not(:disabled) {
        border-color: var(--sage-accent);
        background: var(--sage-accent-soft);
      }
      .permission-trigger:focus-visible {
        outline: 2px solid var(--sage-accent);
        outline-offset: 2px;
      }
      .permission-trigger:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      .permission-trigger__label {
        flex: 1 1 auto;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .permission-trigger svg {
        flex: 0 0 auto;
        color: var(--sage-text-secondary);
      }

      .permission-menu {
        box-sizing: border-box;
        min-width: 268px;
        padding: 8px;
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-compact);
        background: var(--sage-surface);
        box-shadow: 0 4px 12px rgba(32, 31, 35, 0.08);
      }
      .permission-menu__item {
        display: flex;
        width: 100%;
        min-height: 40px;
        align-items: center;
        gap: 10px;
        padding: 8px 12px;
        border: 0;
        border-radius: var(--sage-radius-compact);
        color: var(--sage-text-primary);
        background: transparent;
        font: 500 14px/1.4 var(--sage-font-display);
        text-align: left;
        cursor: pointer;
        transition: background-color 160ms ease;
      }
      .permission-menu__item:hover:not(:disabled),
      .permission-menu__item:focus-visible {
        background: var(--sage-accent-soft);
        outline: none;
      }
      .permission-menu__item:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .permission-menu__item svg {
        flex: 0 0 auto;
        color: transparent;
      }
      .permission-menu__check--active {
        color: var(--sage-accent-strong) !important;
      }

      .user-detail-card {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .user-detail-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }
      .detail-eyebrow {
        margin: 0 0 4px;
        color: var(--sage-text-secondary);
        font: 500 12px/20px var(--sage-font-meta);
        text-transform: uppercase;
      }
      .user-detail-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 16px;
      }
      .detail-item {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
      }
      .detail-item--project {
        grid-column: span 2;
      }
      .project-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin: 0;
        padding: 3px 10px;
        border-radius: var(--sage-radius-pill);
        color: var(--sage-accent-strong);
        background: var(--sage-accent-soft);
        font: 500 12px/20px var(--sage-font-meta);
      }

      @media (max-width: 900px) {
        .data-table {
          min-width: 860px;
        }
      }
      @media (max-width: 720px) {
        .user-chip {
          display: none;
        }
        .info-card {
          padding: 20px;
        }
        .table-card {
          padding: 0;
        }
        .project-filter {
          max-width: none;
        }
        .toolbar-summary {
          margin-left: 0;
        }
        .permission-trigger__label {
          max-width: 160px;
        }
      }
    `
  ]
})
export class UserManagementComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly projectService = inject(ProjectService);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  readonly permissions = inject(PermissionService);
  readonly activeProject = inject(ActiveProjectService);
  private readonly snapshot = signal<{ session: LoginResponse; users: UserDirectoryRecord[] } | null>(null);
  private readonly blockedSession = signal<LoginResponse | null>(null);
  readonly users = computed(() => {
    const data = this.snapshot();
    return data?.session === this.auth.session() ? data!.users : [];
  });
  readonly canViewUsers = computed(
    () => this.permissions.capabilities().administerUsers === 'granted' && this.blockedSession() !== this.auth.session()
  );
  readonly canManagePermissions = computed(
    () => this.canViewUsers() && this.permissions.capabilities().managePermissions === 'granted'
  );

  readonly projects = signal<Project[]>([]);
  readonly assignments = signal<ProjectAssignment[]>([]);
  readonly searchQuery = signal('');
  readonly selectedUserId = signal<string | null>(null);

  private readonly projectsById = computed(() => new Map(this.projects().map(project => [project.id, project])));
  readonly projectsByUser = computed(() => {
    const index = new Map<string, Project[]>();
    const projects = this.projectsById();
    for (const assignment of this.assignments()) {
      const project = projects.get(assignment.projectId);
      if (!project) continue;
      const assigned = index.get(assignment.userId) ?? [];
      if (!assigned.some(item => item.id === project.id)) assigned.push(project);
      index.set(assignment.userId, assigned);
    }
    return index;
  });
  readonly activeProjectId = computed(() => this.activeProject.projectId());
  readonly hasActiveFilters = computed(() => !!normalize(this.searchQuery()));
  readonly filteredUsers = computed(() => {
    const query = normalize(this.searchQuery());
    const activeProjectId = this.activeProjectId();
    const byUser = this.projectsByUser();
    if (!activeProjectId) return [];
    return this.users().filter(user => {
      const assigned = byUser.get(user.id) ?? [];
      if (!assigned.some(project => project.id === activeProjectId)) return false;
      return !query || this.searchableText(user, assigned).includes(query);
    });
  });
  readonly selectedUser = computed(() => {
    const id = this.selectedUserId();
    if (!id) return null;
    return this.filteredUsers().find(user => user.id === id) ?? this.users().find(user => user.id === id) ?? null;
  });

  readonly showInvitation = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  private readonly alerts = inject(SageAlertService);
  private readonly errorToast = this.alerts.toastOnMessage(this.error, 'error', 'Error en la gestión de usuarios');
  private readonly noticeToast = this.alerts.toastOnMessage(this.notice, 'success');
  @Input() role = '';

  get session() {
    return this.auth.session();
  }

  ngOnInit(): void {
    this.loadUsers();
    this.loadProjects();
  }

  getRoleClass(role: string): string {
    return role.toLowerCase();
  }

  initials(fullName: string): string {
    return fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase();
  }

  projectsForUser(userId: string): Project[] {
    return this.projectsByUser().get(userId) ?? [];
  }

  selectUser(user: UserDirectoryRecord): void {
    this.selectedUserId.update(current => (current === user.id ? null : user.id));
  }

  closeUserDetail(): void {
    this.selectedUserId.set(null);
  }

  isSelected(user: UserDirectoryRecord): boolean {
    return this.selectedUserId() === user.id;
  }

  onUserProjectChange(user: UserDirectoryRecord, event: Event): void {
    const nextProjectId = (event.target as HTMLSelectElement).value;
    const session = this.auth.session();
    if (!session || !this.canViewUsers() || this.saving()) return;
    const currentProjectId = this.activeProjectId();
    if (!currentProjectId) return;
    if (nextProjectId === currentProjectId) return;

    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);

    const unassign$ = this.projectService
      .unassign(currentProjectId, user.id)
      .pipe(catchError((error: HttpErrorResponse) => (error.status === 404 ? of(void 0) : throwError(() => error))));
    const assign$ = nextProjectId
      ? this.projectService.assign(nextProjectId, user.id).pipe(map(() => void 0))
      : of(void 0);

    unassign$
      .pipe(
        switchMap(() => assign$),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          if (this.auth.session() !== session) return;
          const withoutCurrent = this.assignments().filter(
            a => !(a.projectId === currentProjectId && a.userId === user.id)
          );
          const updated = nextProjectId
            ? [...withoutCurrent, { projectId: nextProjectId, userId: user.id } as ProjectAssignment]
            : withoutCurrent;
          this.assignments.set(updated);
          const projectName = nextProjectId
            ? (this.projectsById().get(nextProjectId)?.name ?? 'el proyecto seleccionado')
            : null;
          this.notice.set(
            projectName
              ? `Proyecto de ${user.fullName} actualizado a "${projectName}".`
              : `Se quitó a ${user.fullName} del proyecto actual.`
          );
          if (!nextProjectId || nextProjectId !== this.activeProjectId()) {
            this.selectedUserId.set(null);
          }
        },
        error: (error: HttpErrorResponse) => {
          this.saving.set(false);
          if (this.auth.session() === session) this.handleError(error, session);
        }
      });
  }

  permissionSummary(user: UserDirectoryRecord): string {
    if (user.role === 'ADMIN') return 'Acceso ADMIN · todos los permisos';
    const granted: string[] = [];
    if (user.canCreatePersonnel) granted.push('Personal');
    if (user.canViewAssignmentCandidates) granted.push('Candidatos');
    if (user.canCreateTasks) granted.push('Tareas');
    if (user.canManageSiteLog) granted.push('Bitácora');
    if (granted.length === 0) return 'Sin permisos adicionales';
    return granted.length <= 2 ? granted.join(' · ') : `${granted.length} permisos activos`;
  }

  permissionOptions(user: UserDirectoryRecord): PermissionOption[] {
    if (user.role === 'ADMIN' || !user.active) {
      return user.role === 'ADMIN' && user.active
        ? [{ action: 'demote', label: 'Cambiar a miembro', enabled: this.canManagePermissions(), granted: false }]
        : [];
    }
    const options: PermissionOption[] = [
      { action: 'promote', label: 'Convertir en ADMIN', enabled: true, granted: false },
      this.toggleOption('personal', user.canCreatePersonnel, 'grantPersonnel', 'revokePersonnel'),
      this.toggleOption(
        'consulta de candidatos',
        user.canViewAssignmentCandidates,
        'grantAssignmentCandidates',
        'revokeAssignmentCandidates'
      ),
      this.toggleOption('creación de tareas', user.canCreateTasks, 'grantTaskCreation', 'revokeTaskCreation'),
      this.toggleOption('gestión de bitácora', user.canManageSiteLog, 'grantSiteLog', 'revokeSiteLog')
    ];
    return options.map(option => ({
      ...option,
      enabled: option.enabled && this.canManagePermissions() && !this.saving()
    }));
  }

  async changePermission(user: UserDirectoryRecord, action: PermissionAction): Promise<void> {
    const session = this.auth.session();
    if (!session || !this.canManagePermissions() || this.saving() || this.loading()) return;
    const current = this.users().find(item => item.id === user.id);
    if (!current?.active) return;
    if ((action === 'promote' && current.role === 'ADMIN') || (action === 'demote' && current.role !== 'ADMIN')) return;

    const field = BOOLEAN_PERMISSIONS[action];
    if (field) {
      if (current.role === 'ADMIN' || typeof current[field] !== 'boolean') return;
      const alreadyGranted = current[field] === true;
      if ((action.startsWith('grant') && alreadyGranted) || (action.startsWith('revoke') && !alreadyGranted)) return;
    }

    const descriptions: Record<PermissionAction, string> = {
      promote: 'convertir en ADMIN, con acceso a la administración de la constructora, a',
      demote: 'cambiar a miembro, retirando el rol de administrador, a',
      grantPersonnel: 'permitir gestionar personal a',
      revokePersonnel: 'revocar la gestión de personal de',
      grantAssignmentCandidates: 'permitir consultar candidatos a asignación a',
      revokeAssignmentCandidates: 'revocar la consulta de candidatos a asignación de',
      grantTaskCreation: 'permitir crear tareas a',
      revokeTaskCreation: 'revocar la creación de tareas de',
      grantSiteLog: 'permitir gestionar la bitácora a',
      revokeSiteLog: 'revocar la gestión de la bitácora de'
    };
    const selfDemotion = action === 'demote' && current.id === session.user.id;
    const confirmed = await this.alerts.confirm({
      title: `¿Deseas ${descriptions[action]} ${current.fullName}?`,
      text: selfDemotion ? 'Tu sesión se cerrará para actualizar tu acceso.' : undefined
    });
    if (!confirmed) return;
    if (this.auth.session() !== session || !this.canManagePermissions()) return;

    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);
    const requests: Record<PermissionAction, () => import('rxjs').Observable<UserDirectoryRecord>> = {
      promote: () => this.userService.enablePermissions(current.id),
      demote: () => this.userService.disablePermissions(current.id),
      grantPersonnel: () => this.userService.enablePersonnelCreation(current.id),
      revokePersonnel: () => this.userService.disablePersonnelCreation(current.id),
      grantAssignmentCandidates: () => this.userService.enableAssignmentCandidatesView(current.id),
      revokeAssignmentCandidates: () => this.userService.disableAssignmentCandidatesView(current.id),
      grantTaskCreation: () => this.userService.enableTaskCreation(current.id),
      revokeTaskCreation: () => this.userService.disableTaskCreation(current.id),
      grantSiteLog: () => this.userService.enableSiteLogManagement(current.id),
      revokeSiteLog: () => this.userService.disableSiteLogManagement(current.id)
    };
    requests[action]()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: updated => {
          this.saving.set(false);
          if (this.auth.session() !== session) return;
          this.snapshot.set({ session, users: this.users().map(item => (item.id === updated.id ? updated : item)) });
          if (updated.id === session.user.id) {
            const scope = { tenantId: session.user.tenantId, accessToken: session.accessToken };
            this.permissions.receivePersonnelPermissions(scope, updated);
            this.permissions.receiveSiteLogPermissions(scope, updated);
          }
          this.notice.set('Permisos actualizados. Los cambios de rol se reflejarán al iniciar una nueva sesión.');
          if (selfDemotion) this.auth.logout();
        },
        error: (error: HttpErrorResponse) => {
          this.saving.set(false);
          if (this.auth.session() === session) this.handleError(error, session);
        }
      });
  }

  private toggleOption(
    label: string,
    value: boolean | undefined,
    grant: PermissionAction,
    revoke: PermissionAction
  ): PermissionOption {
    return {
      action: value === true ? revoke : grant,
      label: `${value === true ? 'Revocar' : 'Permitir'} ${label}`,
      enabled: typeof value === 'boolean',
      granted: value === true
    };
  }

  private searchableText(user: UserDirectoryRecord, projects: Project[]): string {
    return normalize(
      [
        user.fullName,
        user.email,
        user.username,
        user.id,
        user.role,
        user.active ? 'activo' : 'inactivo',
        user.role === 'ADMIN' ? 'admin administrador todos los permisos' : '',
        this.permissionSummary(user),
        ...projects.flatMap(project => [`proyecto ${project.name}`, project.name])
      ].join(' ')
    );
  }

  private loadUsers(): void {
    const session = this.auth.session();
    if (!session || !this.canViewUsers()) return;
    this.loading.set(true);
    this.error.set(null);
    this.userService
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: users => {
          this.loading.set(false);
          if (this.auth.session() !== session) return;
          this.snapshot.set({ session, users });
          const current = users.find(user => user.id === session.user.id);
          if (current) {
            const scope = { tenantId: session.user.tenantId, accessToken: session.accessToken };
            this.permissions.receivePersonnelPermissions(scope, current);
            this.permissions.receiveSiteLogPermissions(scope, current);
          }
        },
        error: (error: HttpErrorResponse) => {
          this.loading.set(false);
          if (this.auth.session() === session) this.handleError(error, session);
        }
      });
  }

  private loadProjects(): void {
    const session = this.auth.session();
    if (!session || !this.canViewUsers()) return;
    this.projectService
      .list()
      .pipe(
        switchMap(projects => {
          if (this.auth.session() !== session) return of([] as ProjectAssignment[]);
          this.projects.set(projects);
          if (projects.length === 0) return of([] as ProjectAssignment[]);
          return forkJoin(
            projects.map(project =>
              this.projectService.listAssignments(project.id).pipe(catchError(() => of([] as ProjectAssignment[])))
            )
          ).pipe(map(lists => lists.flat()));
        }),
        catchError(() => of([] as ProjectAssignment[])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(assignments => {
        if (this.auth.session() === session) this.assignments.set(assignments);
      });
  }

  private handleError(error: HttpErrorResponse, session: LoginResponse): void {
    const messages: Record<number, string> = {
      401: 'Tu sesión no está autorizada o ha expirado. Inicia sesión nuevamente.',
      403: 'No tienes permisos suficientes para administrar usuarios.',
      404: 'El usuario ya no está disponible en esta constructora.',
      409: 'No se pudo realizar el cambio por un conflicto con el estado actual. Actualiza la página e inténtalo nuevamente.',
      0: 'No se pudo conectar con el servidor. Inténtalo nuevamente.'
    };
    this.error.set(messages[error.status] ?? 'No se pudo completar la operación. Inténtalo nuevamente.');
    if (error.status === 401 || error.status === 403) this.blockedSession.set(session);
    if (error.status === 401) this.auth.logout();
  }
}
