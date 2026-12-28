import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  inject,
  signal
} from '@angular/core';
import { LucideGripVertical, LucidePalette } from '@lucide/angular';
import { watchProjectChanges } from './application/project-changes';
import { RealtimeService } from '@shared/api/realtime.service';
import { ProjectStage, StageColor, UpdateStageColorsRequest } from '@contracts/project';
import { catchError, forkJoin, of } from 'rxjs';
import { ProjectService, projectErrorMessage } from './project.service';
import { STAGE_COLORS, stageColorToken as resolveStageColorToken, stageNameKey } from './stage-colors';
import { SageAlertService } from '@shared/components/sage-alert.service';

/**
 * Etapas de un proyecto. El backend crea las seis etapas iniciales al
 * registrar el proyecto y permite agregar, renombrar y eliminar etapas.
 * ADMIN gestiona cualquier proyecto de su empresa; un MEMBER solo los
 * proyectos que tiene asignados.
 */
@Component({
  selector: 'app-project-stages',
  standalone: true,
  imports: [CommonModule, DragDropModule, LucideGripVertical, LucidePalette],
  template: `
    <section class="sage-panel">
      <header class="panel-header">
        <div>
          <h2 class="panel-title">Etapas del proyecto</h2>
          <p class="panel-subtitle">{{ projectName }}</p>
        </div>
        <button class="sage-button sage-button--ghost" type="button" (click)="closed.emit()">Cerrar</button>
      </header>

      <div class="stage-add">
        <label class="field-label" for="stage-new-name">Agregar etapa</label>
        <div class="stage-add-controls">
          <input
            class="sage-input"
            id="stage-new-name"
            type="text"
            maxlength="150"
            placeholder="Nombre de la etapa"
            [value]="newStageName()"
            [disabled]="saving()"
            (input)="onNewStageInput($event)"
            (keyup.enter)="addStage()"
          />
          <button
            class="sage-button sage-button--primary"
            type="button"
            [disabled]="saving() || newStageName().trim().length === 0"
            (click)="addStage()"
          >
            {{ saving() ? 'Guardando…' : 'Agregar' }}
          </button>
        </div>
      </div>

      @if (loading()) {
        <p class="muted">Cargando etapas…</p>
      } @else if (stages().length === 0) {
        <p class="muted">Este proyecto todavía no tiene etapas.</p>
      } @else {
        <ol class="stage-list" cdkDropList [cdkDropListDisabled]="saving()" (cdkDropListDropped)="onStageDrop($event)">
          @for (stage of stages(); track stage.id; let stageIndex = $index) {
            <li
              class="stage-item"
              cdkDrag
              [cdkDragDisabled]="saving()"
              [style.--stage-color]="'var(' + stageColorToken(stage.color) + ')'"
            >
              <button
                class="stage-drag-handle"
                type="button"
                cdkDragHandle
                [disabled]="saving()"
                [attr.aria-label]="'Mover etapa ' + stage.name"
                title="Arrastrar para reordenar"
              >
                <svg lucideGripVertical [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
              </button>
              <span class="stage-order">{{ stageIndex + 1 }}</span>
              <span class="stage-color-dot" aria-hidden="true"></span>

              @if (editingId() === stage.id) {
                <input
                  class="sage-input stage-input"
                  type="text"
                  maxlength="150"
                  [value]="editingName()"
                  [disabled]="saving()"
                  (input)="onEditingInput($event)"
                  (keyup.enter)="saveEditing(stage)"
                  (keyup.escape)="cancelEditing()"
                />
                <div class="stage-actions">
                  <button
                    class="sage-button sage-button--primary sage-button--small"
                    type="button"
                    [disabled]="saving() || editingName().trim().length === 0"
                    (click)="saveEditing(stage)"
                  >
                    Guardar
                  </button>
                  <button
                    class="sage-button sage-button--ghost sage-button--small"
                    type="button"
                    [disabled]="saving()"
                    (click)="cancelEditing()"
                  >
                    Cancelar
                  </button>
                </div>
              } @else {
                <span class="stage-name">{{ stage.name }}</span>
                <div class="stage-color-picker">
                  <button
                    class="stage-color-trigger"
                    type="button"
                    [attr.aria-label]="'Configurar color de ' + stage.name"
                    [attr.aria-expanded]="colorPickerFor() === stage.id"
                    [disabled]="colorSaving() !== null"
                    (click)="toggleColorPicker(stage.id)"
                  >
                    <svg lucidePalette [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                  </button>
                  @if (colorPickerFor() === stage.id) {
                    <div class="stage-color-menu" role="group" [attr.aria-label]="'Color de ' + stage.name">
                      @for (option of stageColors; track option.value) {
                        <button
                          type="button"
                          class="stage-color-option"
                          [class.stage-color-option--active]="stage.color === option.value"
                          [style.--swatch]="'var(' + option.token + ')'"
                          [attr.aria-label]="'Usar color ' + option.label"
                          [disabled]="colorSaving() !== null"
                          (click)="setStageColor(stage, option.value)"
                        >
                          <span class="stage-color-swatch" aria-hidden="true"></span>
                          <span>{{ option.label }}</span>
                        </button>
                      }
                    </div>
                  }
                </div>
                <div class="stage-actions">
                  <button
                    class="sage-button sage-button--ghost sage-button--small"
                    type="button"
                    [disabled]="saving()"
                    (click)="startEditing(stage)"
                  >
                    Editar
                  </button>
                  <button
                    class="sage-button sage-button--danger sage-button--small"
                    type="button"
                    [disabled]="saving()"
                    (click)="confirmDelete(stage)"
                  >
                    Eliminar
                  </button>
                </div>
              }
            </li>
          }
        </ol>
      }
    </section>
  `,
  styles: []
})
export class ProjectStagesComponent implements OnChanges, OnDestroy {
  private readonly projects = inject(ProjectService);
  private readonly realtime = inject(RealtimeService);
  private stopWatchingChanges: (() => void) | null = null;

  @Input({ required: true }) projectId!: string;
  @Input() projectName = '';
  @Output() readonly closed = new EventEmitter<void>();

  readonly stages = signal<ProjectStage[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  private readonly alerts = inject(SageAlertService);
  private readonly errorToast = this.alerts.toastOnMessage(this.error, 'error', 'Error en las etapas');
  private readonly noticeToast = this.alerts.toastOnMessage(this.notice, 'success');
  readonly newStageName = signal('');
  readonly editingId = signal<string | null>(null);
  readonly editingName = signal('');
  readonly stageColors = STAGE_COLORS;
  readonly colorPickerFor = signal<string | null>(null);
  readonly colorSaving = signal<string | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['projectId']) {
      this.cancelEditing();
      this.colorPickerFor.set(null);
      this.colorSaving.set(null);
      this.newStageName.set('');
      this.notice.set(null);
      this.stopWatchingChanges?.();
      this.load();
      this.stopWatchingChanges = watchProjectChanges(this.realtime, {
        projectId: this.projectId,
        sections: ['STAGE', 'PROJECT'],
        onReload: () => this.load()
      });
    }
  }

  ngOnDestroy(): void {
    this.stopWatchingChanges?.();
    this.stopWatchingChanges = null;
  }

  @HostListener('window:focus')
  onWindowFocus(): void {
    if (this.projectId) {
      this.load();
    }
  }

  onNewStageInput(event: Event): void {
    this.newStageName.set((event.target as HTMLInputElement).value);
  }

  onEditingInput(event: Event): void {
    this.editingName.set((event.target as HTMLInputElement).value);
  }

  /** Mismo token Sage que usa el tablero para la columna de esa etapa. */
  stageColorToken(color: StageColor): string {
    return resolveStageColorToken(color);
  }

  toggleColorPicker(stageId: string): void {
    this.colorPickerFor.set(this.colorPickerFor() === stageId ? null : stageId);
  }

  /**
   * Guarda el color con la misma transacción que el tablero. El tablero agrupa
   * las columnas por nombre de etapa, no por proyecto, así que se actualizan
   * todas las etapas con ese nombre de los proyectos visibles.
   */
  setStageColor(stage: ProjectStage, color: StageColor): void {
    if (this.colorSaving() !== null) {
      return;
    }
    if (stage.color === color) {
      this.colorPickerFor.set(null);
      return;
    }

    this.colorSaving.set(stage.id);
    this.error.set(null);
    this.notice.set(null);
    this.projects.list().subscribe({
      next: projects => {
        forkJoin(
          projects.map(project => this.projects.listStages(project.id).pipe(catchError(() => of<ProjectStage[]>([]))))
        ).subscribe({
          next: lists => {
            const targets = lists.flat().filter(item => stageNameKey(item.name) === stageNameKey(stage.name));
            if (targets.length === 0) {
              this.failColorChange(null);
              return;
            }
            const request: UpdateStageColorsRequest = {
              stages: targets.map(item => ({ projectId: item.projectId, stageId: item.id, color }))
            };
            this.projects.updateStageColors(request).subscribe({
              next: () => this.finishColorChange(targets.length),
              error: err => this.failColorChange(err)
            });
          },
          error: err => this.failColorChange(err)
        });
      },
      error: err => this.failColorChange(err)
    });
  }

  private finishColorChange(affected: number): void {
    this.colorSaving.set(null);
    this.colorPickerFor.set(null);
    this.notice.set(
      affected > 1 ? `Color actualizado en ${affected} etapas con este nombre.` : 'Color de la etapa actualizado.'
    );
    this.load();
  }

  private failColorChange(error: HttpErrorResponse | null): void {
    this.colorSaving.set(null);
    this.error.set(error ? projectErrorMessage(error) : 'No se pudo actualizar el color de la etapa.');
    // La petición es atómica: nada cambió en la BD, se recarga el estado real.
    this.load();
  }

  @HostListener('document:click', ['$event'])
  closeColorPickerOnOutsideClick(event: MouseEvent): void {
    if (event.target instanceof Element && event.target.closest('.stage-color-picker')) {
      return;
    }
    this.colorPickerFor.set(null);
  }

  /** Reordena optimistamente y deshace el cambio si el backend lo rechaza. */
  onStageDrop(event: CdkDragDrop<ProjectStage[]>): void {
    if (this.saving() || event.previousIndex === event.currentIndex) {
      return;
    }

    const previous = this.stages();
    const reordered = [...previous];
    moveItemInArray(reordered, event.previousIndex, event.currentIndex);
    this.cancelEditing();
    this.colorPickerFor.set(null);
    this.stages.set(reordered);
    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);

    this.projects
      .reorderStages(
        this.projectId,
        reordered.map(stage => stage.id)
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.notice.set('Orden de las etapas actualizado.');
          this.load();
        },
        error: err => {
          this.saving.set(false);
          this.stages.set(previous);
          this.error.set(projectErrorMessage(err));
        }
      });
  }

  addStage(): void {
    const name = this.newStageName().trim();
    if (!name || this.saving()) {
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.projects.createStage(this.projectId, { name }).subscribe({
      next: () => {
        this.saving.set(false);
        this.newStageName.set('');
        this.notice.set('Etapa agregada correctamente.');
        this.load();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(projectErrorMessage(err));
      }
    });
  }

  startEditing(stage: ProjectStage): void {
    this.error.set(null);
    this.notice.set(null);
    this.editingId.set(stage.id);
    this.editingName.set(stage.name);
  }

  cancelEditing(): void {
    this.editingId.set(null);
    this.editingName.set('');
  }

  saveEditing(stage: ProjectStage): void {
    const name = this.editingName().trim();
    if (!name || this.saving()) {
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.projects.updateStage(this.projectId, stage.id, { name }).subscribe({
      next: () => {
        this.saving.set(false);
        this.cancelEditing();
        this.notice.set('Etapa actualizada correctamente.');
        this.load();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(projectErrorMessage(err));
      }
    });
  }

  async confirmDelete(stage: ProjectStage): Promise<void> {
    const confirmed = await this.alerts.confirm({
      title: `¿Eliminar la etapa "${stage.name}"?`,
      text: 'Esta acción no se puede deshacer.',
      confirmText: 'Eliminar'
    });
    if (!confirmed || this.saving()) {
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.projects.deleteStage(this.projectId, stage.id).subscribe({
      next: () => {
        this.saving.set(false);
        if (this.editingId() === stage.id) {
          this.cancelEditing();
        }
        this.notice.set('Etapa eliminada correctamente.');
        this.load();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(projectErrorMessage(err));
      }
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.projects.listStages(this.projectId).subscribe({
      next: stages => {
        this.stages.set(stages);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(projectErrorMessage(err));
      }
    });
  }
}
