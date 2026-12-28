import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AccessResponse } from '@contracts/access';
import { LoginResponse } from '@contracts/session';
import { AccessService, AuthService } from '@features/identity';
import { of, tap } from 'rxjs';
import { ActiveProjectService } from './active-project.service';

const access: AccessResponse = {
  tenants: [
    {
      tenantId: 'tenant-a',
      name: 'Constructora A',
      role: 'ADMIN',
      capabilities: {
        administerUsers: true,
        managePermissions: true,
        createProjects: true,
        deleteProjects: true,
        managePersonnel: true,
        manageSiteLog: true,
        viewAssignmentCandidates: true,
        createTasks: true,
        viewInventory: true
      }
    },
    {
      tenantId: 'tenant-b',
      name: 'Constructora B',
      role: 'MEMBER',
      capabilities: {
        administerUsers: false,
        managePermissions: false,
        createProjects: false,
        deleteProjects: false,
        managePersonnel: false,
        manageSiteLog: false,
        viewAssignmentCandidates: false,
        createTasks: true,
        viewInventory: true
      }
    }
  ],
  projects: [
    { id: 'project-a', tenantId: 'tenant-a', name: 'Obra A', currentStageId: null },
    { id: 'project-b', tenantId: 'tenant-b', name: 'Obra B', currentStageId: null }
  ]
};

function login(tenantId: string): LoginResponse {
  return {
    accessToken: 'token-' + tenantId,
    tokenType: 'Bearer',
    expiresInSeconds: 3600,
    user: { id: 'user', tenantId, role: 'ADMIN', email: 'a@b.com', fullName: 'Admin' }
  };
}

describe('ActiveProjectService', () => {
  let session: ReturnType<typeof signal<LoginResponse | null>>;
  let accessSignal: ReturnType<typeof signal<AccessResponse | null>>;
  let switchTenant: jasmine.Spy;
  let service: ActiveProjectService;

  beforeEach(() => {
    sessionStorage.removeItem('sage.active-project');
    session = signal(login('tenant-a'));
    accessSignal = signal<AccessResponse | null>(access);
    switchTenant = jasmine
      .createSpy('switchTenant')
      .and.callFake((tenantId: string) => of(login(tenantId)).pipe(tap(value => session.set(value))));
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { session, switchTenant } },
        {
          provide: AccessService,
          useValue: {
            access: accessSignal,
            ensureLoaded: () => of(accessSignal()),
            refresh: () => of(accessSignal())
          }
        }
      ]
    });
    service = TestBed.inject(ActiveProjectService);
  });

  it('lists projects from all tenants and derives the current tenant from selection', () => {
    expect(service.projects().length).toBe(2);
    service.setProject('project-a');
    expect(service.selectedProject()?.name).toBe('Obra A');
    expect(service.currentTenantId()).toBe('tenant-a');
    service.setProject('project-b');
    expect(service.currentTenantId()).toBe('tenant-b');
  });

  it('switches tenant automatically when selecting a project of another company', () => {
    let effective = '';
    service.selectProject('project-b').subscribe(id => (effective = id ?? ''));

    expect(switchTenant).toHaveBeenCalledOnceWith('tenant-b');
    expect(effective).toBe('project-b');
    expect(session()?.user.tenantId).toBe('tenant-b');
    expect(service.currentTenantId()).toBe('tenant-b');
  });

  it('does not switch tenant when selecting a project of the active company', () => {
    service.setProject('project-a');
    let effective = '';
    service.selectProject('project-a').subscribe(id => (effective = id ?? ''));

    expect(switchTenant).not.toHaveBeenCalled();
    expect(effective).toBe('project-a');
  });

  it('autoSelect restores the stored project when still accessible', () => {
    service.setProject('project-a');
    switchTenant.calls.reset();
    let effective = '';
    service.autoSelect().subscribe(id => (effective = id ?? ''));

    expect(effective).toBe('project-a');
    expect(switchTenant).not.toHaveBeenCalled();
  });

  it('autoSelect aligns the tenant when the stored project belongs to another company', () => {
    service.setProject('project-b');
    let effective = '';
    service.autoSelect().subscribe(id => (effective = id ?? ''));

    expect(switchTenant).toHaveBeenCalledOnceWith('tenant-b');
    expect(effective).toBe('project-b');
  });

  it('clears a stored project no longer present in access', () => {
    service.setProject('removed-project');
    accessSignal.set({ ...access, projects: [access.projects[0]] });
    TestBed.flushEffects();
    expect(service.projectId()).toBe('');
  });

  it('returns null when the requested project is not accessible', () => {
    let effective: string | null = 'initial';
    service.selectProject('unknown').subscribe(id => (effective = id));
    expect(effective).toBeNull();
    expect(switchTenant).not.toHaveBeenCalled();
  });
});
