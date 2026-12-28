import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { AccessProject, AccessResponse } from '@contracts/access';
import { AuthService } from '@features/identity';
import { AccessService } from '@features/identity';
import { catchError, map, Observable, of, switchMap, tap } from 'rxjs';

const STORAGE_KEY = 'sage.active-project';

/**
 * Fuente de verdad del proyecto activo de la aplicación.
 *
 * La lista de proyectos viene de GET /api/projects/access y cubre todas las
 * empresas del usuario. Al elegir un proyecto se alinea la sesión (JWT) con la
 * empresa dueña de ese proyecto, de modo que la empresa queda deducida del
 * proyecto y no se necesita un selector separado.
 */
@Injectable({ providedIn: 'root' })
export class ActiveProjectService {
  private readonly accessService = inject(AccessService);
  private readonly auth = inject(AuthService);
  private readonly storedId = signal(this.readStoredId());

  readonly projectId = this.storedId.asReadonly();
  readonly projects = computed<AccessProject[]>(() => this.accessService.access()?.projects ?? []);
  readonly selectedProject = computed(() => this.projects().find(project => project.id === this.storedId()) ?? null);
  readonly currentTenantId = computed(
    () => this.selectedProject()?.tenantId ?? this.auth.session()?.user.tenantId ?? null
  );
  readonly currentTenant = computed(() => {
    const tenantId = this.currentTenantId();
    return this.accessService.access()?.tenants.find(tenant => tenant.tenantId === tenantId) ?? null;
  });

  constructor() {
    effect(() => {
      const access = this.accessService.access();
      const current = this.storedId();
      if (!access || !current) return;
      untracked(() => {
        if (!access.projects.some(project => project.id === current)) {
          this.setProject('');
        }
      });
    });
  }

  /** Carga el acceso global; los proyectos se derivan de él. */
  loadProjects(): Observable<AccessResponse> {
    return this.accessService.ensureLoaded();
  }

  /** Persiste el proyecto activo. Cadena vacía = sin proyecto seleccionado. */
  setProject(projectId: string): void {
    this.storedId.set(projectId);
    try {
      if (projectId) {
        sessionStorage.setItem(STORAGE_KEY, projectId);
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // sessionStorage puede no estar disponible; el signal en memoria sigue funcionando.
    }
  }

  /**
   * Selecciona un proyecto y cambia el tenant de la sesión si pertenece a otra
   * empresa. Devuelve el ID efectivo o null si el proyecto no está accesible.
   */
  selectProject(projectId: string): Observable<string | null> {
    const project = this.projects().find(item => item.id === projectId);
    const session = this.auth.session();
    if (!project || !session) return of(null);

    const aligned$: Observable<unknown> =
      project.tenantId === session.user.tenantId ? of(null) : this.auth.switchTenant(project.tenantId);

    return aligned$.pipe(
      switchMap(() => this.accessService.refresh()),
      tap(() => {
        if (this.projects().some(item => item.id === projectId)) {
          this.setProject(projectId);
        }
      }),
      map(() => (this.projects().some(item => item.id === projectId) ? projectId : null)),
      catchError(() => of(null))
    );
  }

  /** Restaura la selección guardada o elige el primer proyecto accesible. */
  autoSelect(): Observable<string | null> {
    const current = this.storedId();
    const session = this.auth.session();
    const stored = this.projects().find(project => project.id === current);
    if (stored) {
      if (stored.tenantId === session?.user.tenantId) return of(current);
      return this.selectProject(current);
    }
    const preferred =
      this.projects().find(project => project.tenantId === session?.user.tenantId) ?? this.projects()[0];
    return preferred ? this.selectProject(preferred.id) : of(null);
  }

  projectName(projectId: string): string {
    return this.projects().find(project => project.id === projectId)?.name ?? '';
  }

  private readStoredId(): string {
    try {
      return sessionStorage.getItem(STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  }
}
