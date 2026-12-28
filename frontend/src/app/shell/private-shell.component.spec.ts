import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AccessResponse } from '@contracts/access';
import { LoginResponse } from '@contracts/session';
import { AccessService, AuthService, SectionAccessService } from '@features/identity';
import { of } from 'rxjs';
import { PrivateShellComponent } from './private-shell.component';

@Component({ standalone: true, template: '' })
class StubComponent {}

const memberAccess: AccessResponse = {
  tenants: [
    {
      tenantId: 'tenant',
      name: 'Constructora Uno',
      role: 'MEMBER',
      capabilities: {
        administerUsers: false,
        managePermissions: false,
        createProjects: false,
        deleteProjects: false,
        managePersonnel: false,
        manageSiteLog: false,
        viewAssignmentCandidates: false,
        createTasks: false,
        viewInventory: false
      }
    }
  ],
  projects: [{ id: 'project-1', tenantId: 'tenant', name: 'Obra Uno', currentStageId: null }]
};

const session: LoginResponse = {
  accessToken: 'token',
  tokenType: 'Bearer',
  expiresInSeconds: 3600,
  user: { id: 'user', tenantId: 'tenant', role: 'MEMBER', email: 'u@example.com', fullName: 'Usuario' }
};

describe('PrivateShellComponent', () => {
  beforeEach(() => {
    sessionStorage.removeItem('sage.active-project');
    const activeSession = signal<LoginResponse | null>(session);
    const access = signal<AccessResponse | null>(memberAccess);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'app',
            component: PrivateShellComponent,
            children: [
              { path: 'proyectos', component: StubComponent },
              { path: 'inventario', component: StubComponent },
              { path: 'usuarios', component: StubComponent }
            ]
          }
        ]),
        { provide: AuthService, useValue: { session: activeSession, logout: () => activeSession.set(null) } },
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
        SectionAccessService
      ]
    });
  });

  it('hides the company label and disables sections without permission', async () => {
    const harness = await RouterTestingHarness.create('/app/proyectos');
    await harness.fixture.whenStable();
    harness.detectChanges();
    const root = harness.routeNativeElement!;

    expect(root.querySelector('.header-project-static')).toBeNull();
    expect(root.querySelector('.header-project-select-wrap button')?.getAttribute('aria-haspopup')).toBe('listbox');
    expect(root.querySelectorAll('.header-project-select-wrap').length).toBe(1);

    const inventario = root.querySelector('[aria-label="Inventario"]') as HTMLAnchorElement;
    expect(inventario.classList).toContain('is-disabled');
    expect(inventario.getAttribute('aria-disabled')).toBe('true');
    expect(inventario.getAttribute('href')).toBeNull();
    expect(root.querySelector('[aria-label="Usuarios"]')).toBeNull();
    expect(root.querySelector('[aria-label="Proyectos"]')?.getAttribute('href')).toBe('/app/proyectos');
  });

  it('does not show a banner when redirected with access=denied', async () => {
    const harness = await RouterTestingHarness.create('/app/proyectos?access=denied');
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(harness.routeNativeElement!.textContent).not.toContain('Acceso restringido');
  });
});
