import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { ProjectService } from '../projects/project.service';
import { Project } from '../projects/project.model';
import { InventoryService } from './inventory.service';
import { InventoryOperation, InventorySnapshot } from './inventory.model';
import { InventoryOperationFormComponent } from './inventory-operation-form.component';

@Component({
  selector: 'app-project-inventory', standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, InventoryOperationFormComponent],
  templateUrl: './project-inventory.component.html', styleUrl: './inventory.css'
})
export class ProjectInventoryComponent {
  private readonly projects = inject(ProjectService);
  private readonly inventory = inject(InventoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  readonly project = signal<Project | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly snapshot = signal<InventorySnapshot | null>(null);
  readonly operation = signal<InventoryOperation | null>(null);
  operationTrigger: HTMLElement | null = null;
  readonly search = new FormControl('', { nonNullable: true });
  readonly category = new FormControl('', { nonNullable: true });
  private readonly query = toSignal(this.search.valueChanges, { initialValue: '' });
  private readonly categoryValue = toSignal(this.category.valueChanges, { initialValue: '' });
  readonly available = computed(() => this.snapshot()?.availability === 'available');
  readonly materials = computed(() => {
    const data = this.snapshot();
    return data?.availability === 'available' ? data.materials : [];
  });
  readonly movements = computed(() => {
    const data = this.snapshot();
    return data?.availability === 'available' ? data.movements : [];
  });
  readonly summary = computed(() => {
    const data = this.snapshot();
    return data?.availability === 'available' ? data.summary : null;
  });
  readonly categories = computed(() => [...new Set(this.materials().map(item => item.category))].sort());
  readonly filteredMaterials = computed(() => this.materials().filter(item =>
    (!this.categoryValue() || item.category === this.categoryValue())
    && `${item.name} ${item.description}`.toLocaleLowerCase().includes(this.query().trim().toLocaleLowerCase())));

  constructor() {
    combineLatest([this.route.paramMap, toObservable(this.auth.session)]).pipe(
      switchMap(([params, session]) => {
        this.project.set(null); this.snapshot.set(null); this.error.set(null); this.operation.set(null);
        this.search.reset(); this.category.reset(); this.loading.set(true);
        if (!session) {
          this.error.set('Inicia sesión para consultar el inventario.');
          return of(null);
        }
        const reference = params.get('projectRef') ?? '';
        return this.projects.list().pipe(
          switchMap(projects => {
            if (this.auth.session() !== session) return of(null);
            const visible = projects.filter(project => project.tenantId === session.user.tenantId);
            const byId = visible.find(project => project.id === reference);
            const candidates = byId ? [byId] : visible.filter(project => compact(project.name) === compact(reference));
            if (!reference || candidates.length !== 1) {
              this.error.set('No se encontró un proyecto accesible con esa referencia.'); return of(null);
            }
            const project = candidates[0];
            this.project.set(project);
            // Only the server-supplied identifier crosses the inventory integration boundary.
            return this.inventory.load(project.id).pipe(map(snapshot => this.auth.session() === session ? snapshot : null));
          }),
          catchError(() => {
            this.error.set('No se pudo cargar el inventario. Inténtalo nuevamente más tarde.');
            return of(null);
          })
        );
      }), takeUntilDestroyed()
    ).subscribe(snapshot => { this.snapshot.set(snapshot); this.loading.set(false); });
  }
  openOperation(mode: InventoryOperation, event: Event): void {
    this.operationTrigger = event.currentTarget as HTMLElement;
    this.operation.set(mode);
  }
}

function compact(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}
