import { StageColor } from '@contracts/project';

/** Opción de color compartida por el editor de etapas y el tablero Kanban. */
export interface StageColorOption {
  value: StageColor;
  label: string;
  token: string;
}

/**
 * Única fuente de la paleta de etapas. El tablero y el formulario de etapas
 * usan estos mismos valores, etiquetas y tokens Sage para que un cambio de
 * color se vea igual en ambos sitios.
 */
export const STAGE_COLORS: readonly StageColorOption[] = [
  { value: 'SAGE', label: 'Salvia', token: '--sage-chart-sage' },
  { value: 'LAVENDER', label: 'Lavanda', token: '--sage-chart-lavender' },
  { value: 'SAND', label: 'Arena', token: '--sage-chart-sand' },
  { value: 'TOSCA', label: 'Tosca', token: '--sage-chart-tosca' },
  { value: 'ACCENT', label: 'Verde bosque', token: '--sage-accent' }
];

/** Traduce el color persistido por el backend a un token Sage. */
export function stageColorToken(color: StageColor): string {
  return STAGE_COLORS.find(option => option.value === color)?.token ?? '--sage-chart-sage';
}

/** Compara nombres de etapa como lo hace el tablero al agrupar columnas. */
export function stageNameKey(name: string): string {
  return name.trim().toLowerCase();
}
