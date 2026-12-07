import { computed, inject, Injectable, signal } from '@angular/core';
import { Project } from '../projects/project.model';
import { ProjectService } from '../projects/project.service';

const STORAGE_KEY = 'sage.active-project';

/**
 * Fuente de verdad del proyecto activo de la aplicación.
 *
 * La selección vive en la barra superior y la consumen las secciones
 * (tablero, inventario, estadísticas y bitácora). Se persiste en
 * `sessionStorage` para conservarla tras una recarga de la página.
 */
@Injectable({ providedIn: 'root' })
export class ActiveProjectService {
  private readonly projectService = inject(ProjectService);
  private readonly storedId = signal(this.readStoredId());

  readonly projectId = this.storedId.asReadonly();
  readonly projects = signal<Project[]>([]);
  readonly selectedProject = computed(() =>
    this.projects().find(project => project.id === this.storedId()) ?? null
  );

  /** Carga los proyectos visibles y descarta una selección que ya no exista. */
  loadProjects(): void {
    this.projectService.list().subscribe({
      next: projects => {
        this.projects.set(projects);
        const current = this.storedId();
        if (current && !projects.some(project => project.id === current)) {
          this.setProject('');
        }
      }
    });
  }

  /** Cambia el proyecto activo y persiste la elección. Cadena vacía = todos. */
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
