import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BarChart, PieChart } from 'echarts/charts';
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import type { EChartsCoreOption } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import { ActiveProjectService } from '@features/projects';
import { MetricValue, ProjectProgressStat, StatsResponse } from './stats.model';
import { StatsService, statsErrorMessage } from './stats.service';
import { SageAlertService } from '@shared/components/sage-alert.service';

// Solo se carga cuando se abre esta ruta: el arranque de la app no paga ECharts.
echarts.use([BarChart, PieChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

/**
 * Vista de estadísticas. El backend agrega todos los indicadores; aquí solo se
 * filtra por proyecto y se renderizan barras, donas y avance con ECharts.
 */
@Component({
  selector: 'app-stats',
  standalone: true,
  imports: [NgxEchartsDirective],
  providers: [provideEchartsCore({ echarts })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="stats-page">
      <div class="stats-toolbar">
        <button class="stats-refresh" type="button" [disabled]="loading()" (click)="refresh()">Actualizar</button>
      </div>

      @if (loading()) {
        <div class="stats-loading" role="status">Cargando indicadores…</div>
      }

      @if (stats(); as data) {
        <div class="kpi-grid">
          <article class="kpi-card">
            <span class="kpi-label">Empresa</span>
            <strong class="kpi-value kpi-value--text">{{ companyLabel(data.companyId) }}</strong>
            <span class="kpi-meta">{{ data.summary.totalProjects }} proyectos visibles</span>
          </article>
          <article class="kpi-card">
            <span class="kpi-label">Proyectos activos</span>
            <strong class="kpi-value">{{ data.summary.activeProjects }}</strong>
            <span class="kpi-meta">de {{ data.summary.totalProjects }} en total</span>
          </article>
          <article class="kpi-card">
            <span class="kpi-label">Tareas registradas</span>
            <strong class="kpi-value">{{ formatNumber(data.summary.totalTasks) }}</strong>
            <span class="kpi-meta">{{ data.summary.totalStages }} etapas configuradas</span>
          </article>
          <article class="kpi-card">
            <span class="kpi-label">Tareas terminadas</span>
            <strong class="kpi-value">{{ formatNumber(data.summary.completedTasks) }}</strong>
            <span class="kpi-meta">{{ data.summary.completionRate }}% de avance</span>
          </article>
          <article class="kpi-card kpi-card--alert">
            <span class="kpi-label">Tareas vencidas</span>
            <strong class="kpi-value">{{ formatNumber(data.summary.lateTasks) }}</strong>
            <span class="kpi-meta">{{ data.summary.tasksWithoutStage }} sin etapa</span>
          </article>
          <article class="kpi-card">
            <span class="kpi-label">Presupuesto estimado</span>
            <strong class="kpi-value">{{ formatNumber(data.summary.estimatedBudgetThousands) }}</strong>
            <span class="kpi-meta">miles de pesos</span>
          </article>
        </div>

        <div class="charts-grid">
          <article class="chart-card chart-card--wide">
            <header class="chart-header">
              <h2>Tareas por etapa</h2>
              <p>Distribución de la carga de trabajo en cada etapa del proceso.</p>
            </header>
            @if (data.tasksByStage.length) {
              <div class="chart-canvas chart-canvas--wide" echarts [options]="stageOptions()"></div>
            } @else {
              <p class="chart-empty">Sin etapas en el alcance seleccionado.</p>
            }
          </article>

          <article class="chart-card">
            <header class="chart-header">
              <h2>Tareas por estado</h2>
              <p>Estados configurados por el equipo de obra.</p>
            </header>
            @if (data.tasksByStatus.length) {
              <div class="chart-canvas" echarts [options]="statusOptions()"></div>
            } @else {
              <p class="chart-empty">Sin estados en el alcance seleccionado.</p>
            }
          </article>

          <article class="chart-card">
            <header class="chart-header">
              <h2>Tareas por proyecto</h2>
              <p>Volumen de trabajo comparado entre proyectos visibles.</p>
            </header>
            @if (data.tasksByProject.length) {
              <div class="chart-canvas" echarts [options]="projectOptions()"></div>
            } @else {
              <p class="chart-empty">Sin proyectos en el alcance seleccionado.</p>
            }
          </article>
        </div>

        <article class="chart-card chart-card--progress">
          <header class="chart-header">
            <h2>Avance por proyecto</h2>
            <p>Porcentaje de tareas terminadas sobre el total de cada proyecto.</p>
          </header>
          @if (data.projectProgress.length) {
            <div class="chart-canvas chart-canvas--wide" echarts [options]="progressOptions()"></div>
            <table class="progress-table">
              <thead>
                <tr>
                  <th>Proyecto</th>
                  <th>Etapa actual</th>
                  <th>Terminadas</th>
                  <th>Avance</th>
                </tr>
              </thead>
              <tbody>
                @for (row of data.projectProgress; track row.projectId) {
                  <tr>
                    <td>{{ row.name }}</td>
                    <td>{{ row.currentStage ?? 'Sin etapa' }}</td>
                    <td class="numeric">{{ row.completedTasks }}/{{ row.totalTasks }}</td>
                    <td class="numeric">
                      <span class="progress-track"><span [style.width.%]="row.progressPercent"></span></span>
                      {{ row.progressPercent }}%
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p class="chart-empty">Sin proyectos para mostrar el avance.</p>
          }
        </article>
      } @else if (!loading()) {
        <div class="stats-empty">No hay estadísticas disponibles para este alcance.</div>
      }
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .stats-page {
        display: grid;
        gap: 18px;
      }
      .stats-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: end;
        gap: 12px;
        padding: 18px 24px;
        background: var(--sage-surface);
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-card);
      }
      .stats-filter {
        display: grid;
        gap: 6px;
        min-width: 260px;
        flex: 1 1 280px;
      }
      .stats-filter > span {
        color: var(--sage-text-secondary);
        font: 500 12px/20px var(--sage-font-display);
      }
      .stats-select {
        width: 100%;
        padding: 10px 12px;
        color: var(--sage-text-primary);
        background: var(--sage-surface);
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-compact);
        font: 400 14px/1.4 var(--sage-font-display);
      }
      .stats-select:focus-visible,
      .stats-refresh:focus-visible {
        outline: 2px solid var(--sage-accent);
        outline-offset: 2px;
      }
      .stats-refresh {
        padding: 10px 18px;
        border: 0;
        border-radius: var(--sage-radius-pill);
        background: var(--sage-accent);
        color: var(--sage-surface);
        font: 500 14px/1.4 var(--sage-font-display);
        cursor: pointer;
        transition: background-color 160ms ease;
      }
      .stats-refresh:hover:not(:disabled) {
        background: var(--sage-accent-strong);
      }
      .stats-refresh:disabled {
        opacity: 0.6;
        cursor: default;
      }
      .stats-alert,
      .stats-empty,
      .stats-loading {
        padding: 14px 20px;
        border-radius: var(--sage-radius-compact);
        font: 500 14px/1.4 var(--sage-font-display);
      }
      .stats-alert {
        color: var(--sage-status-negative);
        background: var(--sage-surface-warm);
        border: 1px solid var(--sage-status-negative);
      }
      .stats-empty,
      .stats-loading {
        color: var(--sage-text-secondary);
        background: var(--sage-surface);
        border: 1px solid var(--sage-separator);
      }
      .kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
        gap: 12px;
      }
      .kpi-card {
        display: grid;
        gap: 8px;
        min-height: 132px;
        padding: 24px;
        background: var(--sage-surface);
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-card);
      }
      .kpi-label {
        color: var(--sage-text-secondary);
        font: 500 12px/20px var(--sage-font-display);
      }
      .kpi-value {
        color: var(--sage-text-primary);
        font: 500 36px/normal var(--sage-font-display);
        font-variant-numeric: tabular-nums;
      }
      .kpi-value--text {
        font-size: 20px;
        overflow-wrap: anywhere;
      }
      .kpi-card--alert .kpi-value {
        color: var(--sage-status-negative);
      }
      .kpi-meta {
        color: var(--sage-text-secondary);
        font: 500 12px/20px var(--sage-font-meta);
      }
      .charts-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }
      .chart-card {
        min-width: 0;
        padding: 24px;
        background: var(--sage-surface);
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-card);
      }
      .chart-card--wide,
      .chart-card--progress {
        grid-column: 1 / -1;
      }
      .chart-header {
        display: grid;
        gap: 6px;
        margin-bottom: 12px;
      }
      .chart-header h2 {
        margin: 0;
        color: var(--sage-text-primary);
        font: 500 20px/normal var(--sage-font-display);
      }
      .chart-header p {
        margin: 0;
        color: var(--sage-text-secondary);
        font: 400 14px/24px var(--sage-font-display);
      }
      .chart-canvas {
        width: 100%;
        height: 300px;
      }
      .chart-canvas--wide {
        height: 320px;
      }
      .chart-empty {
        color: var(--sage-text-secondary);
        font: 500 14px/24px var(--sage-font-display);
      }
      .progress-table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 16px;
      }
      .progress-table th,
      .progress-table td {
        padding: 10px 8px;
        text-align: left;
        border-bottom: 1px solid var(--sage-separator);
        color: var(--sage-text-primary);
        font: 500 14px/24px var(--sage-font-display);
      }
      .progress-table th {
        color: var(--sage-text-secondary);
        font-size: 12px;
      }
      .progress-table .numeric {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .progress-track {
        display: inline-block;
        width: 90px;
        height: 6px;
        margin-right: 8px;
        overflow: hidden;
        border-radius: var(--sage-radius-pill);
        background: var(--sage-accent-soft);
        vertical-align: middle;
      }
      .progress-track > span {
        display: block;
        height: 100%;
        background: var(--sage-accent);
      }
      @media (max-width: 900px) {
        .charts-grid {
          grid-template-columns: 1fr;
        }
        .chart-card--wide,
        .chart-card--progress {
          grid-column: auto;
        }
      }
    `
  ]
})
export class StatsComponent {
  private readonly statsService = inject(StatsService);
  private readonly activeProject = inject(ActiveProjectService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  private readonly alerts = inject(SageAlertService);
  private readonly errorToast = this.alerts.toastOnMessage(
    this.error,
    'error',
    'No se pudieron cargar los indicadores'
  );
  readonly stats = signal<StatsResponse | null>(null);

  readonly stageOptions = computed<EChartsCoreOption>(() => this.barOptions(this.stats()?.tasksByStage ?? []));
  readonly statusOptions = computed<EChartsCoreOption>(() => this.donutOptions(this.stats()?.tasksByStatus ?? []));
  readonly projectOptions = computed<EChartsCoreOption>(() => this.barOptions(this.stats()?.tasksByProject ?? []));
  readonly progressOptions = computed<EChartsCoreOption>(() =>
    this.progressOptionsFor(this.stats()?.projectProgress ?? [])
  );

  private readonly numberFormat = new Intl.NumberFormat('es-CO');

  constructor() {
    effect(() => {
      const projectId = this.activeProject.projectId();
      untracked(() => this.loadStats(projectId || null));
    });
  }

  refresh(): void {
    this.loadStats(this.activeProject.projectId() || null);
  }

  formatNumber(value: number): string {
    return this.numberFormat.format(value ?? 0);
  }

  companyLabel(companyId: string): string {
    return companyId.slice(0, 8).toUpperCase();
  }

  private loadStats(projectId: string | null): void {
    this.loading.set(true);
    this.error.set(null);
    this.statsService
      .get(projectId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.stats.set(response);
          this.loading.set(false);
        },
        error: error => {
          this.stats.set(null);
          this.error.set(statsErrorMessage(error));
          this.loading.set(false);
        }
      });
  }

  private barOptions(values: MetricValue[]): EChartsCoreOption {
    const textColor = this.cssColor('--sage-text-chart', '#45515C');
    return {
      animationDuration: 300,
      grid: { left: 8, right: 12, top: 16, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: this.cssColor('--sage-tooltip', '#E3E4EA'),
        textStyle: { color: this.cssColor('--sage-text-primary', '#201F23') }
      },
      xAxis: {
        type: 'category',
        data: values.map(value => value.label),
        axisLabel: { color: textColor, interval: 0, rotate: values.length > 4 ? 18 : 0, hideOverlap: true },
        axisLine: { lineStyle: { color: this.cssColor('--sage-separator', '#D9D9D9') } }
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: textColor },
        splitLine: { lineStyle: { color: this.cssColor('--sage-separator', '#D9D9D9') } }
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 36,
          data: values.map((value, index) => ({
            value: value.value,
            itemStyle: { color: this.resolveColor(value.color, index), borderRadius: [8, 8, 0, 0] }
          }))
        }
      ]
    } as EChartsCoreOption;
  }

  private donutOptions(values: MetricValue[]): EChartsCoreOption {
    const surface = this.cssColor('--sage-surface', '#FFFFFF');
    return {
      animationDuration: 300,
      tooltip: {
        trigger: 'item',
        backgroundColor: this.cssColor('--sage-tooltip', '#E3E4EA'),
        textStyle: { color: this.cssColor('--sage-text-primary', '#201F23') }
      },
      legend: {
        bottom: 0,
        textStyle: { color: this.cssColor('--sage-text-secondary', '#596269') }
      },
      series: [
        {
          type: 'pie',
          radius: ['52%', '76%'],
          center: ['50%', '46%'],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: surface, borderWidth: 2 },
          label: { color: this.cssColor('--sage-text-chart', '#45515C'), formatter: '{b}\n{c}' },
          data: values.map((value, index) => ({
            name: value.label,
            value: value.value,
            itemStyle: { color: this.resolveColor(value.color, index) }
          }))
        }
      ]
    } as EChartsCoreOption;
  }

  private progressOptionsFor(rows: ProjectProgressStat[]): EChartsCoreOption {
    const accent = this.cssColor('--sage-accent', '#4C6C5A');
    return {
      animationDuration: 300,
      grid: { left: 8, right: 32, top: 16, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (value: unknown) => `${value}%`,
        backgroundColor: this.cssColor('--sage-tooltip', '#E3E4EA'),
        textStyle: { color: this.cssColor('--sage-text-primary', '#201F23') }
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { color: this.cssColor('--sage-text-chart', '#45515C'), formatter: '{value}%' },
        splitLine: { lineStyle: { color: this.cssColor('--sage-separator', '#D9D9D9') } }
      },
      yAxis: {
        type: 'category',
        data: rows.map(row => row.name),
        axisLabel: { color: this.cssColor('--sage-text-chart', '#45515C') },
        axisLine: { lineStyle: { color: this.cssColor('--sage-separator', '#D9D9D9') } }
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 24,
          data: rows.map(row => ({
            value: row.progressPercent,
            itemStyle: { color: accent, borderRadius: [0, 8, 8, 0] }
          })),
          label: {
            show: true,
            position: 'right',
            formatter: '{c}%',
            color: this.cssColor('--sage-text-secondary', '#596269')
          }
        }
      ]
    } as EChartsCoreOption;
  }

  private resolveColor(raw: string | null, index: number): string {
    if (raw?.startsWith('#')) {
      return raw;
    }
    const tokens: Record<string, string> = {
      SAGE: this.cssColor('--sage-chart-sage', '#A4C8AE'),
      LAVENDER: this.cssColor('--sage-chart-lavender', '#B8BED5'),
      SAND: this.cssColor('--sage-chart-sand', '#E5D6B8'),
      TOSCA: this.cssColor('--sage-chart-tosca', '#C1D8DA'),
      ACCENT: this.cssColor('--sage-accent', '#4C6C5A')
    };
    return tokens[raw ?? ''] ?? Object.values(tokens)[index % 5];
  }

  private cssColor(token: string, fallback: string): string {
    return getComputedStyle(document.documentElement).getPropertyValue(token).trim() || fallback;
  }
}
