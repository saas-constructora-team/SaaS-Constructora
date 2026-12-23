import { Component, computed, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@features/identity';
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
import { catchError, filter, of, switchMap } from 'rxjs';
import { ActiveProjectService } from '@features/projects';
import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { PermissionService } from '@features/identity';
import { TenantOption } from '@features/identity';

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
              title="Estadísticas"
              aria-label="Estadísticas"
              routerLink="/app/dashboard"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              (click)="onNavigate('/app/dashboard')"
            >
              <svg lucideChartColumn [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
              <span class="nav-label">Estadísticas</span>
            </a>
            <a
              class="nav-tab"
              title="Tablero"
              aria-label="Tablero"
              routerLink="/app/tablero"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              (click)="onNavigate('/app/tablero')"
            >
              <svg lucideColumns3 [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
              <span class="nav-label">Tablero</span>
            </a>
            <a
              class="nav-tab"
              title="Bitácora"
              aria-label="Bitácora"
              routerLink="/app/bitacora"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              (click)="onNavigate('/app/bitacora')"
            >
              <svg lucideBookOpen [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
              <span class="nav-label">Bitácora</span>
            </a>
            <a
              class="nav-tab"
              title="Inventario"
              aria-label="Inventario"
              [routerLink]="inventoryLink()"
              [class.active]="inventoryActive()"
              [attr.aria-current]="inventoryActive() ? 'page' : null"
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
              (click)="onNavigate('/app/proyectos')"
            >
              <svg lucideLayoutGrid [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
              <span class="nav-label">Proyectos</span>
            </a>
            @if (permissions.capabilities().administerUsers === 'granted') {
              <a
                class="nav-tab"
                title="Usuarios"
                aria-label="Usuarios"
                routerLink="/app/usuarios"
                routerLinkActive="active"
                ariaCurrentWhenActive="page"
                (click)="onNavigate('/app/usuarios')"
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
                <span class="header-project-label" id="header-tenant-label">Empresa</span>
                <div class="header-project-select-wrap">
                  <button
                    type="button"
                    class="header-project-trigger"
                    [class.is-open]="tenantMenuOpen"
                    aria-haspopup="listbox"
                    [attr.aria-expanded]="tenantMenuOpen"
                    aria-labelledby="header-tenant-label"
                    (click)="toggleTenantMenu($event)"
                    (keydown)="onTenantTriggerKeydown($event)"
                  >
                    <span class="header-project-current"> {{ currentTenantName() }} · {{ session.user.role }} </span>
                    <svg
                      lucideChevronDown
                      class="header-project-chevron"
                      [size]="16"
                      [strokeWidth]="1.8"
                      aria-hidden="true"
                    ></svg>
                  </button>
                  @if (tenantMenuOpen) {
                    <div
                      class="header-project-menu"
                      role="listbox"
                      aria-labelledby="header-tenant-label"
                      (keydown.escape)="closeTenantMenu()"
                    >
                      @for (tenant of tenants(); track tenant.tenantId) {
                        <button
                          type="button"
                          class="header-project-option"
                          role="option"
                          [attr.aria-selected]="tenant.tenantId === session.user.tenantId"
                          [class.is-selected]="tenant.tenantId === session.user.tenantId"
                          [disabled]="switchingTenant()"
                          (click)="selectTenant(tenant)"
                        >
                          <span class="header-project-option-label"> {{ tenant.name }} · {{ tenant.role }} </span>
                          @if (tenant.tenantId === session.user.tenantId) {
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
                        <p class="header-project-empty">No hay empresas disponibles.</p>
                      }
                    </div>
                  }
                </div>
              </div>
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
                          <span class="header-project-option-label">{{ project.name }}</span>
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
            @if (route.snapshot.queryParamMap.get('access') === 'denied') {
              <div class="alert alert-error" role="alert">No tienes autorización para acceder a esa sección.</div>
            }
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
  readonly permissions = inject(PermissionService);
  readonly activeProject = inject(ActiveProjectService);

  sidebarExpanded = false;
  accountMenuOpen = false;
  projectMenuOpen = false;
  tenantMenuOpen = false;
  logoutConfirmOpen = false;
  readonly switchingTenant = signal(false);
  readonly tenants = signal<TenantOption[]>([]);
  readonly inventoryActive = signal(this.isInventoryUrl(this.router.url));
  readonly sectionTitle = signal(this.titleFor(this.router.url));
  readonly sectionSubtitle = signal(this.subtitleFor(this.router.url));
  readonly inventoryLink = computed<readonly string[]>(() => {
    const projectId = this.activeProject.projectId();
    return projectId ? ['/app/proyecto', projectId, 'inventario'] : ['/app/inventario'];
  });
  readonly currentTenantName = computed(() => {
    const session = this.auth.session();
    if (!session) return '';
    return this.tenants().find(t => t.tenantId === session.user.tenantId)?.name ?? 'Empresa actual';
  });

  constructor() {
    this.loadTenants();
    this.activeProject.loadProjects();
    let lastTenantId = this.auth.session()?.user.tenantId ?? null;
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(event => {
        const currentTenantId = this.auth.session()?.user.tenantId ?? null;
        if (currentTenantId !== lastTenantId) {
          lastTenantId = currentTenantId;
          this.loadTenants();
          this.activeProject.loadProjects();
        }
        this.inventoryActive.set(this.isInventoryUrl(event.urlAfterRedirects));
        this.sectionTitle.set(this.titleFor(event.urlAfterRedirects));
        this.sectionSubtitle.set(this.subtitleFor(event.urlAfterRedirects));
        const projectId = this.projectIdFromUrl(event.urlAfterRedirects);
        if (projectId && projectId !== this.activeProject.projectId()) {
          this.activeProject.setProject(projectId);
        }
      });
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
    return this.permissions.tenantRole() === 'ADMIN'
      ? 'Todos los proyectos vinculados a tu empresa.'
      : 'Proyectos asignados a ti dentro de tu empresa.';
  }

  private isInventoryUrl(url: string): boolean {
    const path = url.split(/[?#]/)[0].replace(/\/$/, '');
    return path === '/app/inventario' || /^\/app\/proyecto\/[^/]+\/inventario$/.test(path);
  }

  onNavigate(path: string): void {
    this.accountMenuOpen = false;
    this.sidebarExpanded = this.router.url.startsWith(path) ? !this.sidebarExpanded : true;
  }

  /** Inventario abre directamente el proyecto activo; sin proyecto, la lista general. */
  onNavigateInventory(): void {
    this.accountMenuOpen = false;
    const target = this.inventoryLink().join('/');
    this.sidebarExpanded = this.router.url.startsWith(target) ? !this.sidebarExpanded : true;
  }

  /**
   * Selección desde la barra superior: persiste el proyecto y mantiene la sección actual.
   */
  toggleTenantMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.accountMenuOpen = false;
    this.projectMenuOpen = false;
    this.tenantMenuOpen = !this.tenantMenuOpen;
  }

  onTenantTriggerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.closeTenantMenu();
      return;
    }
    if (event.key === 'ArrowDown' && !this.tenantMenuOpen) {
      event.preventDefault();
      this.tenantMenuOpen = true;
    }
  }

  closeTenantMenu(): void {
    this.tenantMenuOpen = false;
  }

  toggleProjectMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.accountMenuOpen = false;
    this.tenantMenuOpen = false;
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

  selectProject(projectId: string): void {
    this.projectMenuOpen = false;
    this.accountMenuOpen = false;
    this.activeProject.setProject(projectId);

    const path = this.router.url.split(/[?#]/)[0].replace(/\/$/, '');
    const inventoryMatch = path.match(/^\/app\/proyecto\/[^/]+\/inventario$/);
    if (inventoryMatch) {
      void this.router.navigate(['/app/proyecto', projectId, 'inventario']);
      return;
    }
    const projectMatch = path.match(/^\/app\/proyecto\/([^/]+)$/);
    if (projectMatch) {
      void this.router.navigate(['/app/proyecto', projectId]);
      return;
    }
  }

  selectTenant(tenant: TenantOption): void {
    const session = this.auth.session();
    this.closeTenantMenu();
    this.accountMenuOpen = false;
    if (!session || tenant.tenantId === session.user.tenantId || this.switchingTenant()) {
      return;
    }
    this.switchingTenant.set(true);
    this.auth
      .switchTenant(tenant.tenantId)
      .pipe(
        switchMap(() => this.auth.listTenants().pipe(catchError(() => of(this.tenants())))),
        catchError(() => {
          this.switchingTenant.set(false);
          return of(null);
        })
      )
      .subscribe(result => {
        this.switchingTenant.set(false);
        if (!result) return;
        this.tenants.set(result);
        this.activeProject.setProject('');
        this.activeProject.loadProjects();
        void this.router.navigateByUrl('/app/proyectos');
      });
  }

  private loadTenants(): void {
    this.auth
      .listTenants()
      .pipe(catchError(() => of([] as TenantOption[])))
      .subscribe(tenants => this.tenants.set(tenants));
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
    if (!target?.closest?.('.header-project') && this.tenantMenuOpen) {
      this.tenantMenuOpen = false;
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

  /** Abre la confirmación; el cierre real sigue delegándose en AuthService.logout(). */
  requestLogout(): void {
    this.accountMenuOpen = false;
    this.sidebarExpanded = false;
    this.projectMenuOpen = false;
    this.tenantMenuOpen = false;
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
