import { CommonModule } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, startWith, Subject, switchMap } from 'rxjs';
import { AuthService } from '@features/identity';
import { LoginResponse } from '@features/identity';
import { safeHttpError } from '@shared/api/api-error';
import { Project } from '@contracts/project';
import { ProjectService } from '@features/projects';
import { SageAlertService } from '@shared/components/sage-alert.service';

@Component({
  selector: 'app-inventory-project-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './inventory-project-list.component.html',
  styleUrls: ['./inventory.css', './inventory-project-list.component.css']
})
export class InventoryProjectListComponent {
  private readonly auth = inject(AuthService);
  private readonly projectService = inject(ProjectService);
  private readonly reload = new Subject<void>();
  private readonly loaded = signal<{ session: LoginResponse; items: Project[] } | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  private readonly alerts = inject(SageAlertService);
  private readonly errorAlert = effect(() => {
    const message = this.error();
    if (!message) return;
    untracked(() => {
      void this.alerts
        .confirm({
          title: 'No pudimos consultar los proyectos',
          text: message,
          confirmText: 'Reintentar',
          cancelText: 'Cerrar'
        })
        .then(retry => {
          if (retry) this.retry();
        });
    });
  });
  readonly search = new FormControl('', { nonNullable: true });
  private readonly query = toSignal(this.search.valueChanges, { initialValue: '' });
  // A session change immediately hides the previous response, even before the next load starts.
  readonly projects = computed(() => {
    const loaded = this.loaded();
    return loaded && loaded.session === this.auth.session() ? loaded.items : [];
  });
  readonly filteredProjects = computed(() =>
    this.projects().filter(project => normalize(project.name).includes(normalize(this.query())))
  );

  constructor() {
    combineLatest([toObservable(this.auth.session), this.reload.pipe(startWith(undefined))])
      .pipe(
        switchMap(([session]) => {
          this.loaded.set(null);
          this.error.set(null);
          this.loading.set(true);
          if (!session) {
            this.error.set('Inicia sesión para consultar los proyectos disponibles.');
            return of(null);
          }
          return this.projectService.list().pipe(
            map(items =>
              this.auth.session() === session
                ? { session, items: items.filter(project => project.tenantId === session.user.tenantId) }
                : null
            ),
            catchError(error => {
              if (this.auth.session() === session) this.error.set(safeHttpError(error));
              return of(null);
            })
          );
        }),
        takeUntilDestroyed()
      )
      .subscribe(loaded => {
        this.loaded.set(loaded);
        this.loading.set(false);
      });
  }

  retry(): void {
    this.reload.next();
  }
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase();
}
