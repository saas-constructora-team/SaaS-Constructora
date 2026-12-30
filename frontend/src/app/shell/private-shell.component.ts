import { Component, computed, effect, HostListener, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AppSection } from '@contracts/authorization';
import { AuthService, SectionAccessService } from '@features/identity';
import { ActiveProjectService } from '@features/projects';
import { SageAlertService } from '@shared/components/sage-alert.service';
import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import {
  LucideBookOpen,
  LucideBoxes,
  LucideCheck,
  LucideChartColumn,
  LucideChevronDown,
  LucideColumns3,
  LucideLayoutGrid,
  LucideLogOut,
  LucideUsers
} from '@lucide/angular';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AccessService } from '@features/identity';

@Component({
  selector: 'app-private-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ConfirmDialogComponent,
    LucideBookOpen,
    LucideBoxes,
    LucideCheck,
    LucideChartColumn,
    LucideChevronDown,
    LucideColumns3,
    LucideLayoutGrid,
    LucideLogOut,
    LucideUsers
  ],
  template: `
    @if (auth.session(); as session) {
      <div class="app-shell" [class.is-expanded]="sidebarExpanded">
        <aside class="app-sidebar">
          <span class="brand-mark" aria-label="Constructora" title="Constructora">C</span>

          <nav class="sidebar-nav" aria-label="Secciones principales">
            <a
              class="nav-tab"
              [class.is-disabled]="!canSection('dashboard')"
              [routerLink]="canSection('dashboard') ? '/app/dashboard' : null"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              [attr.aria-disabled]="canSection('dashboard') ? null : 'true'"
              [attr.tabindex]="canSection('dashboard') ? null : -1"
              [attr.title]="sectionHint('dashboard', 'Estadísticas')"
              aria-label="Estadísticas"
              (click)="onNavigate('/app/dashboard', 'dashboard')"
            >
              <svg lucideChartColumn [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
              <span class="nav-label">Estadísticas</span>
            </a>
            <a
              class="nav-tab"
              [class.is-disabled]="!canSection('tablero')"
              [routerLink]="canSection('tablero') ? '/app/tablero' : null"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              [attr.aria-disabled]="canSection('tablero') ? null : 'true'"
              [attr.tabindex]="canSection('tablero') ? null : -1"
              [attr.title]="sectionHint('tablero', 'Tablero')"
              aria-label="Tablero"
              (click)="onNavigate('/app/tablero', 'tablero')"
            >
              <svg lucideColumns3 [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
              <span class="nav-label">Tablero</span>
            </a>
            <a
              class="nav-tab"
              [class.is-disabled]="!canSection('bitacora')"
              [routerLink]="canSection('bitacora') ? '/app/bitacora' : null"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              [attr.aria-disabled]="canSection('bitacora') ? null : 'true'"
              [attr.tabindex]="canSection('bitacora') ? null : -1"
              [attr.title]="sectionHint('bitacora', 'Bitácora')"
              aria-label="Bitácora"
              (click)="onNavigate('/app/bitacora', 'bitacora')"
            >
              <svg lucideBookOpen [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
              <span class="nav-label">Bitácora</span>
            </a>
            <a
              class="nav-tab"
              [class.is-disabled]="!canSection('inventario')"
              [routerLink]="canSection('inventario') ? inventoryLink() : null"
              [class.active]="canSection('inventario') && inventoryActive()"
              [attr.aria-current]="canSection('inventario') && inventoryActive() ? 'page' : null"
              [attr.aria-disabled]="canSection('inventario') ? null : 'true'"
              [attr.tabindex]="canSection('inventario') ? null : -1"
              [attr.title]="sectionHint('inventario', 'Inventario')"
              aria-label="Inventario"
              (click)="onNavigateInventory()"
            >
              <svg lucideBoxes [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
              <span class="nav-label">Inventario</span>
            </a>
            <a
              class="nav-tab"
              title="Proyectos"
              aria-label="Proyectos"
              routerLink="/app/proyectos"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              (click)="onNavigate('/app/proyectos', 'proyectos')"
            >
              <svg lucideLayoutGrid [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
              <span class="nav-label">Proyectos</span>
            </a>
            @if (canSection('usuarios')) {
              <a
                class="nav-tab"
                title="Usuarios"
                aria-label="Usuarios"
                routerLink="/app/usuarios"
                routerLinkActive="active"
                ariaCurrentWhenActive="page"
                (click)="onNavigate('/app/usuarios', 'usuarios')"
              >
                <svg lucideUsers [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
                <span class="nav-label">Usuarios</span>
              </a>
            }
          </nav>
          <div class="sidebar-footer">
            <a
              class="sidebar-user sidebar-user-link"
              [class.is-open]="accountMenuOpen"
              routerLink="/app/cuenta"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              aria-controls="sidebar-logout"
              [attr.aria-expanded]="accountMenuOpen"
              [attr.title]="'Mi cuenta: ' + session.user.fullName"
              [attr.aria-label]="'Abrir mi cuenta de ' + session.user.fullName"
              (click)="toggleAccountMenu()"
            >
              <span class="user-avatar">{{ userInitials(session.user.fullName) }}</span>
              <span class="user-name">{{ session.user.fullName }}</span>
            </a>
            <button
              id="sidebar-logout"
              class="sidebar-logout"
              type="button"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              (click)="requestLogout()"
            >
              <svg lucideLogOut [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
              <span class="nav-label">Cerrar sesión</span>
            </button>
          </div>
        </aside>

        <div class="workspace">
          <header class="welcome-header">
            <div class="welcome-copy">
              <h1 class="welcome-title">{{ sectionTitle() }}</h1>
              @if (sectionSubtitle()) {
                <p class="welcome-subtitle">{{ sectionSubtitle() }}</p>
              }
            </div>
            <div class="header-context">
              <div class="header-project">
                <span class="header-project-label" id="header-project-label">Proyecto</span>
                <div class="header-project-select-wrap">
                  <button
                    type="button"
                    class="header-project-trigger"
                    [class.is-open]="projectMenuOpen"
                    aria-haspopup="listbox"
                    [attr.aria-expanded]="projectMenuOpen"
                    aria-labelledby="header-project-label"
                    (click)="toggleProjectMenu($event)"
                    (keydown)="onProjectTriggerKeydown($event)"
                  >
                    <span class="header-project-current" [class.is-placeholder]="!activeProject.selectedProject()">
                      {{ activeProject.selectedProject()?.name ?? 'Selecciona un proyecto' }}
                    </span>
                    <svg
                      lucideChevronDown
                      class="header-project-chevron"
                      [size]="16"
                      [strokeWidth]="1.8"
                      aria-hidden="true"
                    ></svg>
                  </button>
                  @if (projectMenuOpen) {
                    <div
                      class="header-project-menu"
                      role="listbox"
                      aria-labelledby="header-project-label"
                      (keydown.escape)="closeProjectMenu()"
                    >
                      @for (project of activeProject.projects(); track project.id) {
                        <button
                          type="button"
                          class="header-project-option"
                          role="option"
                          [attr.aria-selected]="project.id === activeProject.projectId()"
                          [class.is-selected]="project.id === activeProject.projectId()"
                          (click)="selectProject(project.id)"
                        >
                          <span class="header-project-option-label">
                            {{ project.name }} · {{ tenantNameFor(project.tenantId) }}
                          </span>
                          @if (project.id === activeProject.projectId()) {
                            <svg
                              lucideCheck
                              class="header-project-option-check"
                              [size]="16"
                              [strokeWidth]="2"
                              aria-hidden="true"
                            ></svg>
                          }
                        </button>
                      } @empty {
                        <p class="header-project-empty">No hay proyectos disponibles.</p>
                      }
                    </div>
                  }
                </div>
              </div>
            </div>
          </header>

          <main class="app-content">
            <router-outlet />
          </main>
        </div>
      </div>

      @if (logoutConfirmOpen) {
        <app-confirm-dialog
          title="Cerrar sesión"
          message="¿Deseas cerrar tu sesión? Se cerrará tu acceso actual en este dispositivo."
          confirmLabel="Cerrar sesión"
          cancelLabel="Cancelar"
          (confirm)="confirmLogout()"
          (cancelled)="closeLogoutConfirm()"
        />
      }
    }
  `,
  styles: []
})
export class PrivateShellComponent {
  readonly auth = inject(AuthService);
  readonly router = inject(Router);
  readonly route = inject(ActivatedRoute);
  readonly access = inject(AccessService);
  private readonly alerts = inject(SageAlertService);
  private readonly accessErrorAlert = effect(() => {
    const message = this.access.error();
    if (!message) return;
    untracked(() => {
      void this.alerts
        .confirm({
          title: 'No pudimos cargar tus proyectos',
          text: message,
          confirmText: 'Reintentar',
          cancelText: 'Cerrar'
        })
        .then(retry => {
          if (retry) this.retryAccess();
        });
    });
  });
  readonly sections = inject(SectionAccessService);
  readonly activeProject = inject(ActiveProjectService);

  sidebarExpanded = false;
  accountMenuOpen = false;
  projectMenuOpen = false;
  logoutConfirmOpen = false;
  readonly inventoryActive = signal(this.isInventoryUrl(this.router.url));
  readonly sectionTitle = signal(this.titleFor(this.router.url));
  readonly sectionSubtitle = signal(this.subtitleFor(this.router.url));
  readonly inventoryLink = computed<readonly string[]>(() => {
    const projectId = this.activeProject.projectId();
    return projectId ? ['/app/proyecto', projectId, 'inventario'] : ['/app/inventario'];
  });

  constructor() {
    this.retryAccess();
    let lastSession = this.auth.session();
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(event => {
        const session = this.auth.session();
        if (session !== lastSession) {
          lastSession = session;
          this.retryAccess();
        }
        this.inventoryActive.set(this.isInventoryUrl(event.urlAfterRedirects));
        this.sectionTitle.set(this.titleFor(event.urlAfterRedirects));
        this.sectionSubtitle.set(this.subtitleFor(event.urlAfterRedirects));
        const projectId = this.projectIdFromUrl(event.urlAfterRedirects);
        if (projectId && projectId !== this.activeProject.projectId()) {
          const project = this.activeProject.projects().find(item => item.id === projectId);
          if (project) this.activeProject.selectProject(project.id).subscribe();
        }
      });
  }

  canSection(section: AppSection): boolean {
    return this.sections.sectionState(section, this.activeProject.projectId() || null) === 'granted';
  }

  sectionHint(section: AppSection, fallbackTitle: string): string {
    return this.sections.sectionReason(section, this.activeProject.projectId() || null) ?? fallbackTitle;
  }

  tenantNameFor(tenantId: string): string {
    return this.access.access()?.tenants.find(tenant => tenant.tenantId === tenantId)?.name ?? 'Empresa';
  }

  /** El título de la sección vive aquí; las vistas no repiten el `<h1>`. */
  private titleFor(url: string): string {
    if (this.isInventoryUrl(url)) return 'Inventario';
    if (url.startsWith('/app/dashboard')) {
      return 'Estadísticas de la empresa';
    }
    if (url.startsWith('/app/tablero')) {
      return 'Tablero de tareas';
    }
    if (url.startsWith('/app/bitacora')) {
      return 'Bitácora de obra';
    }
    if (url.startsWith('/app/usuarios')) {
      return 'Usuarios y Roles';
    }
    if (url.startsWith('/app/cuenta')) {
      return 'Mi cuenta';
    }
    return 'Proyectos de la Empresa';
  }

  /** Descripción bajo el título: el mismo encabezado en todas las secciones. */
  private subtitleFor(url: string): string {
    if (this.isInventoryUrl(url)) return 'Consulta el inventario de los proyectos a los que tienes acceso.';
    if (url.startsWith('/app/dashboard')) {
      return 'Indicadores por empresa, proyecto y etapa, calculados en el backend.';
    }
    if (url.startsWith('/app/proyecto/')) {
      return 'Información, personal asignado y etapas del proyecto.';
    }
    if (url.startsWith('/app/tablero')) {
      return 'Cada tarea, su etapa y el proyecto al que pertenece.';
    }
    if (url.startsWith('/app/bitacora')) {
      return 'Registra avances y novedades con trazabilidad completa.';
    }
    if (url.startsWith('/app/usuarios')) {
      return 'Lista de usuarios de la empresa con sus roles y permisos asignados.';
    }
    if (url.startsWith('/app/cuenta')) {
      return 'Administra tu información personal y, si eres dueño del tenant, los datos visibles de la empresa.';
    }
    return this.activeProject.currentTenant()?.role === 'ADMIN'
      ? 'Todos los proyectos vinculados a tu empresa.'
      : 'Proyectos asignados a ti dentro de tu empresa.';
  }

  private isInventoryUrl(url: string): boolean {
    const path = url.split(/[?#]/)[0].replace(/\/$/, '');
    return path === '/app/inventario' || /^\/app\/proyecto\/[^/]+\/inventario$/.test(path);
  }

  onNavigate(path: string, section: AppSection): void {
    if (!this.canSection(section)) return;
    this.accountMenuOpen = false;
    this.sidebarExpanded = this.router.url.startsWith(path) ? !this.sidebarExpanded : true;
  }

  /** Inventario abre directamente el proyecto activo; sin proyecto, la lista general. */
  onNavigateInventory(): void {
    if (!this.canSection('inventario')) return;
    this.accountMenuOpen = false;
    const target = this.inventoryLink().join('/');
    this.sidebarExpanded = this.router.url.startsWith(target) ? !this.sidebarExpanded : true;
  }

  toggleProjectMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.accountMenuOpen = false;
    this.projectMenuOpen = !this.projectMenuOpen;
  }

  onProjectTriggerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.closeProjectMenu();
      return;
    }
    if (event.key === 'ArrowDown' && !this.projectMenuOpen) {
      event.preventDefault();
      this.projectMenuOpen = true;
    }
  }

  closeProjectMenu(): void {
    this.projectMenuOpen = false;
  }

  /** Selección desde la barra superior: alinea la empresa y mantiene la sección. */
  selectProject(projectId: string): void {
    this.projectMenuOpen = false;
    this.accountMenuOpen = false;
    this.activeProject.selectProject(projectId).subscribe(effectiveId => {
      if (!effectiveId) return;
      const path = this.router.url.split(/[?#]/)[0].replace(/\/$/, '');
      const inventoryMatch = path.match(/^\/app\/proyecto\/[^/]+\/inventario$/);
      if (inventoryMatch) {
        void this.router.navigate(['/app/proyecto', effectiveId, 'inventario']);
        return;
      }
      const projectMatch = path.match(/^\/app\/proyecto\/([^/]+)$/);
      if (projectMatch) {
        void this.router.navigate(['/app/proyecto', effectiveId]);
      }
    });
  }

  retryAccess(): void {
    this.access.refresh().subscribe({
      next: () => this.activeProject.autoSelect().subscribe(),
      error: () => undefined
    });
  }

  private projectIdFromUrl(url: string): string | null {
    const match = url.split(/[?#]/)[0].match(/^\/app\/proyecto\/([^/]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }

  toggleAccountMenu(): void {
    this.sidebarExpanded = true;
    this.accountMenuOpen = !this.accountMenuOpen;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    const clickedInsideSidebar = target?.closest?.('.app-sidebar');
    if (!clickedInsideSidebar && (this.sidebarExpanded || this.accountMenuOpen)) {
      this.sidebarExpanded = false;
      this.accountMenuOpen = false;
    }
    if (!target?.closest?.('.header-project') && this.projectMenuOpen) {
      this.projectMenuOpen = false;
    }
  }

  userInitials(fullName: string): string {
    return fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(name => name.charAt(0))
      .join('')
      .toUpperCase();
  }

  /** Solicita cierre de sesión y muestra confirmación antes de salir. */
  requestLogout(): void {
    this.accountMenuOpen = false;
    this.sidebarExpanded = false;
    this.projectMenuOpen = false;
    this.logoutConfirmOpen = true;
  }

  closeLogoutConfirm(): void {
    this.logoutConfirmOpen = false;
  }

  confirmLogout(): void {
    this.logoutConfirmOpen = false;
    this.logout();
  }

  logout(): void {
    this.accountMenuOpen = false;
    this.auth.logout();
  }
}
