import { AcceptInvitationComponent } from '@features/identity/auth/accept-invitation.component';
import { Routes } from '@angular/router';
import { AuthComponent } from '@features/identity/auth/auth.component';
import { authGuard, permissionGuard } from '@features/identity';
import { PrivateShellComponent } from './shell/private-shell.component';
import { NavigationMessageComponent } from './pages/navigation-message.component';
import { routeRole } from '@features/identity';
import { ProjectListComponent } from '@features/projects/project-list.component';
import { SiteLogComponent } from '@features/site-log/site-log.component';
import { usersRoutes } from '@features/identity/users/users.routes';
import { sectionGuard } from './shell/section.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'app/proyectos' },
  { path: 'invitations/accept', component: AcceptInvitationComponent },
  { path: 'login', component: AuthComponent, data: { view: 'login' } },
  { path: 'registro', component: AuthComponent, data: { view: 'register' } },
  { path: 'recuperar-password', component: AuthComponent, data: { view: 'forgot' } },
  { path: 'reset-password', component: AuthComponent, data: { view: 'reset' } },
  {
    path: 'app',
    component: PrivateShellComponent,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'proyectos' },
      {
        path: 'dashboard',
        canActivate: [sectionGuard('dashboard')],
        loadComponent: () => import('@features/stats/stats.component').then(module => module.StatsComponent)
      },
      { path: 'proyectos', component: ProjectListComponent, resolve: { role: routeRole } },
      {
        path: 'inventario',
        canActivate: [sectionGuard('inventario')],
        loadComponent: () =>
          import('@features/inventory/inventory-project-list.component').then(
            module => module.InventoryProjectListComponent
          )
      },
      {
        path: 'proyecto/:projectRef/inventario',
        canActivate: [sectionGuard('inventario')],
        loadComponent: () =>
          import('@features/inventory/project-inventory.component').then(module => module.ProjectInventoryComponent)
      },
      {
        path: 'proyecto/:projectRef',
        canActivate: [sectionGuard('proyecto')],
        loadComponent: () =>
          import('@features/projects/project-detail.component').then(module => module.ProjectDetailComponent)
      },
      {
        path: 'tablero',
        canActivate: [sectionGuard('tablero')],
        loadComponent: () => import('@features/tasks/task-board.component').then(module => module.TaskBoardComponent)
      },
      { path: 'bitacora', component: SiteLogComponent, canActivate: [sectionGuard('bitacora')] },
      {
        path: 'cuenta',
        loadComponent: () => import('@features/identity/account/account.component').then(m => m.AccountComponent)
      },
      { path: 'usuarios', canActivate: [sectionGuard('usuarios'), permissionGuard], children: usersRoutes }
    ]
  },
  { path: '**', component: NavigationMessageComponent }
];
