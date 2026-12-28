import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AccessResponse } from '@contracts/access';
import { LoginResponse } from '@contracts/session';
import { AuthService } from '../auth/auth.service';
import { AccessService } from './access.service';
import { SectionAccessService } from './section-access.service';

const access: AccessResponse = {
  tenants: [
    {
      tenantId: 'tenant-a',
      name: 'Constructora A',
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
  projects: [{ id: 'project-1', tenantId: 'tenant-a', name: 'Obra 1', currentStageId: null }]
};

function login(tenantId: string): LoginResponse {
  return {
    accessToken: 'token',
    tokenType: 'Bearer',
    expiresInSeconds: 3600,
    user: { id: 'user', tenantId, role: 'MEMBER', email: 'a@b.com', fullName: 'Member' }
  };
}

describe('SectionAccessService', () => {
  const session = signal<LoginResponse | null>(login('tenant-a'));
  let service: SectionAccessService;

  beforeEach(() => {
    session.set(login('tenant-a'));
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { session } },
        { provide: AccessService, useValue: { access: signal(access) } }
      ]
    });
    service = TestBed.inject(SectionAccessService);
  });

  it('always allows proyectos and cuenta', () => {
    expect(service.sectionState('proyectos', null)).toBe('granted');
    expect(service.sectionState('cuenta', null)).toBe('granted');
  });

  it('fails closed while access is not loaded', () => {
    session.set(null);
    expect(service.sectionState('tablero', 'project-1')).toBe('unknown');
  });

  it('allows sections with an accessible project but denies inventario without capability', () => {
    expect(service.sectionState('dashboard', 'project-1')).toBe('granted');
    expect(service.sectionState('tablero', 'project-1')).toBe('granted');
    expect(service.sectionState('bitacora', 'project-1')).toBe('granted');
    expect(service.sectionState('inventario', 'project-1')).toBe('denied');
    expect(service.sectionReason('inventario', 'project-1')).toContain('inventario');
  });

  it('denies project sections without a selected project and denies usuarios without admin', () => {
    expect(service.sectionState('tablero', null)).toBe('denied');
    expect(service.sectionState('usuarios', 'project-1')).toBe('denied');
    expect(service.sectionState('tablero', 'other-project')).toBe('denied');
  });
});
