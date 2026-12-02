import { Component, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../auth/auth.service';
import {
  LucideBookOpen,
  LucideBoxes,
  LucideChartColumn,
  LucideColumns3,
  LucideLayoutGrid,
  LucideLogOut,
  LucideUsers
} from '@lucide/angular';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { PermissionService } from './permission.service';

@Component({
  selector: 'app-private-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    LucideBookOpen,
    LucideBoxes,
    LucideChartColumn,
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
                title="Proyectos"
                aria-label="Proyectos"
                routerLink="/app/proyectos" routerLinkActive="active" ariaCurrentWhenActive="page"
                (click)="onNavigate('/app/proyectos')"
              >
                <svg lucideLayoutGrid [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
                <span class="nav-label">Proyectos</span>
              </a>
              <a
                class="nav-tab"
                title="Estadísticas"
                aria-label="Estadísticas"
                routerLink="/app/dashboard" routerLinkActive="active" ariaCurrentWhenActive="page"
                (click)="onNavigate('/app/dashboard')"
              >
                <svg lucideChartColumn [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
                <span class="nav-label">Estadísticas</span>
              </a>
              <a
                class="nav-tab"
                title="Tablero"
                aria-label="Tablero"
                routerLink="/app/tablero" routerLinkActive="active" ariaCurrentWhenActive="page"
                (click)="onNavigate('/app/tablero')"
              >
                <svg lucideColumns3 [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
                <span class="nav-label">Tablero</span>
              </a>
              <a
                class="nav-tab"
                title="Bitácora"
                aria-label="Bitácora"
                routerLink="/app/bitacora" routerLinkActive="active" ariaCurrentWhenActive="page"
                (click)="onNavigate('/app/bitacora')"
              >
                <svg lucideBookOpen [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
                <span class="nav-label">Bitácora</span>
              </a>
              <a
                class="nav-tab"
                title="Inventario"
                aria-label="Inventario"
                routerLink="/app/inventario"
                [class.active]="inventoryActive()"
                [attr.aria-current]="inventoryActive() ? 'page' : null"
                (click)="onNavigate('/app/inventario')"
              >
                <svg lucideBoxes [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
                <span class="nav-label">Inventario</span>
              </a>
              @if (permissions.capabilities().administerUsers === 'granted') {
              <a
                class="nav-tab"
                title="Usuarios"
                aria-label="Usuarios"
                routerLink="/app/usuarios" routerLinkActive="active" ariaCurrentWhenActive="page"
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
              (click)="logout()"
            >
              <svg lucideLogOut [size]="22" [strokeWidth]="1.6" aria-hidden="true"></svg>
              <span class="nav-label">Cerrar sesión</span>
            </button>
          </div>
        </aside>

        <div class="workspace">
          <header class="welcome-header">
            <div>
              <h1 class="welcome-title">{{ sectionTitle() }}</h1>
              @if (sectionSubtitle()) {
                <p class="welcome-subtitle">{{ sectionSubtitle() }}</p>
              }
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
    }
  `,
  styles: []
})
export class PrivateShellComponent {
  readonly auth = inject(AuthService);
  readonly router = inject(Router);
  readonly route = inject(ActivatedRoute);
  readonly permissions = inject(PermissionService);

  sidebarExpanded = false;
  accountMenuOpen = false;
  readonly inventoryActive = signal(this.isInventoryUrl(this.router.url));
  readonly sectionTitle = signal(this.titleFor(this.router.url));
  readonly sectionSubtitle = signal(this.subtitleFor(this.router.url));

  constructor() {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed()
    ).subscribe(event => {
      this.inventoryActive.set(this.isInventoryUrl(event.urlAfterRedirects));
      this.sectionTitle.set(this.titleFor(event.urlAfterRedirects));
      this.sectionSubtitle.set(this.subtitleFor(event.urlAfterRedirects));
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
    this.sidebarExpanded = this.router.url.startsWith(path)
      ? !this.sidebarExpanded
      : true;
  }

  toggleAccountMenu(): void {
    this.sidebarExpanded = true;
    this.accountMenuOpen = !this.accountMenuOpen;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const clickedInsideSidebar = (event.target as HTMLElement | null)?.closest?.('.app-sidebar');
    if (!clickedInsideSidebar && (this.sidebarExpanded || this.accountMenuOpen)) {
      this.sidebarExpanded = false;
      this.accountMenuOpen = false;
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

  logout(): void {
    this.accountMenuOpen = false;
    this.auth.logout();
  }
}
