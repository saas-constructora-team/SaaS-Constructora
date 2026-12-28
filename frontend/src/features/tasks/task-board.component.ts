import { TaskBoardSync } from './application/task-board-sync';
import { TaskResourcesComponent } from './task-resources.component';
import { taskFileError } from './task-attachment.model';
import { CommonModule } from '@angular/common';
import {
  Component,
  Injector,
  OnDestroy,
  OnInit,
  WritableSignal,
  computed,
  effect,
  afterNextRender,
  inject,
  isDevMode,
  signal,
  untracked
} from '@angular/core';
import { LucideGripVertical, LucidePalette, LucidePlus, LucideSearch, LucideSquarePen, LucideX } from '@lucide/angular';
import { watchProjectChanges } from '@features/projects';
import { AuthService } from '@features/identity';
import { RealtimeService } from '@shared/api/realtime.service';
import { ActiveProjectService } from '@features/projects';
import { Project, ProjectAssignment, StageColor, UpdateStageColorsRequest } from '@contracts/project';
import { ProjectService, projectErrorMessage } from '@features/projects';
import { STAGE_COLORS, stageColorToken as resolveStageColorToken, stageNameKey } from '@features/projects';
import { ProjectStagesComponent } from '@features/projects';
import {
  AreaDetails,
  AreaTipo,
  BoardStage,
  CapituloPresupuestal,
  CategoriaInsumo,
  CreateTaskRequest,
  Disciplina,
  PermisoSst,
  Task,
  TaskArea,
  TaskBoard,
  TaskStatusInfo,
  TipoDocumentoContable,
  UnidadMedida
} from './task.model';
import { TaskService, taskErrorMessage } from './task.service';
import { StyledSelectComponent, StyledSelectOption } from '@shared/components/styled-select.component';
import { catchError, forkJoin, of } from 'rxjs';
import { SageAlertService } from '@shared/components/sage-alert.service';

interface BoardColumn {
  key: string;
  name: string;
  order: number;
  color: StageColor;
  stages: BoardStage[];
  tasks: Task[];
}

/** Columna de estado dentro de la etapa seleccionada; agrupa estados de igual nombre entre proyectos. */
interface StatusColumn {
  key: string;
  name: string;
  order: number;
  token: string;
  tasks: Task[];
}

interface ProjectOption {
  id: string;
  name: string;
}

interface StageOption {
  key: string;
  label: string;
}

/** Borrador de los 19 campos específicos del área, tal como los acepta la API. */
interface AreaDetailsDraft {
  frenteObra: string;
  capituloPresupuestal: string;
  unidadMedida: string;
  cantidadProgramada: string;
  contratistaId: string;
  requierePermisoSst: boolean;
  permisosSst: string[];
  codigoRequisicion: string;
  fechaRequeridaEnObra: string;
  categoriaInsumo: string;
  presupuestoEstimado: string;
  proveedorSugerido: string;
  disciplina: string;
  codigoPlano: string;
  versionPlano: string;
  entidad: string;
  numeroRadicado: string;
  tipoDocumento: string;
  numeroDocumento: string;
  monto: string;
}

/** Campos del alta además de proyecto, título y descripción. */
interface TaskFormExtras {
  stageId: string;
  statusId: string;
  areaId: string;
  assigneeUserId: string;
  validatorUserId: string;
  fechaFinPrevista: string;
  details: AreaDetailsDraft;
}

const NO_STAGE_KEY = '__sin_etapa__';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CAPITULOS: CapituloPresupuestal[] = [
  'CIMENTACION',
  'ESTRUCTURA',
  'MAMPOSTERIA',
  'ACABADOS',
  'INSTALACIONES',
  'OTRO'
];
const UNIDADES: UnidadMedida[] = ['M2', 'M3', 'ML', 'KG', 'UNIDAD', 'GLOBAL'];
const PERMISOS_SST: PermisoSst[] = ['TRABAJO_EN_ALTURAS', 'ESPACIO_CONFINADO', 'TRABAJO_EN_CALIENTE', 'OTRO'];
const CATEGORIAS_INSUMO: CategoriaInsumo[] = ['MATERIALES', 'ALQUILER_MAQUINARIA', 'HERRAMIENTAS', 'DOTACION_EPP'];
const DISCIPLINAS: Disciplina[] = ['ARQUITECTONICO', 'ESTRUCTURAL', 'HIDROSANITARIO', 'ELECTRICO', 'REDES_GAS'];
const TIPOS_DOCUMENTO: TipoDocumentoContable[] = ['FACTURA', 'ACTA_CORTE_OBRA', 'ANTICIPO', 'CUENTA_COBRO'];
function emptyDetails(): AreaDetailsDraft {
  return {
    frenteObra: '',
    capituloPresupuestal: '',
    unidadMedida: '',
    cantidadProgramada: '',
    contratistaId: '',
    requierePermisoSst: false,
    permisosSst: [],
    codigoRequisicion: '',
    fechaRequeridaEnObra: '',
    categoriaInsumo: '',
    presupuestoEstimado: '',
    proveedorSugerido: '',
    disciplina: '',
    codigoPlano: '',
    versionPlano: '',
    entidad: '',
    numeroRadicado: '',
    tipoDocumento: '',
    numeroDocumento: '',
    monto: ''
  };
}

/** Convierte los detalles devueltos por la API al borrador editable del formulario. */
function detailsFromTask(details: AreaDetails | null): AreaDetailsDraft {
  const draft = emptyDetails();
  if (!details) return draft;

  const numeric = (value: number | null): string => (value == null ? '' : String(value));
  draft.frenteObra = details.frenteObra ?? '';
  draft.capituloPresupuestal = details.capituloPresupuestal ?? '';
  draft.unidadMedida = details.unidadMedida ?? '';
  draft.cantidadProgramada = numeric(details.cantidadProgramada);
  draft.contratistaId = details.contratistaId ?? '';
  draft.requierePermisoSst = details.requierePermisoSst;
  draft.permisosSst = [...(details.permisosSst ?? [])];
  draft.codigoRequisicion = details.codigoRequisicion ?? '';
  draft.fechaRequeridaEnObra = details.fechaRequeridaEnObra ?? '';
  draft.categoriaInsumo = details.categoriaInsumo ?? '';
  draft.presupuestoEstimado = numeric(details.presupuestoEstimado);
  draft.proveedorSugerido = details.proveedorSugerido ?? '';
  draft.disciplina = details.disciplina ?? '';
  draft.codigoPlano = details.codigoPlano ?? '';
  draft.versionPlano = details.versionPlano ?? '';
  draft.entidad = details.entidad ?? '';
  draft.numeroRadicado = details.numeroRadicado ?? '';
  draft.tipoDocumento = details.tipoDocumento ?? '';
  draft.numeroDocumento = details.numeroDocumento ?? '';
  draft.monto = numeric(details.monto);
  return draft;
}

function emptyExtras(): TaskFormExtras {
  return {
    stageId: '',
    statusId: '',
    areaId: '',
    assigneeUserId: '',
    validatorUserId: '',
    fechaFinPrevista: '',
    details: emptyDetails()
  };
}

/** Traduce el nombre del estado a un token de la paleta Sage. */
function statusToneToken(name: string): string {
  const key = name.toLowerCase();
  if (/hecho|terminad|complet|finaliz|aprobad/.test(key)) return '--sage-accent';
  if (/curso|proceso|revisi/.test(key)) return '--sage-chart-lavender';
  if (/pendiente|por hacer|bloquead/.test(key)) return '--sage-chart-sand';
  return '--sage-chart-sage';
}

function inputValue(event: Event): string {
  return (event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
}

function inputChecked(event: Event): boolean {
  return (event.target as HTMLInputElement).checked;
}

/**
 * Tablero global de tareas. Las columnas son etapas (las de todos los proyectos
 * con el mismo nombre se presentan juntas) y cada tarjeta indica su proyecto.
 * Permite crear y editar tareas, y moverlas entre etapas del mismo proyecto.
 */
@Component({
  selector: 'app-task-board',
  standalone: true,
  imports: [
    CommonModule,
    TaskResourcesComponent,
    ProjectStagesComponent,
    LucideGripVertical,
    LucidePalette,
    LucidePlus,
    LucideSearch,
    LucideSquarePen,
    LucideX,
    StyledSelectComponent
  ],
  providers: [TaskBoardSync],
  template: `
    <div class="page-shell board-page">
      <header class="topbar">
        <div class="topbar-actions">
          <button
            type="button"
            class="sage-button sage-button--primary"
            (click)="openAdd(selectedColumn() ?? emptyColumn)"
          >
            <svg lucidePlus [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
            Nueva tarea
          </button>
        </div>
      </header>

      @if (stale()) {
        <p class="muted board-stale-notice" role="status">El tablero puede estar desactualizado</p>
      }
      @if (loading()) {
        <p class="muted" role="status">Cargando tablero…</p>
      }

      <section class="board-toolbar" aria-label="Filtros del tablero">
        <label class="board-field board-search">
          <span class="field-label">Buscar tarea</span>
          <span class="search-field">
            <svg lucideSearch [size]="20" [strokeWidth]="1.8" aria-hidden="true"></svg>
            <input
              type="search"
              class="sage-input"
              placeholder="Buscar por título o descripción"
              [value]="search()"
              (input)="onSearch($event)"
            />
          </span>
        </label>
      </section>

      @if (!loading() && columns().length === 0) {
        <div class="empty-state" role="status">
          <h2 class="board-empty-title">Todavía no hay tareas para mostrar</h2>
          <p class="muted">Cuando los proyectos tengan etapas y tareas, aparecerán aquí.</p>
        </div>
      } @else {
        <div class="board-field stage-selector">
          <span class="field-label">Etapa</span>
          <app-styled-select
            ariaLabel="Etapas del tablero"
            [options]="stageTabOptions()"
            [selectedValue]="selectedColumn()?.key ?? ''"
            (valueChange)="selectStage($event)"
          />
        </div>

        @if (selectedColumn(); as stage) {
          <section
            class="stage-panel"
            role="tabpanel"
            [attr.aria-label]="'Tareas de la etapa ' + stage.name"
            [style.--stage-color]="'var(' + stageColorToken(stage.color) + ')'"
          >
            <header class="stage-panel-header">
              <span class="stage-color-dot" aria-hidden="true"></span>
              <h2>{{ stage.name }}</h2>
              @if (stage.stages.length > 1) {
                <span class="board-column-meta">{{ stage.stages.length }} etapas de proyectos</span>
              }
              <span class="stage-panel-actions">
                <button
                  type="button"
                  class="stage-color-trigger"
                  [attr.aria-label]="'Editar etapas de ' + stage.name"
                  [disabled]="stage.stages.length === 0"
                  (click)="editProjectStages(stage)"
                >
                  <svg lucidePalette [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                </button>

                @if (addProjects(stage).length === 0) {
                  <span class="board-column-closed">Etapa cerrada: no permite nuevas tareas.</span>
                }
              </span>
            </header>

            <div class="board-scroll">
              <div class="board-grid" role="list" aria-label="Estados de la etapa">
                @for (column of statusColumns(); track column.key) {
                  <section
                    class="board-column"
                    [class.board-column--over]="dropTarget() === column.key"
                    [style.--stage-color]="'var(' + column.token + ')'"
                    role="listitem"
                    [attr.aria-label]="column.name"
                    (dragover)="onDragOver($event, column)"
                    (dragleave)="onDragLeave($event, column)"
                    (drop)="onDrop($event, column)"
                  >
                    <header class="board-column-header">
                      <span class="stage-color-dot" aria-hidden="true"></span>
                      <h2>{{ column.name }}</h2>
                      <span class="board-count" [attr.aria-label]="column.tasks.length + ' tareas'">
                        {{ column.tasks.length }}
                      </span>
                    </header>
                    <div class="board-cards">
                      @for (task of column.tasks; track task.id) {
                        <article
                          class="task-card"
                          [class.task-card--dragging]="draggedTaskId() === task.id"
                          [class.task-card--pending]="isMovePending(task.id)"
                          [attr.aria-busy]="isMovePending(task.id)"
                          [attr.draggable]="isMovePending(task.id) ? 'false' : 'true'"
                          (click)="openEdit(task)"
                          (dragstart)="onDragStart($event, task.id)"
                          (dragend)="onDragEnd()"
                        >
                          <div class="task-card-head">
                            <h3 class="task-title">
                              <button
                                type="button"
                                class="task-detail-trigger"
                                [attr.aria-label]="'Ver y editar ' + task.title"
                              >
                                {{ task.title }}
                              </button>
                            </h3>
                            <div class="task-card-actions">
                              @if (isMovePending(task.id)) {
                                <span class="task-pending-badge" role="status">Guardando…</span>
                              }
                              <svg
                                lucideGripVertical
                                class="drag-handle"
                                [size]="16"
                                [strokeWidth]="1.8"
                                aria-hidden="true"
                              ></svg>
                            </div>
                          </div>
                          <div class="task-meta">
                            <span class="area-pill">
                              <span class="area-dot" aria-hidden="true"></span>Área: {{ task.area?.name ?? 'Sin área' }}
                            </span>
                          </div>
                          <div class="task-stage-field" (click)="$event.stopPropagation()">
                            <span class="field-label">Etapa</span>
                            <app-styled-select
                              [ariaLabel]="'Mover ' + task.title + ' a otra etapa'"
                              [options]="stageOptionsFor(task)"
                              [selectedValue]="stageColumnKeyFor(task)"
                              [disabled]="movingTaskId() === task.id"
                              (valueChange)="onTaskStageChange($event, task)"
                            />
                          </div>
                        </article>
                      } @empty {
                        <p class="board-empty-column">Sin tareas en este estado.</p>
                      }
                    </div>
                  </section>
                }
              </div>
            </div>
          </section>
        }
      }

      @if (addingIn()) {
        <div class="task-dialog-backdrop" (click)="closeAdd()">
          <section
            class="task-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-dialog-title"
            tabindex="-1"
            (click)="$event.stopPropagation()"
            (keydown.escape)="closeAdd()"
          >
            <header class="task-dialog-header">
              <div>
                <p class="brand">{{ editingTaskId() ? 'Editar tarea' : 'Nueva tarea' }}</p>
                <h2 id="task-dialog-title">
                  {{ editingTaskId() ? 'Modifica la tarea' : 'Completa la información de entrada' }}
                </h2>
                <p class="task-dialog-subtitle">
                  @if (editingTaskId()) {
                    Actualiza los campos conservando el proyecto y la etapa actuales.
                  } @else {
                    Los campos del área aparecen según el tipo seleccionado.
                  }
                </p>
              </div>
              <button type="button" class="dialog-close" aria-label="Cerrar formulario" (click)="closeAdd()">
                <svg lucideX [size]="20" [strokeWidth]="1.8" aria-hidden="true"></svg>
              </button>
            </header>

            <form class="task-add-form" (submit)="submitAdd(emptyColumn, $event)">
              <div class="form-section">
                <h3>Datos de la tarea</h3>
                <div class="form-grid">
                  <label class="board-field">
                    <span class="field-label">Proyecto <span aria-hidden="true">*</span></span>
                    <app-styled-select
                      ariaLabel="Proyecto"
                      placeholder="Selecciona un proyecto"
                      [options]="projectSelectOptions()"
                      [selectedValue]="editingTaskId() ? newProjectId() : activeProject.projectId() || newProjectId()"
                      [disabled]="saving() || !!editingTaskId() || !!activeProject.projectId()"
                      (valueChange)="onNewProjectChange($event)"
                    />
                  </label>
                  <label class="board-field">
                    <span class="field-label">Etapa</span>
                    <app-styled-select
                      ariaLabel="Etapa"
                      [options]="stageSelectOptions()"
                      [selectedValue]="extras().stageId"
                      [disabled]="saving()"
                      (valueChange)="patchExtras('stageId', $event)"
                    />
                  </label>
                  <label class="board-field field--wide">
                    <span class="field-label">Título <span aria-hidden="true">*</span></span>
                    <input
                      type="text"
                      class="sage-input"
                      maxlength="150"
                      placeholder="¿Qué hay que hacer?"
                      required
                      autofocus
                      [value]="newTitle()"
                      [disabled]="saving()"
                      (input)="onNewTitle($event)"
                    />
                  </label>
                  <label class="board-field field--wide">
                    <span class="field-label">Descripción (opcional)</span>
                    <textarea
                      class="sage-input"
                      rows="2"
                      maxlength="2000"
                      [value]="newDescription()"
                      [disabled]="saving()"
                      (input)="onNewDescription($event)"
                    ></textarea>
                  </label>
                </div>
              </div>

              <div class="form-section">
                <h3>Planificación y responsables</h3>
                <div class="form-grid">
                  <label class="board-field">
                    <span class="field-label">Estado</span>
                    <app-styled-select
                      ariaLabel="Estado"
                      [options]="statusSelectOptions()"
                      [selectedValue]="extras().statusId"
                      [disabled]="saving()"
                      (valueChange)="patchExtras('statusId', $event)"
                    />
                  </label>
                  <label class="board-field">
                    <span class="field-label">Área</span>
                    <app-styled-select
                      ariaLabel="Área"
                      [options]="areaSelectOptions()"
                      [selectedValue]="extras().areaId"
                      [disabled]="saving()"
                      (valueChange)="onNewAreaChange($event)"
                    />
                  </label>
                  <label class="board-field">
                    <span class="field-label">Responsable</span>
                    <app-styled-select
                      ariaLabel="Responsable"
                      [options]="personSelectOptions()"
                      [selectedValue]="extras().assigneeUserId"
                      [disabled]="saving()"
                      (valueChange)="patchExtras('assigneeUserId', $event)"
                    />
                  </label>
                  <label class="board-field">
                    <span class="field-label">Validador</span>
                    <app-styled-select
                      ariaLabel="Validador"
                      [options]="personSelectOptions()"
                      [selectedValue]="extras().validatorUserId"
                      [disabled]="saving()"
                      (valueChange)="patchExtras('validatorUserId', $event)"
                    />
                  </label>
                  <label class="board-field">
                    <span class="field-label">Fecha fin prevista</span>
                    <input
                      type="date"
                      class="sage-input"
                      [value]="extras().fechaFinPrevista"
                      [disabled]="saving()"
                      (input)="patchExtras('fechaFinPrevista', inputValue($event))"
                    />
                  </label>
                </div>
              </div>

              @if (selectedAreaTipo()) {
                <div class="form-section">
                  <h3>Detalles del área · {{ selectedAreaTipoLabel() }}</h3>
                  <div class="form-grid">
                    @if (selectedAreaTipo() === 'OBRA_INGENIERIA') {
                      <label class="board-field">
                        <span class="field-label">Frente de obra</span>
                        <input
                          type="text"
                          class="sage-input"
                          maxlength="300"
                          [value]="extras().details.frenteObra"
                          (input)="patchDetail('frenteObra', inputValue($event))"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Capítulo presupuestal</span>
                        <app-styled-select
                          ariaLabel="Capítulo presupuestal"
                          [options]="capituloOptions"
                          [selectedValue]="extras().details.capituloPresupuestal"
                          (valueChange)="patchDetail('capituloPresupuestal', $event)"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Unidad de medida</span>
                        <app-styled-select
                          ariaLabel="Unidad de medida"
                          [options]="unidadOptions"
                          [selectedValue]="extras().details.unidadMedida"
                          (valueChange)="patchDetail('unidadMedida', $event)"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Cantidad programada</span>
                        <input
                          type="number"
                          min="0"
                          step="0.001"
                          class="sage-input"
                          [value]="extras().details.cantidadProgramada"
                          (input)="patchDetail('cantidadProgramada', inputValue($event))"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Contratista (UUID)</span>
                        <input
                          type="text"
                          class="sage-input"
                          [value]="extras().details.contratistaId"
                          (input)="patchDetail('contratistaId', inputValue($event))"
                        />
                      </label>
                      <div class="board-field field--wide">
                        <label class="check-option">
                          <input
                            type="checkbox"
                            [checked]="extras().details.requierePermisoSst"
                            (change)="patchDetail('requierePermisoSst', inputChecked($event))"
                          />
                          Requiere permiso SST
                        </label>
                        @if (extras().details.requierePermisoSst) {
                          <div class="check-group">
                            @for (permiso of permisosSst; track permiso) {
                              <label class="check-option">
                                <input
                                  type="checkbox"
                                  [checked]="extras().details.permisosSst.includes(permiso)"
                                  (change)="togglePermiso(permiso, inputChecked($event))"
                                />
                                {{ formatEnum(permiso) }}
                              </label>
                            }
                          </div>
                        }
                      </div>
                    }
                    @if (selectedAreaTipo() === 'COMPRAS_ALMACEN') {
                      <label class="board-field">
                        <span class="field-label">Código de requisición</span>
                        <input
                          type="text"
                          class="sage-input"
                          maxlength="80"
                          [value]="extras().details.codigoRequisicion"
                          (input)="patchDetail('codigoRequisicion', inputValue($event))"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Fecha requerida en obra</span>
                        <input
                          type="date"
                          class="sage-input"
                          [value]="extras().details.fechaRequeridaEnObra"
                          (input)="patchDetail('fechaRequeridaEnObra', inputValue($event))"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Categoría de insumo</span>
                        <app-styled-select
                          ariaLabel="Categoría de insumo"
                          [options]="categoriaInsumoOptions"
                          [selectedValue]="extras().details.categoriaInsumo"
                          (valueChange)="patchDetail('categoriaInsumo', $event)"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Presupuesto estimado</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          class="sage-input"
                          [value]="extras().details.presupuestoEstimado"
                          (input)="patchDetail('presupuestoEstimado', inputValue($event))"
                        />
                      </label>
                      <label class="board-field field--wide">
                        <span class="field-label">Proveedor sugerido</span>
                        <input
                          type="text"
                          class="sage-input"
                          maxlength="150"
                          [value]="extras().details.proveedorSugerido"
                          (input)="patchDetail('proveedorSugerido', inputValue($event))"
                        />
                      </label>
                    }
                    @if (selectedAreaTipo() === 'DISENO_ARQUITECTURA') {
                      <label class="board-field">
                        <span class="field-label">Disciplina</span>
                        <app-styled-select
                          ariaLabel="Disciplina"
                          [options]="disciplinaOptions"
                          [selectedValue]="extras().details.disciplina"
                          (valueChange)="patchDetail('disciplina', $event)"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Código de plano</span>
                        <input
                          type="text"
                          class="sage-input"
                          maxlength="80"
                          [value]="extras().details.codigoPlano"
                          (input)="patchDetail('codigoPlano', inputValue($event))"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Versión del plano</span>
                        <input
                          type="text"
                          class="sage-input"
                          maxlength="20"
                          [value]="extras().details.versionPlano"
                          (input)="patchDetail('versionPlano', inputValue($event))"
                        />
                      </label>
                    }
                    @if (selectedAreaTipo() === 'LEGAL_TRAMITES') {
                      <label class="board-field">
                        <span class="field-label">Entidad</span>
                        <input
                          type="text"
                          class="sage-input"
                          maxlength="150"
                          [value]="extras().details.entidad"
                          (input)="patchDetail('entidad', inputValue($event))"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Número de radicado</span>
                        <input
                          type="text"
                          class="sage-input"
                          maxlength="80"
                          [value]="extras().details.numeroRadicado"
                          (input)="patchDetail('numeroRadicado', inputValue($event))"
                        />
                      </label>
                    }
                    @if (selectedAreaTipo() === 'CONTABILIDAD_FINANZAS') {
                      <label class="board-field">
                        <span class="field-label">Tipo de documento</span>
                        <app-styled-select
                          ariaLabel="Tipo de documento"
                          [options]="tipoDocumentoOptions"
                          [selectedValue]="extras().details.tipoDocumento"
                          (valueChange)="patchDetail('tipoDocumento', $event)"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Número de documento</span>
                        <input
                          type="text"
                          class="sage-input"
                          maxlength="80"
                          [value]="extras().details.numeroDocumento"
                          (input)="patchDetail('numeroDocumento', inputValue($event))"
                        />
                      </label>
                      <label class="board-field">
                        <span class="field-label">Monto</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          class="sage-input"
                          [value]="extras().details.monto"
                          (input)="patchDetail('monto', inputValue($event))"
                        />
                      </label>
                    }
                  </div>
                </div>
              }

              @if (!editingTaskId()) {
                <label class="board-field" for="task-creation-files">
                  <span class="field-label">Archivos adjuntos (opcional)</span>
                  <input
                    id="task-creation-files"
                    class="sage-input"
                    type="file"
                    multiple
                    [disabled]="saving()"
                    (change)="selectCreationFiles($event)"
                  />
                  <span class="muted">Máximo 50 MiB por archivo. Se subirán después de crear la tarea.</span>
                </label>
                @if (creationFileError()) {
                  <p class="form-error" role="alert">{{ creationFileError() }}</p>
                }
                <ul>
                  @for (file of creationFiles(); track $index) {
                    <li>{{ file.name }}</li>
                  }
                </ul>
              }
              <div class="task-add-actions">
                <button
                  type="submit"
                  class="sage-button sage-button--primary"
                  [disabled]="saving() || !newTitle().trim() || !(activeProject.projectId() || newProjectId())"
                >
                  {{ saving() ? 'Guardando…' : editingTaskId() ? 'Guardar cambios' : 'Guardar tarea' }}
                </button>
                <button type="button" class="sage-button sage-button--ghost" [disabled]="saving()" (click)="closeAdd()">
                  Cancelar
                </button>
              </div>
            </form>
          </section>
        </div>
      }
      @if (stageEditorOpen() && editingProject(); as project) {
        <div class="stage-editor-backdrop" (click)="closeStageEditor()">
          <section
            class="stage-editor-modal projects-page"
            role="dialog"
            aria-modal="true"
            aria-label="Editar etapas del proyecto"
            tabindex="-1"
            (click)="$event.stopPropagation()"
            (keydown.escape)="closeStageEditor()"
          >
            <app-project-stages [projectId]="project.id" [projectName]="project.name" (closed)="closeStageEditor()" />
          </section>
        </div>
      }
      @if (resourceTask(); as task) {
        <app-task-resources
          [task]="task"
          [initialFiles]="resourceFiles()"
          [createdNow]="resourcesCreatedNow()"
          (closed)="resourceTask.set(null)"
        />
      }
    </div>
  `,
  styles: [
    `
      .task-detail-trigger {
        border: 0;
        padding: 0;
        text-align: left;
        background: transparent;
        color: inherit;
        font: inherit;
        cursor: pointer;
      }
      .task-card--pending {
        opacity: 0.7;
        cursor: progress;
      }
      .task-pending-badge {
        font-size: 0.75rem;
        color: var(--sage-accent);
        white-space: nowrap;
      }
      .task-detail-trigger:hover {
        text-decoration: underline;
      }
      .task-detail-trigger:focus-visible {
        outline: 2px solid var(--sage-accent);
        outline-offset: 3px;
      }
    `
  ]
})
export class TaskBoardComponent implements OnInit, OnDestroy {
  private readonly tasks = inject(TaskService);
  private readonly projects = inject(ProjectService);
  private readonly realtime = inject(RealtimeService);
  private readonly sync = inject(TaskBoardSync);
  private readonly auth = inject(AuthService);
  /** `true` mientras el canal en tiempo real está caído. */
  readonly stale = this.sync.stale;
  private readonly injector = inject(Injector);
  readonly activeProject = inject(ActiveProjectService);
  private stopWatchingChanges: (() => void) | null = null;

  readonly stageEditorOpen = signal(false);
  readonly editingProject = signal<{ id: string; name: string } | null>(null);
  readonly resourceTask = signal<Task | null>(null);
  readonly resourceFiles = signal<File[]>([]);
  readonly resourcesCreatedNow = signal(false);
  readonly creationFiles = signal<File[]>([]);
  readonly creationFileError = signal<string | null>(null);

  showResources(task: Task, files: File[] = [], createdNow = false): void {
    this.resourceFiles.set(files);
    this.resourcesCreatedNow.set(createdNow);
    this.resourceTask.set(task);
  }
  selectCreationFiles(event: Event): void {
    const files = Array.from((event.target as HTMLInputElement).files ?? []);
    this.creationFiles.set(files);
    this.creationFileError.set(taskFileError(files));
  }

  readonly noStageKey = NO_STAGE_KEY;
  readonly emptyColumn: BoardColumn = {
    key: NO_STAGE_KEY,
    name: 'Sin etapa',
    order: Number.MAX_SAFE_INTEGER,
    color: 'SAGE',
    stages: [],
    tasks: []
  };

  readonly stageColors = STAGE_COLORS;
  readonly capitulos = CAPITULOS;
  readonly unidades = UNIDADES;
  readonly permisosSst = PERMISOS_SST;
  readonly categoriasInsumo = CATEGORIAS_INSUMO;
  readonly disciplinas = DISCIPLINAS;
  readonly tiposDocumento = TIPOS_DOCUMENTO;

  readonly projectsList = signal<Project[]>([]);
  readonly board = signal<TaskBoard>({ stages: [], tasks: [], truncated: false });
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  private readonly alerts = inject(SageAlertService);
  private readonly errorToast = this.alerts.toastOnMessage(this.error, 'error', 'No se pudo cargar el tablero');
  private readonly actionErrorToast = this.alerts.toastOnMessage(
    this.actionError,
    'error',
    'No se pudo completar la acción'
  );
  private readonly truncatedToast = this.alerts.toastOnMessage(
    computed(() =>
      this.board().truncated ? 'Mostrando las tareas más recientes. Filtra por proyecto para ver el resto.' : null
    ),
    'info'
  );
  readonly search = signal('');

  readonly statuses = signal<TaskStatusInfo[]>([]);
  readonly areas = signal<TaskArea[]>([]);
  readonly assignments = signal<ProjectAssignment[]>([]);

  readonly addingIn = signal<string | null>(null);
  readonly editingTaskId = signal<string | null>(null);
  readonly newTitle = signal('');
  readonly newDescription = signal('');
  readonly newProjectId = signal('');
  readonly extras = signal<TaskFormExtras>(emptyExtras());
  readonly saving = signal(false);
  readonly movingTaskId = signal<string | null>(null);
  readonly draggedTaskId = signal<string | null>(null);
  readonly dropTarget = signal<string | null>(null);
  readonly colorPickerFor = signal<string | null>(null);
  readonly colorSaving = signal<string | null>(null);
  readonly selectedStageKey = signal<string | null>(null);
  readonly statusesByProject = signal<Record<string, TaskStatusInfo[]>>({});

  readonly selectedAreaTipo = computed<AreaTipo | null>(
    () => this.areas().find(area => area.id === this.extras().areaId)?.tipo ?? null
  );

  readonly selectedAreaTipoLabel = computed(() => {
    const tipo = this.selectedAreaTipo();
    return tipo ? this.formatEnum(tipo) : '';
  });

  readonly capituloOptions = this.enumOptions(CAPITULOS);
  readonly unidadOptions = this.enumOptions(UNIDADES);
  readonly categoriaInsumoOptions = this.enumOptions(CATEGORIAS_INSUMO);
  readonly disciplinaOptions = this.enumOptions(DISCIPLINAS);
  readonly tipoDocumentoOptions = this.enumOptions(TIPOS_DOCUMENTO);

  readonly projectSelectOptions = computed<StyledSelectOption[]>(() => {
    const options = this.projectsList().map(project => ({ value: project.id, label: project.name }));
    const selected = this.activeProject.selectedProject();
    if (options.length === 0 && selected) options.push({ value: selected.id, label: selected.name });
    return options;
  });

  readonly stageTabOptions = computed<StyledSelectOption[]>(() =>
    this.columns().map(column => ({ value: column.key, label: `${column.name} (${column.tasks.length})` }))
  );
  readonly stageSelectOptions = computed<StyledSelectOption[]>(() =>
    this.stageOptions().map(option => ({ value: option.key, label: option.label }))
  );

  readonly statusSelectOptions = computed<StyledSelectOption[]>(() => [
    { value: '', label: 'Estado por defecto del proyecto' },
    ...this.statuses().map(status => ({ value: status.id, label: status.name }))
  ]);

  readonly areaSelectOptions = computed<StyledSelectOption[]>(() => [
    { value: '', label: 'Sin área' },
    ...this.areas().map(area => ({ value: area.id, label: area.name }))
  ]);

  readonly personSelectOptions = computed<StyledSelectOption[]>(() => [
    { value: '', label: 'Sin asignar' },
    ...this.assignments().map(person => ({
      value: person.userId,
      label: person.userFullName || person.userEmail || person.userId
    }))
  ]);

  /** Etapa elegida en las pestañas; si no existe (o aún no se eligió) se usa la primera. */
  readonly selectedColumn = computed<BoardColumn | null>(() => {
    const columns = this.columns();
    return columns.find(column => column.key === this.selectedStageKey()) ?? columns[0] ?? null;
  });

  /**
   * Columnas por estado de la etapa seleccionada. Se agrupan por nombre porque
   * cada proyecto tiene su propio catálogo; el catálogo cargado aporta los estados vacíos.
   */
  readonly statusColumns = computed<StatusColumn[]>(() => {
    const stage = this.selectedColumn();
    if (!stage) return [];
    const byKey = new Map<string, StatusColumn>();
    const ensure = (status: TaskStatusInfo): StatusColumn => {
      const key = stageNameKey(status.name);
      const existing = byKey.get(key);
      if (existing) {
        existing.order = Math.min(existing.order, status.order);
        return existing;
      }
      const column: StatusColumn = {
        key,
        name: status.name,
        order: status.order,
        token: statusToneToken(status.name),
        tasks: []
      };
      byKey.set(key, column);
      return column;
    };
    const projectIds = new Set(stage.stages.map(candidate => candidate.projectId));
    if (stage.key === NO_STAGE_KEY) {
      this.projectsList().forEach(project => projectIds.add(project.id));
    }
    const catalogs = this.statusesByProject();
    for (const projectId of projectIds) {
      (catalogs[projectId] ?? []).forEach(ensure);
    }
    for (const task of stage.tasks) {
      ensure(task.status).tasks.push(task);
    }
    return [...byKey.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'es'));
  });

  readonly stageOptions = computed<StageOption[]>(() => {
    const projectId = this.newProjectId();
    const currentStageId = this.editingTaskId() ? this.extras().stageId : '';
    const options: StageOption[] = [{ key: '', label: 'Sin etapa' }];
    for (const stage of this.board().stages) {
      if (stage.projectId !== projectId) continue;
      if (!stage.closed || stage.id === currentStageId) {
        options.push({ key: stage.id, label: stage.name });
      }
    }
    return options;
  });

  /** Agrupa por nombre de etapa; los IDs de etapa son propios de cada proyecto. */
  readonly columns = computed<BoardColumn[]>(() => {
    const current = this.board();
    if (current.stages.length === 0 && current.tasks.length === 0) {
      return [];
    }

    const byName = new Map<string, BoardStage[]>();
    for (const stage of current.stages) {
      const key = this.stageKey(stage.name);
      const group = byName.get(key) ?? [];
      group.push(stage);
      byName.set(key, group);
    }

    const stageKeyById = new Map<string, string>();
    const columns: BoardColumn[] = [];
    for (const [key, group] of byName) {
      for (const stage of group) {
        stageKeyById.set(stage.id, key);
      }
      columns.push({
        key,
        name: group[0].name,
        order: Math.min(...group.map(stage => stage.order)),
        color: group[0].color,
        stages: group,
        tasks: []
      });
    }
    const noStage: BoardColumn = {
      ...this.emptyColumn,
      stages: [],
      tasks: []
    };
    columns.push(noStage);
    const term = this.search().trim().toLowerCase();
    for (const task of current.tasks) {
      if (term && !task.title.toLowerCase().includes(term) && !(task.description ?? '').toLowerCase().includes(term)) {
        continue;
      }
      const key = task.stageId ? stageKeyById.get(task.stageId) : undefined;
      const column = columns.find(candidate => candidate.key === (key ?? noStage.key));
      if (!column) continue;
      column.tasks.push(task);
    }

    return columns.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'es'));
  });

  constructor() {
    this.sync.configure({
      // `TaskBoardSync` solo escribe tableros no nulos, por eso el tipo del componente es compatible.
      board: this.board as unknown as WritableSignal<TaskBoard | null>,
      draggedTaskId: this.draggedTaskId,
      reloadBoard: () => this.load({ silent: true }),
      currentUserId: () => this.auth.session()?.user.id ?? null,
      onStatusCatalogStale: () => this.refreshStatusCatalogs()
    });
    effect(() => {
      const message = this.sync.error();
      if (message) untracked(() => this.actionError.set(message));
    });
    effect(() => {
      // Se lee para que el effect se reejecute al cambiar de proyecto; el valor no se usa aquí.
      void this.activeProject.projectId();
      untracked(() => {
        this.closeAdd();
        this.load();
        this.watchRealtime();
      });
    });
  }

  ngOnInit(): void {
    this.projects.list().subscribe({
      next: list => this.projectsList.set(list),
      error: err => this.error.set(projectErrorMessage(err))
    });
  }

  ngOnDestroy(): void {
    this.stopWatchingChanges?.();
    this.stopWatchingChanges = null;
    this.sync.destroy();
  }

  /** El tablero se actualiza solo: el backend avisa y aquí se vuelve a consultar. */
  private watchRealtime(): void {
    this.stopWatchingChanges?.();
    this.stopWatchingChanges = watchProjectChanges(this.realtime, {
      projectId: this.activeProject.projectId() || undefined,
      sections: ['STAGE', 'TASK'],
      onBatch: (events, reconnected) => this.sync.handleBatch(events, reconnected)
    });
  }

  onSearch(event: Event): void {
    this.search.set(inputValue(event));
  }

  projectName(projectId: string): string {
    return this.projectsList().find(project => project.id === projectId)?.name ?? 'Proyecto';
  }

  stageColorToken(color: StageColor): string {
    return resolveStageColorToken(color);
  }

  toggleColorPicker(column: BoardColumn): void {
    this.colorPickerFor.set(this.colorPickerFor() === column.key ? null : column.key);
  }

  /** La columna agrupa etapas del mismo nombre: el color se aplica a todas ellas. */
  setStageColor(column: BoardColumn, color: StageColor): void {
    if (column.stages.length === 0 || this.colorSaving()) return;
    this.actionError.set(null);
    this.colorSaving.set(column.key);
    const request: UpdateStageColorsRequest = {
      stages: column.stages.map(stage => ({
        projectId: stage.projectId,
        stageId: stage.id,
        color
      }))
    };
    this.projects.updateStageColors(request).subscribe({
      next: () => {
        this.colorSaving.set(null);
        this.colorPickerFor.set(null);
        this.load();
      },
      error: err => {
        this.colorSaving.set(null);
        this.actionError.set(projectErrorMessage(err));
        // La BD no cambió: se descarta cualquier estado optimista y se recarga.
        this.load();
      }
    });
  }

  /** El color del backend se traduce a la paleta Sage; el texto nombra siempre el estado. */
  statusTone(task: Task): string {
    const name = task.status.name.toLowerCase();
    if (/hecho|terminad|complet|finaliz/.test(name)) return 'positive';
    if (/curso|proceso|revisi/.test(name)) return 'progress';
    if (/pendiente|por hacer|bloquead/.test(name)) return 'negative';
    return 'neutral';
  }

  /** Proyectos con una etapa abierta en esta columna; en «Sin etapa», todos los visibles. */
  addProjects(column: BoardColumn): ProjectOption[] {
    if (column.key === NO_STAGE_KEY) {
      return this.projectsList().map(project => ({ id: project.id, name: project.name }));
    }
    const seen = new Set<string>();
    return column.stages
      .filter(stage => {
        if (stage.closed || seen.has(stage.projectId)) return false;
        seen.add(stage.projectId);
        return true;
      })
      .map(stage => ({ id: stage.projectId, name: this.projectName(stage.projectId) }));
  }

  openAdd(column: BoardColumn): void {
    this.creationFiles.set([]);
    this.creationFileError.set(null);
    this.actionError.set(null);
    this.editingTaskId.set(null);
    this.addingIn.set(column.key);
    this.newTitle.set('');
    this.newDescription.set('');
    const options = this.addProjects(column);
    // Siempre prioriza el proyecto activo global (barra superior).
    const activeProjectId = this.activeProject.projectId();
    const preferred = activeProjectId || options[0]?.id || '';
    this.newProjectId.set(preferred);
    const stageId =
      column.key === NO_STAGE_KEY
        ? ''
        : (column.stages.find(stage => stage.projectId === preferred && !stage.closed)?.id ?? '');
    this.extras.set({ ...emptyExtras(), stageId });
    this.loadCatalogs(preferred);
  }

  openEdit(task: Task): void {
    this.actionError.set(null);
    this.editingTaskId.set(task.id);
    this.addingIn.set(this.stageColumnKeyFor(task));
    this.newTitle.set(task.title);
    this.newDescription.set(task.description ?? '');
    this.newProjectId.set(task.projectId);
    this.extras.set({
      stageId: task.stageId ?? '',
      statusId: task.status.id,
      areaId: task.area?.id ?? '',
      assigneeUserId: task.assignee?.userId ?? '',
      validatorUserId: task.validator?.userId ?? '',
      fechaFinPrevista: task.fechaFinPrevista ?? '',
      details: detailsFromTask(task.areaDetails)
    });
    this.loadCatalogs(task.projectId);
  }

  closeAdd(): void {
    this.creationFiles.set([]);
    this.creationFileError.set(null);
    this.addingIn.set(null);
    this.editingTaskId.set(null);
  }

  closeStageEditor(): void {
    this.stageEditorOpen.set(false);
    this.load();
  }

  editProjectStages(column: BoardColumn | null): void {
    if (!column || column.stages.length === 0) return;
    const projectId = column.stages[0].projectId;
    const projectName = this.projectName(projectId);
    this.editingProject.set({ id: projectId, name: projectName });
    this.stageEditorOpen.set(true);
  }

  onNewTitle(event: Event): void {
    this.newTitle.set(inputValue(event));
  }

  onNewDescription(event: Event): void {
    this.newDescription.set(inputValue(event));
  }

  onNewProjectChange(projectId: string): void {
    this.newProjectId.set(projectId);
    this.extras.update(current => ({
      ...current,
      stageId: '',
      statusId: '',
      areaId: '',
      assigneeUserId: '',
      validatorUserId: '',
      details: emptyDetails()
    }));
    this.loadCatalogs(projectId);
  }

  onNewAreaChange(areaId: string): void {
    this.extras.update(current => ({ ...current, areaId, details: emptyDetails() }));
  }

  patchExtras<K extends keyof TaskFormExtras>(key: K, value: TaskFormExtras[K]): void {
    this.extras.update(current => ({ ...current, [key]: value }));
  }

  patchDetail<K extends keyof AreaDetailsDraft>(key: K, value: AreaDetailsDraft[K]): void {
    this.extras.update(current => ({
      ...current,
      details: { ...current.details, [key]: value }
    }));
  }

  togglePermiso(permiso: PermisoSst, checked: boolean): void {
    this.extras.update(current => {
      const selected = current.details.permisosSst;
      const permisosSst = checked
        ? [...selected.filter(item => item !== permiso), permiso]
        : selected.filter(item => item !== permiso);
      return { ...current, details: { ...current.details, permisosSst } };
    });
  }

  inputValue(event: Event): string {
    return inputValue(event);
  }

  inputChecked(event: Event): boolean {
    return inputChecked(event);
  }

  formatEnum(value: string): string {
    return value
      .toLowerCase()
      .replaceAll('_', ' ')
      .replace(/(^|\s)\S/g, part => part.toUpperCase());
  }

  submitAdd(column: BoardColumn, event: Event): void {
    event.preventDefault();
    if (this.saving()) return;

    const files = this.editingTaskId() ? [] : this.creationFiles();
    this.creationFileError.set(taskFileError(files));
    if (this.creationFileError()) return;
    const title = this.newTitle().trim();
    const projectId = this.activeProject.projectId() || this.newProjectId();
    if (!title) {
      this.actionError.set('Escribe un título para la tarea.');
      return;
    }
    if (!projectId) {
      this.actionError.set('Selecciona un proyecto para la tarea (el proyecto activo se usa por defecto).');
      return;
    }
    // Catálogos necesarios para resolver referencias (evita conflictos por IDs nulos/obsoletos).
    if (!this.statuses().length) {
      this.actionError.set('No se pudieron cargar los estados del proyecto. Actualiza la página e inténtalo de nuevo.');
      this.loadCatalogs(projectId);
      return;
    }

    const extras = this.extras();
    const contratista = extras.details.contratistaId.trim();
    if (contratista && !UUID_PATTERN.test(contratista)) {
      this.actionError.set('El identificador del contratista debe ser un UUID válido.');
      return;
    }
    const allowedStageIds = this.stageOptions().map(option => option.key);
    const editingId = this.editingTaskId();
    let stageId: string | null = null;
    if (extras.stageId && allowedStageIds.includes(extras.stageId)) {
      stageId = extras.stageId;
    } else if (editingId) {
      stageId = this.board().tasks.find(task => task.id === editingId)?.stageId ?? null;
    }

    const areaId = extras.areaId || null;
    const allowedStatusIds = new Set(this.statuses().map(status => status.id));
    const statusId = extras.statusId && allowedStatusIds.has(extras.statusId) ? extras.statusId : null;
    if (extras.statusId && !statusId) {
      this.actionError.set('El estado seleccionado ya no es válido. Actualiza la página e inténtalo de nuevo.');
      this.loadCatalogs(projectId);
      return;
    }
    const assigneeUserId =
      extras.assigneeUserId && this.assignments().some(person => person.userId === extras.assigneeUserId)
        ? extras.assigneeUserId
        : null;
    const validatorUserId =
      extras.validatorUserId && this.assignments().some(person => person.userId === extras.validatorUserId)
        ? extras.validatorUserId
        : null;
    if ((extras.assigneeUserId && !assigneeUserId) || (extras.validatorUserId && !validatorUserId)) {
      this.actionError.set(
        'El responsable o validador seleccionado ya no está asignado al proyecto. Actualiza la página e inténtalo de nuevo.'
      );
      this.loadCatalogs(projectId);
      return;
    }
    if (extras.areaId && !this.areas().some(area => area.id === extras.areaId)) {
      this.actionError.set('El área seleccionada ya no es válida. Actualiza la página e inténtalo de nuevo.');
      this.loadCatalogs(projectId);
      return;
    }
    const request: CreateTaskRequest = {
      title,
      description: this.newDescription().trim() || null,
      statusId,
      areaId,
      assigneeUserId,
      validatorUserId,
      fechaFinPrevista: extras.fechaFinPrevista || null,
      areaDetails: areaId ? this.buildAreaDetails(extras.details, this.selectedAreaTipo()) : null,
      stageId
    };

    this.saving.set(true);
    this.actionError.set(null);
    const operation = editingId ? this.tasks.update(editingId, request) : this.tasks.create(projectId, request);
    operation.subscribe({
      next: task => {
        this.saving.set(false);
        this.closeAdd();
        this.load();
        if (!editingId && files.length) this.showResources(task, files, true);
      },
      error: err => {
        this.saving.set(false);
        this.actionError.set(taskErrorMessage(err));
        // Refresca catálogos: un 409/conflicto suele venir de una referencia desactualizada.
        this.loadCatalogs(projectId);
      }
    });
  }

  /** `true` mientras la tarea espera la confirmación de su último movimiento. */
  isMovePending(taskId: string): boolean {
    return this.sync.pendingTaskIds().has(taskId);
  }
  onDragStart(event: DragEvent, taskId: string): void {
    if (this.isMovePending(taskId)) {
      event.preventDefault();
      return;
    }
    this.draggedTaskId.set(taskId);
    event.dataTransfer?.setData('text/plain', taskId);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
    }
  }

  onDragEnd(): void {
    this.draggedTaskId.set(null);
    this.dropTarget.set(null);
  }

  selectStage(key: string): void {
    this.selectedStageKey.set(key);
    this.colorPickerFor.set(null);
  }

  onDragOver(event: DragEvent, column: StatusColumn): void {
    const taskId = this.draggedTaskId();
    if (!taskId || !this.canDropInto(taskId, column)) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    this.dropTarget.set(column.key);
  }

  onDragLeave(event: DragEvent, column: StatusColumn): void {
    const current = event.currentTarget as HTMLElement | null;
    const next = event.relatedTarget as Node | null;
    if (this.dropTarget() === column.key && (!current || !next || !current.contains(next))) {
      this.dropTarget.set(null);
    }
  }

  onDrop(event: DragEvent, column: StatusColumn): void {
    event.preventDefault();
    const taskId = event.dataTransfer?.getData('text/plain') || this.draggedTaskId();
    this.draggedTaskId.set(null);
    this.dropTarget.set(null);
    if (!taskId || !this.canDropInto(taskId, column)) return;
    const dropStart = isDevMode() ? performance.now() : null;
    this.changeStatus(taskId, column.key);
    if (dropStart !== null) this.logDropRepaint(dropStart);
  }

  /** Solo en desarrollo: registra el tiempo entre soltar y el repintado de la columna destino. */
  private logDropRepaint(dropStart: number): void {
    afterNextRender(
      () => console.debug(`[tablero] soltar→repintado: ${(performance.now() - dropStart).toFixed(1)} ms`),
      { injector: this.injector }
    );
  }

  /** Etapas a las que se puede mover la tarea: la actual y las abiertas de su proyecto. */
  stageOptionsFor(task: Task): StyledSelectOption[] {
    const currentKey = this.stageColumnKeyFor(task);
    return this.columns()
      .filter(column => column.key === currentKey || this.canMoveToStage(task, column))
      .map(column => ({ value: column.key, label: column.name }));
  }

  /** Estados del catálogo del proyecto de la tarea; si aún no cargó, solo el actual. */
  statusOptionsFor(task: Task): StyledSelectOption[] {
    const catalog = this.statusesByProject()[task.projectId] ?? [];
    const statuses = catalog.some(status => status.id === task.status.id) ? catalog : [...catalog, task.status];
    return [...statuses]
      .sort((a, b) => a.order - b.order)
      .map(status => ({ value: stageNameKey(status.name), label: status.name }));
  }

  statusKeyFor(task: Task): string {
    return stageNameKey(task.status.name);
  }

  onTaskStatusChange(statusKey: string, task: Task): void {
    if (statusKey === this.statusKeyFor(task)) return;
    this.changeStatus(task.id, statusKey);
  }

  stageColumnKeyFor(task: Task): string {
    if (!task.stageId) return NO_STAGE_KEY;
    const stage = this.board().stages.find(candidate => candidate.id === task.stageId);
    return stage ? this.stageKey(stage.name) : NO_STAGE_KEY;
  }

  onTaskStageChange(key: string, task: Task): void {
    const column = this.columns().find(candidate => candidate.key === key);
    if (!column || !this.canMoveToStage(task, column)) return;
    this.move(task.id, this.stageIdFor(task.id, column));
  }

  private canMoveToStage(task: Task, column: BoardColumn): boolean {
    if (this.movingTaskId()) return false;
    if (column.key === NO_STAGE_KEY) return true;
    return column.stages.some(stage => stage.projectId === task.projectId && !stage.closed);
  }

  /** Una tarea solo cambia a estados que existan en el catálogo de su proyecto. */
  private canDropInto(taskId: string, column: StatusColumn): boolean {
    const task = this.board().tasks.find(candidate => candidate.id === taskId);
    if (!task || this.movingTaskId()) return false;
    return this.statusFor(task, column.key) !== null;
  }

  private statusFor(task: Task, statusKey: string): TaskStatusInfo | null {
    const catalog = this.statusesByProject()[task.projectId] ?? [];
    return [...catalog, task.status].find(status => stageNameKey(status.name) === statusKey) ?? null;
  }

  /** Cambia el estado de forma optimista; `TaskBoardSync` confirma, revierte y expone el error. */
  private changeStatus(taskId: string, statusKey: string): void {
    if (this.movingTaskId() || this.sync.isPending(taskId)) return;
    const task = this.board().tasks.find(candidate => candidate.id === taskId);
    const status = task ? this.statusFor(task, statusKey) : null;
    if (!task || !status) {
      this.actionError.set('El proyecto de esta tarea no tiene ese estado.');
      return;
    }
    this.actionError.set(null);
    this.sync.move(task.id, status);
  }
  private enumOptions(values: readonly string[]): StyledSelectOption[] {
    return [
      { value: '', label: 'Sin seleccionar' },
      ...values.map(value => ({ value, label: this.formatEnum(value) }))
    ];
  }

  private stageIdFor(taskId: string, column: BoardColumn): string | null {
    if (column.key === NO_STAGE_KEY) return null;
    const task = this.board().tasks.find(candidate => candidate.id === taskId);
    return column.stages.find(stage => stage.projectId === task?.projectId && !stage.closed)?.id ?? null;
  }

  private move(taskId: string, stageId: string | null): void {
    if (this.movingTaskId()) return;
    this.movingTaskId.set(taskId);
    this.actionError.set(null);
    this.tasks.moveToStage(taskId, { stageId }).subscribe({
      next: () => {
        this.movingTaskId.set(null);
        this.load();
      },
      error: err => {
        this.movingTaskId.set(null);
        this.actionError.set(taskErrorMessage(err));
      }
    });
  }

  private stageKey(name: string): string {
    return stageNameKey(name);
  }

  /** Con `silent` no se muestra «Cargando» ni se limpia el error: el tablero actual sigue visible. */
  private load(options: { silent: boolean } = { silent: false }): void {
    if (!options.silent) {
      this.loading.set(true);
      this.error.set(null);
    }
    this.tasks.getBoard(this.activeProject.projectId() || null).subscribe({
      next: board => {
        this.board.set(board);
        if (!options.silent) this.loading.set(false);
        this.loadStatusCatalogs(board);
      },
      error: err => {
        if (!options.silent) this.loading.set(false);
        this.error.set(taskErrorMessage(err));
      }
    });
  }
  /** Fuerza volver a pedir el catálogo de estados (p. ej. tras un aviso de cambio de estados). */
  private refreshStatusCatalogs(): void {
    this.loadStatusCatalogs(this.board(), true);
  }
  /**
   * Catálogo de estados de cada proyecto del tablero, para mostrar columnas aunque estén vacías.
   * Solo se vuelve a pedir si cambia el conjunto de proyectos, falta algún catálogo o `force` es true.
   */
  private loadStatusCatalogs(board: TaskBoard, force = false): void {
    const projectIds = [
      ...new Set([...board.stages.map(stage => stage.projectId), ...board.tasks.map(task => task.projectId)])
    ];
    if (projectIds.length === 0) {
      this.statusesByProject.set({});
      return;
    }
    const cached = this.statusesByProject();
    const cachedIds = Object.keys(cached);
    const unchanged =
      cachedIds.length === projectIds.length && projectIds.every(projectId => (cached[projectId]?.length ?? 0) > 0);
    if (!force && unchanged) return;
    forkJoin(
      projectIds.map(projectId => this.tasks.listStatuses(projectId).pipe(catchError(() => of([] as TaskStatusInfo[]))))
    ).subscribe(lists => {
      this.statusesByProject.set(Object.fromEntries(projectIds.map((id, index) => [id, lists[index]])));
    });
  }
  private loadCatalogs(projectId: string): void {
    if (!projectId) {
      this.statuses.set([]);
      this.areas.set([]);
      this.assignments.set([]);
      return;
    }
    this.tasks.listStatuses(projectId).subscribe({
      next: list => {
        this.statuses.set(list);
        // Preselecciona el estado por defecto para evitar enviar una referencia vacía/ambigua.
        const current = this.extras().statusId;
        const exists = current && list.some(status => status.id === current);
        if (!exists) {
          const def = list.find(status => status.isDefault) ?? list[0];
          this.extras.update(e => ({ ...e, statusId: def?.id ?? '' }));
        }
      },
      error: err => this.actionError.set(projectErrorMessage(err))
    });
    this.tasks.listAreas(projectId).subscribe({
      next: list => this.areas.set(list),
      error: err => this.actionError.set(projectErrorMessage(err))
    });
    this.projects.listAssignments(projectId).subscribe({
      next: list => this.assignments.set(list),
      error: err => this.actionError.set(projectErrorMessage(err))
    });
  }

  /** Solo envía campos del tipo de área elegido: el backend rechaza los ajenos. */
  private buildAreaDetails(draft: AreaDetailsDraft, tipo: AreaTipo | null): AreaDetails | null {
    const payload: Record<string, unknown> = {};
    const text = (key: string, value: string): void => {
      const trimmed = value.trim();
      if (trimmed) payload[key] = trimmed;
    };
    const number = (key: string, value: string): void => {
      const trimmed = value.trim();
      if (!trimmed) return;
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed) && parsed >= 0) payload[key] = parsed;
    };
    const choice = (key: string, value: string): void => {
      if (value) payload[key] = value;
    };

    if (tipo === 'OBRA_INGENIERIA') {
      text('frenteObra', draft.frenteObra);
      choice('capituloPresupuestal', draft.capituloPresupuestal);
      choice('unidadMedida', draft.unidadMedida);
      number('cantidadProgramada', draft.cantidadProgramada);
      text('contratistaId', draft.contratistaId);
      if (draft.requierePermisoSst) {
        payload['requierePermisoSst'] = true;
        if (draft.permisosSst.length > 0) payload['permisosSst'] = draft.permisosSst;
      }
    } else if (tipo === 'COMPRAS_ALMACEN') {
      text('codigoRequisicion', draft.codigoRequisicion);
      text('fechaRequeridaEnObra', draft.fechaRequeridaEnObra);
      choice('categoriaInsumo', draft.categoriaInsumo);
      number('presupuestoEstimado', draft.presupuestoEstimado);
      text('proveedorSugerido', draft.proveedorSugerido);
    } else if (tipo === 'DISENO_ARQUITECTURA') {
      choice('disciplina', draft.disciplina);
      text('codigoPlano', draft.codigoPlano);
      text('versionPlano', draft.versionPlano);
    } else if (tipo === 'LEGAL_TRAMITES') {
      text('entidad', draft.entidad);
      text('numeroRadicado', draft.numeroRadicado);
    } else if (tipo === 'CONTABILIDAD_FINANZAS') {
      choice('tipoDocumento', draft.tipoDocumento);
      text('numeroDocumento', draft.numeroDocumento);
      number('monto', draft.monto);
    }

    return Object.keys(payload).length > 0 ? (payload as unknown as AreaDetails) : null;
  }
}
