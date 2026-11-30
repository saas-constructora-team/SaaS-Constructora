import { AuthorizationUserResponse } from '../core/authorization.model';

export type UserSummary = AuthorizationUserResponse;

/**
 * Campos adicionales del contrato real `UserResponse` del backend que aún no
 * están publicados en `AuthorizationUserResponse`. Se declaran opcionales para
 * no endurecer el tipo de las respuestas antiguas ni romper los fixtures.
 */
export interface UserDirectoryRecord extends UserSummary {
  username?: string | null;
  canViewAssignmentCandidates?: boolean;
  canCreateTasks?: boolean;
}
