import { Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { AccessService, AuthService } from '@features/identity';
import { AccessResponse } from '@contracts/access';
import { LoginResponse } from '@features/identity';
import { authGuard } from '@features/identity';
import { permissionGuard } from '@features/identity';
import { PrivateShellComponent } from '@app/shell/private-shell.component';
import { ProjectService } from '@features/projects';
import { InventoryProjectListComponent } from './inventory-project-list.component';
import { ProjectInventoryComponent } from './project-inventory.component';
import { InventoryService } from './inventory.service';

@Component({ standalone: true, template: '' })
class OtherSectionComponent {}

const projectId = 'b13fa5fa-5d7a-4df7-84ca-a3c40248eb0c';
describe('Inventory sidebar navigation', () => {
  let session: ReturnType<typeof signal<LoginResponse | null>>;
  let inventory: jasmine.SpyObj<InventoryService>;
  let logout: jasmine.Spy;
  const login: LoginResponse = {
    accessToken: 'test-token',
    tokenType: 'Bearer',
    expiresInSeconds: 3600,
    user: { id: 'user', tenantId: 'tenant', fullName: 'Usuario', email: 'user@example.com', role: 'ADMIN' }
  };
  beforeEach(() => {
    sessionStorage.removeItem('sage.active-project');
    session = signal<LoginResponse | null>(login);
    logout = jasmine.createSpy('logout');
    inventory = jasmine.createSpyObj('InventoryService', ['load']);
    inventory.load.and.returnValue(of({ availability: 'unavailable' }));
    const access = computed<AccessResponse | null>(() => {
      const current = session();
      if (!current) return null;
      const isAdmin = current.user.role === 'ADMIN';
      return {
        tenants: [
          {
            tenantId: current.user.tenantId,
            name: 'Empresa',
            role: current.user.role,
            capabilities: {
              administerUsers: isAdmin,
              managePermissions: isAdmin,
              createProjects: isAdmin,
              deleteProjects: isAdmin,
              managePersonnel: isAdmin,
              manageSiteLog: isAdmin,
              viewAssignmentCandidates: isAdmin,
              createTasks: true,
              viewInventory: true
            }
          }
        ],
        projects: [{ id: projectId, tenantId: current.user.tenantId, name: 'Obra Uno', currentStageId: null }]
      };
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: OtherSectionComponent },
          {
            path: 'app',
            component: PrivateShellComponent,
            canActivate: [authGuard],
            canActivateChild: [authGuard],
            children: [
              { path: 'inventario', component: InventoryProjectListComponent },
              { path: 'proyecto/:projectRef/inventario', component: ProjectInventoryComponent },
              { path: 'proyectos', component: OtherSectionComponent },
              { path: 'tablero', component: OtherSectionComponent },
              { path: 'inventario-inexistente', component: OtherSectionComponent },
              { path: 'usuarios', component: OtherSectionComponent, canActivate: [permissionGuard] }
            ]
          }
        ]),
        { provide: AuthService, useValue: { session, logout, listTenants: () => of([]) } },
        {
          provide: AccessService,
          useValue: {
            access,
            error: signal<string | null>(null),
            loading: signal(false),
            ensureLoaded: () => of(access()),
            refresh: () => of(access())
          }
        },
        {
          provide: ProjectService,
          useValue: { list: () => of([{ id: projectId, tenantId: 'tenant', name: 'Obra Uno' }]) }
        },
        { provide: InventoryService, useValue: inventory }
      ]
    });
  });

  for (const role of ['ADMIN', 'MEMBER', 'WORKER']) {
    it(`shows Inventario to an authenticated ${role} without exposing administrative navigation`, async () => {
      sessionStorage.removeItem('sage.active-project');
      session.set({ ...login, user: { ...login.user, role } });
      const harness = await RouterTestingHarness.create('/app/inventario');
      await harness.fixture.whenStable();
      harness.detectChanges();
      const item = harness.routeNativeElement!.querySelector('[aria-label="Inventario"]') as HTMLAnchorElement;
      expect(['/app/inventario', `/app/proyecto/${projectId}/inventario`])
        .toContain(item.getAttribute('href') ?? '');
      expect(item.classList).toContain('active');
      expect(item.getAttribute('aria-current')).toBe('page');
      expect(!!harness.routeNativeElement!.querySelector('[aria-label="Usuarios"]')).toBe(role === 'ADMIN');
      expect(inventory.load).not.toHaveBeenCalled();
    });
  }

  it('keeps Inventario active in the project inventory and preserves other active menu states', async () => {
    inventory.load.and.returnValue(
      of({ availability: 'available', materials: [], movements: [], expenses: [], incomes: [], summary: null })
    );
    const harness = await RouterTestingHarness.create('/app/inventario');
    await harness.fixture.whenStable();
    harness.detectChanges();
    const link = harness.routeNativeElement!.querySelector('.inventory-project-card a') as HTMLAnchorElement;
    link.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe(`/app/proyecto/${projectId}/inventario`);
    expect(inventory.load).toHaveBeenCalledOnceWith(projectId);
    const item = harness.routeNativeElement!.querySelector('[aria-label="Inventario"]') as HTMLAnchorElement;
    expect(item.classList).toContain('active');
    expect(item.getAttribute('aria-current')).toBe('page');
    expect(harness.routeNativeElement!.querySelector('.welcome-title')!.textContent).toBe('Inventario');
    const add = Array.from(harness.routeNativeElement!.querySelectorAll('button')).find(
      button => button.textContent?.trim() === 'Agregar material'
    )!;
    add.click();
    harness.detectChanges();
    const dialog = harness.routeNativeElement!.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.open).toBeTrue();
    expect(
      Array.from(dialog.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Guardar')!.disabled
    ).toBeFalse();
    Array.from(dialog.querySelectorAll('button'))
      .find(button => button.textContent?.trim() === 'Cancelar')!
      .click();
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('dialog')).toBeNull();
    await harness.navigateByUrl('/app/tablero');
    harness.detectChanges();
    expect(item.classList).not.toContain('active');
    expect(item.hasAttribute('aria-current')).toBeFalse();
    expect(harness.routeNativeElement!.querySelector('[aria-label="Tablero"]')!.classList).toContain('active');
    await harness.navigateByUrl('/app/inventario-inexistente');
    harness.detectChanges();
    expect(item.classList).not.toContain('active');
  });

  it('protects the new general route with the existing authentication guard', async () => {
    session.set(null);
    await RouterTestingHarness.create('/app/inventario');
    expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2Fapp%2Finventario');
  });

  it('retains administrative protection for a MEMBER who can open Inventario', async () => {
    session.set({ ...login, user: { ...login.user, role: 'MEMBER' } });
    const harness = await RouterTestingHarness.create('/app/inventario');
    await harness.navigateByUrl('/app/usuarios');
    expect(TestBed.inject(Router).url).toBe('/app/proyectos?access=denied');
    expect(logout).not.toHaveBeenCalled();
    expect(session()).not.toBeNull();
  });
});
