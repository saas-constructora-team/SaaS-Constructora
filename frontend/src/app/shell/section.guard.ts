import { inject } from '@angular/core';
import { AppSection } from '@contracts/authorization';
import { AccessService, AuthService, SectionAccessService } from '@features/identity';
import { ActiveProjectService } from '@features/projects';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, Observable, of, switchMap } from 'rxjs';

/**
 * Bloquea la entrada directa a secciones sin permiso para el proyecto activo.
 * Si la ruta nombra un proyecto de otra empresa del usuario, alinea primero el
 * tenant de la sesión con ese proyecto.
 */
export function sectionGuard(section: AppSection): CanActivateFn {
  return (route, _state) => {
    const access = inject(AccessService);
    const auth = inject(AuthService);
    const sections = inject(SectionAccessService);
    const activeProject = inject(ActiveProjectService);
    const router = inject(Router);
    const denied = () => router.createUrlTree(['/app/proyectos'], { queryParams: { access: 'denied' } });

    const routeProjectId = route.paramMap.get('projectRef');
    return access.ensureLoaded().pipe(
      switchMap(() => {
        const session = auth.session();
        const project = routeProjectId
          ? access.access()?.projects.find(item => item.id === routeProjectId)
          : null;
        if (project && session && project.tenantId !== session.user.tenantId) {
          return activeProject.selectProject(project.id);
        }
        if (!routeProjectId && section !== 'proyectos' && section !== 'cuenta' && section !== 'usuarios') {
          return activeProject.autoSelect();
        }
        return of(routeProjectId);
      }),
      switchMap(() => sections.ensureSection(section, routeProjectId ?? (activeProject.projectId() || null))),
      map(allowed => (allowed ? true : denied())),
      catchError(() => of(denied()))
    );
  };
}
