/** API pública del feature `identity`: servicios, guards y contratos de sesión. */

export { AuthService, authErrorMessage } from './auth/auth.service';
export { LOGIN_LOADING_MIN_MS } from './auth/login-loading/login-loading.config';
export type { LoginResponse, TenantOption } from '@contracts/session';
export { InvitationService, invitationError } from './auth/invitation.service';
export { authGuard } from './application/auth.guard';
export { permissionGuard } from './application/permission.guard';
export { PermissionService } from './application/permission.service';
export { AccessService } from './application/access.service';
export { SectionAccessService } from './application/section-access.service';
export { routeRole } from './application/route-role.resolver';
export { SessionNavigationService } from './application/session-navigation.service';
export { UserService } from './users/user.service';
export type { UserSummary, UserDirectoryRecord } from './users/user.model';
