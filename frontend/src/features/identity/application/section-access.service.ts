import { inject, Injectable } from '@angular/core';
import { AppSection, CapabilityState } from '@contracts/authorization';
import { Observable, map } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { AccessService } from './access.service';

/**
 * Decide si una sección está habilitada para el proyecto activo.
 * Reglas de presentación: el backend sigue siendo la autoridad de cada operación.
 */
@Injectable({ providedIn: 'root' })
export class SectionAccessService {
  private readonly auth = inject(AuthService);
  private readonly accessService = inject(AccessService);

  /** Carga el acceso si hace falta y devuelve si la sección está permitida. */
  ensureSection(section: AppSection, projectId: string | null): Observable<boolean> {
    return this.accessService.ensureLoaded().pipe(map(() => this.sectionState(section, projectId) === 'granted'));
  }

  sectionState(section: AppSection, projectId: string | null): CapabilityState {
    const session = this.auth.session();
    const access = this.accessService.access();
    if (!session || !access) return 'unknown';

    if (section === 'cuenta' || section === 'proyectos') return 'granted';

    const tenant = access.tenants.find(item => item.tenantId === session.user.tenantId);
    if (!tenant) return 'denied';

    if (section === 'usuarios') {
      return tenant.capabilities.administerUsers ? 'granted' : 'denied';
    }

    if (!projectId) return 'denied';
    const project = access.projects.find(
      item => item.id === projectId && item.tenantId === session.user.tenantId
    );
    if (!project) return 'denied';

    if (section === 'inventario' && !tenant.capabilities.viewInventory) return 'denied';
    return 'granted';
  }

  /** Motivo legible para el tooltip de una pestaña deshabilitada. */
  sectionReason(section: AppSection, projectId: string | null): string | null {
    const state = this.sectionState(section, projectId);
    if (state === 'granted') return null;
    if (state === 'unknown') return 'Cargando permisos del proyecto…';
    const session = this.auth.session();
    const access = this.accessService.access();
    const tenant = access?.tenants.find(item => item.tenantId === session?.user.tenantId);

    if (section === 'inventario' && projectId && tenant && !tenant.capabilities.viewInventory) {
      return 'No tienes permiso para ver el inventario de este proyecto.';
    }
    if (section === 'usuarios') {
      return 'No tienes permiso para administrar usuarios de esta empresa.';
    }
    if (!projectId) {
      return 'Selecciona un proyecto para acceder a esta sección.';
    }
    return 'No tienes acceso a este proyecto con la empresa actual.';
  }
}
