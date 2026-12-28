/** API pública del feature `projects`: servicios, estado activo y utilidades de etapas. */

export { ProjectService, projectErrorMessage } from './project.service';
export { ActiveProjectService } from './application/active-project.service';
export { watchProjectChanges } from './application/project-changes';
export type { WatchProjectChangesOptions } from './application/project-changes';
export { STAGE_COLORS, stageColorToken, stageNameKey } from './stage-colors';
export type { StageColorOption } from './stage-colors';
export { ProjectStagesComponent } from './project-stages.component';
