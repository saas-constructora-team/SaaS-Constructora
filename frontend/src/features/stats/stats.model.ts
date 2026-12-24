/** Contrato idéntico a `projects/interfaces/StatsResponse` del backend. */

export interface StatsResponse {
  companyId: string;
  summary: StatsSummary;
  tasksByStage: MetricValue[];
  tasksByStatus: MetricValue[];
  projectsByStatus: MetricValue[];
  tasksByProject: MetricValue[];
  projectProgress: ProjectProgressStat[];
}

export interface StatsSummary {
  totalProjects: number;
  activeProjects: number;
  totalStages: number;
  totalTasks: number;
  completedTasks: number;
  lateTasks: number;
  tasksWithoutStage: number;
  completionRate: number;
  /** Presupuesto estimado en miles de pesos. */
  estimatedBudgetThousands: number;
}

export interface MetricValue {
  key: string;
  label: string;
  value: number;
  /** Token Sage (`SAGE`, `ACCENT`, …) o color hex configurado para un estado. */
  color: string | null;
}

export interface ProjectProgressStat {
  projectId: string;
  name: string;
  status: string;
  currentStage: string | null;
  totalTasks: number;
  completedTasks: number;
  progressPercent: number;
}
