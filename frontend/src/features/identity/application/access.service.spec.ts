import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AccessResponse } from '@contracts/access';
import { LoginResponse } from '@contracts/session';
import { AuthService } from '../auth/auth.service';
import { AccessService } from './access.service';

const response: AccessResponse = {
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
    }
  ],
  projects: [{ id: 'project-1', tenantId: 'tenant-a', name: 'Obra 1', currentStageId: null }]
};

function login(tenantId: string, token = 'token'): LoginResponse {
  return {
    accessToken: token,
    tokenType: 'Bearer',
    expiresInSeconds: 3600,
    user: { id: 'user', tenantId, role: 'ADMIN', email: 'a@b.com', fullName: 'Admin' }
  };
}

describe('AccessService', () => {
  const session = signal<LoginResponse | null>(login('tenant-a'));
  let service: AccessService;
  let http: HttpTestingController;

  beforeEach(() => {
    session.set(login('tenant-a', 'token-' + Math.random()));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { session } }
      ]
    });
    service = TestBed.inject(AccessService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads access once per session and exposes tenants and projects', () => {
    let result!: AccessResponse;
    service.ensureLoaded().subscribe(data => (result = data));
    http.expectOne('/api/projects/access').flush(response);

    expect(result.projects.length).toBe(1);
    expect(service.access()?.tenants[0].name).toBe('Constructora A');

    service.ensureLoaded().subscribe();
    http.expectNone('/api/projects/access');
  });

  it('discards responses from a previous session', () => {
    service.ensureLoaded().subscribe({ error: () => undefined });
    const request = http.expectOne('/api/projects/access');
    session.set(login('tenant-a', 'new-token'));
    request.flush(response);

    expect(service.access()).toBeNull();
  });

  it('reloads on refresh', () => {
    service.ensureLoaded().subscribe();
    http.expectOne('/api/projects/access').flush(response);
    service.refresh().subscribe();
    http.expectOne('/api/projects/access').flush(response);
    expect(service.access()).not.toBeNull();
  });

  it('exposes styled error message on failure', () => {
    service.ensureLoaded().subscribe({ error: () => undefined });
    http.expectOne('/api/projects/access').flush({ message: 'No autorizado' }, { status: 403, statusText: 'Forbidden' });
    expect(service.error()).toBe('No tienes permiso para realizar esta acción.');
    expect(service.access()).toBeNull();
  });
});
