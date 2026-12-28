/** Contrato idéntico a GET /api/projects/access (projects/interfaces/AccessResponse). */
export interface AccessCapabilities {
  administerUsers: boolean;
  managePermissions: boolean;
  createProjects: boolean;
  deleteProjects: boolean;
  managePersonnel: boolean;
  manageSiteLog: boolean;
  viewAssignmentCandidates: boolean;
  createTasks: boolean;
  viewInventory: boolean;
}

export interface AccessTenant {
  tenantId: string;
  name: string;
  role: string;
  capabilities: AccessCapabilities;
}

export interface AccessProject {
  id: string;
  tenantId: string;
  name: string;
  currentStageId: string | null;
}

export interface AccessResponse {
  tenants: AccessTenant[];
  projects: AccessProject[];
}
