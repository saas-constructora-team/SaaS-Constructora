import { routes } from '@app/app.routes';
import { authGuard } from '@features/identity/application/auth.guard';
import { ProjectInventoryComponent } from './project-inventory.component';
import { InventoryProjectListComponent } from './inventory-project-list.component';

describe('Inventory route registration', () => {
  it('lazily loads the project inventory within the authenticated private shell', async () => {
    const app = routes.find(route => route.path === 'app')!;
    expect(app.canActivate).toContain(authGuard); expect(app.canActivateChild).toContain(authGuard);
    const route = app.children!.find(item => item.path === 'proyecto/:projectRef/inventario')!;
    expect(route).toBeDefined();
    expect(await route.loadComponent!()).toBe(ProjectInventoryComponent);
    const list = app.children!.find(item => item.path === 'inventario')!;
    expect(await list.loadComponent!()).toBe(InventoryProjectListComponent);
  });
});
