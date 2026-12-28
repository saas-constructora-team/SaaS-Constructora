import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { Project, ProjectAssignment } from '@contracts/project';
import { ProjectService } from '@features/projects';
import { UserManagementComponent } from './user-management.component';
import { UserService } from './user.service';
import { AuthService } from '../auth/auth.service';
import { LoginResponse } from '@contracts/session';
import { UserDirectoryRecord } from './user.model';
import { ActiveProjectService } from '@features/projects';
import { SageAlertService } from '@shared/components/sage-alert.service';
const admin: UserDirectoryRecord = {
  id: '1',
  email: 'admin@example.com',
  fullName: 'Admin User',
  role: 'ADMIN',
  active: true,
  canCreatePersonnel: true,
  canManageSiteLog: true,
  canViewAssignmentCandidates: true,
  canCreateTasks: true
};
const member: UserDirectoryRecord = {
  id: '2',
  email: 'member@example.com',
  fullName: 'Member User',
  username: 'member.user',
  role: 'MEMBER',
  active: true,
  canCreatePersonnel: false,
  canManageSiteLog: false,
  canViewAssignmentCandidates: false,
  canCreateTasks: false
};
const initialSession: LoginResponse = {
  accessToken: 'token',
  tokenType: 'Bearer',
  expiresInSeconds: 3600,
  user: { ...admin, tenantId: 'tenant' }
};
const defaultProject = { id: 'p1', name: 'Torre Norte' } as unknown as Project;
const defaultAssignments = [
  { projectId: defaultProject.id, userId: admin.id },
  { projectId: defaultProject.id, userId: member.id }
] as ProjectAssignment[];

describe('UserManagementComponent', () => {
  let fixture: ComponentFixture<UserManagementComponent>;
  let component: UserManagementComponent;
  let api: jasmine.SpyObj<UserService>;
  let projectsApi: jasmine.SpyObj<ProjectService>;
  let session: ReturnType<typeof signal<LoginResponse | null>>;
  let activeProjectId: ReturnType<typeof signal<string>>;
  let confirm: jasmine.Spy;
  let logout: jasmine.Spy;

  function openPermissionMenu(rowIndex: number): void {
    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    const trigger = rows[rowIndex].querySelector('.permission-trigger') as HTMLButtonElement | null;
    if (!trigger) throw new Error('No hay celda de permisos interactiva en la fila');
    trigger.click();
    fixture.detectChanges();
  }

  function menuItem(label: string): HTMLButtonElement {
    const item = Array.from(document.querySelectorAll<HTMLButtonElement>('.permission-menu__item')).find(button =>
      (button.textContent ?? '').includes(label)
    );
    if (!item) throw new Error(`No hay opción de menú "${label}"`);
    return item;
  }

  beforeEach(() => {
    session = signal<LoginResponse | null>(initialSession);
    activeProjectId = signal(defaultProject.id);
    logout = jasmine.createSpy('logout').and.callFake(() => session.set(null));
    api = jasmine.createSpyObj<UserService>('UserService', [
      'list',
      'enablePermissions',
      'disablePermissions',
      'enablePersonnelCreation',
      'disablePersonnelCreation',
      'enableAssignmentCandidatesView',
      'disableAssignmentCandidatesView',
      'enableTaskCreation',
      'disableTaskCreation',
      'enableSiteLogManagement',
      'disableSiteLogManagement'
    ]);
    api.list.and.returnValue(of([admin, member]));
    api.enablePermissions.and.returnValue(
      of({ ...member, role: 'ADMIN', canCreatePersonnel: true, canManageSiteLog: true })
    );
    api.disablePermissions.and.returnValue(
      of({ ...admin, role: 'MEMBER', canCreatePersonnel: false, canManageSiteLog: false })
    );
    api.enablePersonnelCreation.and.returnValue(of({ ...member, canCreatePersonnel: true }));
    api.disablePersonnelCreation.and.returnValue(of(member));
    api.enableAssignmentCandidatesView.and.returnValue(of({ ...member, canViewAssignmentCandidates: true }));
    api.disableAssignmentCandidatesView.and.returnValue(of(member));
    api.enableTaskCreation.and.returnValue(of({ ...member, canCreateTasks: true }));
    api.disableTaskCreation.and.returnValue(of(member));
    api.enableSiteLogManagement.and.returnValue(of({ ...member, canManageSiteLog: true }));
    api.disableSiteLogManagement.and.returnValue(of(member));
    projectsApi = jasmine.createSpyObj<ProjectService>('ProjectService', ['list', 'listAssignments']);
    projectsApi.list.and.returnValue(of([defaultProject]));
    projectsApi.listAssignments.and.returnValue(of(defaultAssignments));
    const alerts = jasmine.createSpyObj<SageAlertService>('SageAlertService', ['confirm', 'toast', 'toastOnMessage']);
    confirm = alerts.confirm.and.resolveTo(true);
    TestBed.configureTestingModule({
      imports: [UserManagementComponent],
      providers: [
        { provide: UserService, useValue: api },
        { provide: ProjectService, useValue: projectsApi },
        { provide: ActiveProjectService, useValue: { projectId: activeProjectId } },
        { provide: AuthService, useValue: { session, logout } },
        { provide: SageAlertService, useValue: alerts }
      ]
    });
    fixture = TestBed.createComponent(UserManagementComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach(container => container.replaceChildren());
  });

  it('shows the invite button only when personnel management is granted', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Invitar trabajador');
    component.permissions.receivePersonnelPermissions(
      { tenantId: 'tenant', accessToken: 'token' },
      { ...admin, canCreatePersonnel: false }
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Invitar trabajador');
  });

  it('does not render a logout action', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Cerrar sesión');
  });

  it('shows users, effective personnel capability and permission cells', () => {
    fixture.detectChanges();
    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain(admin.email);
    expect(rows[0].textContent).toContain('Acceso ADMIN');
    expect(rows[1].textContent).toContain(member.username);
    expect(fixture.nativeElement.querySelectorAll('.user-permission-actions').length).toBe(2);
  });

  it('offers all permission options when the cell is pressed', () => {
    fixture.detectChanges();
    openPermissionMenu(1);
    const labels = Array.from(document.querySelectorAll<HTMLButtonElement>('.permission-menu__item')).map(
      button => button.textContent ?? ''
    );
    expect(labels).toContain('Convertir en ADMIN');
    expect(labels).toContain('Permitir personal');
    expect(labels).toContain('Permitir consulta de candidatos');
    expect(labels).toContain('Permitir creación de tareas');
    expect(labels).toContain('Permitir gestión de bitácora');
  });

  it('filters workers by name, email, username and id', () => {
    fixture.detectChanges();
    component.searchQuery.set('member.user');
    fixture.detectChanges();
    expect(component.filteredUsers().map(user => user.id)).toEqual(['2']);
    component.searchQuery.set('admin@');
    fixture.detectChanges();
    expect(component.filteredUsers().map(user => user.id)).toEqual(['1']);
    component.searchQuery.set('');
    component.searchQuery.set('2');
    fixture.detectChanges();
    expect(component.filteredUsers().map(user => user.id)).toEqual(['2']);
  });

  it('filters workers by assigned project and by project name', () => {
    const project = { id: 'p1', name: 'Torre Norte' } as unknown as Project;
    const assignment = { projectId: 'p1', userId: '2' } as ProjectAssignment;
    projectsApi.list.and.returnValue(of([project]));
    projectsApi.listAssignments.and.returnValue(of([assignment]));
    fixture.detectChanges();

    activeProjectId.set(project.id);
    fixture.detectChanges();
    expect(component.filteredUsers().map(user => user.id)).toEqual(['2']);

    component.searchQuery.set('torre norte');
    fixture.detectChanges();
    expect(component.filteredUsers().map(user => user.id)).toEqual(['2']);

    component.searchQuery.set('');
    activeProjectId.set('');
    fixture.detectChanges();
    expect(component.filteredUsers()).toEqual([]);
  });

  for (const role of ['MEMBER', 'UNRECOGNIZED']) {
    it(`does not load or mutate users for ${role}`, async () => {
      session.set({ ...initialSession, user: { ...initialSession.user, role } });
      fixture.detectChanges();
      await component.changePermission(member, 'promote');
      expect(api.list).not.toHaveBeenCalled();
      expect(api.enablePermissions).not.toHaveBeenCalled();
      expect(fixture.nativeElement.querySelector('.permission-trigger')).toBeNull();
    });
  }

  it('denies operations without a session', async () => {
    session.set(null);
    fixture.detectChanges();
    await component.changePermission(member, 'promote');
    expect(api.list).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
  });

  it('promotes to ADMIN after confirmation and refreshes the row from the response', async () => {
    fixture.detectChanges();
    openPermissionMenu(1);
    menuItem('Convertir en ADMIN').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(confirm).toHaveBeenCalled();
    expect(api.enablePermissions).toHaveBeenCalledOnceWith('2');
    expect(component.users()[1].role).toBe('ADMIN');
    const refreshedRow = fixture.nativeElement.querySelectorAll('tbody tr')[1];
    expect(refreshedRow.querySelector('.role-badge')?.textContent?.trim()).toBe('ADMIN');
    expect(refreshedRow.textContent).toContain('Acceso ADMIN · todos los permisos');
    expect(component.notice()).toContain('Permisos actualizados');
  });

  it('changes another ADMIN to MEMBER without deactivating the account', async () => {
    const other = { ...admin, id: '3', fullName: 'Other Admin' };
    api.list.and.returnValue(of([admin, other]));
    api.disablePermissions.and.returnValue(of({ ...other, role: 'MEMBER' }));
    fixture.detectChanges();
    await component.changePermission(other, 'demote');
    expect(api.disablePermissions).toHaveBeenCalledOnceWith('3');
    expect(component.users()[1].role).toBe('MEMBER');
    expect(component.users()[1].active).toBeTrue();
    expect(logout).not.toHaveBeenCalled();
  });

  it('grants personnel management', async () => {
    fixture.detectChanges();
    await component.changePermission(member, 'grantPersonnel');
    expect(api.enablePersonnelCreation).toHaveBeenCalledOnceWith('2');
    expect(component.users()[1].canCreatePersonnel).toBeTrue();
  });

  it('revokes personnel management using the returned effective capability', async () => {
    const allowed = { ...member, canCreatePersonnel: true };
    api.list.and.returnValue(of([admin, allowed]));
    fixture.detectChanges();
    await component.changePermission(allowed, 'revokePersonnel');
    expect(api.disablePersonnelCreation).toHaveBeenCalledOnceWith('2');
    expect(component.users()[1].canCreatePersonnel).toBeFalse();
  });

  it('grants and revokes assignment candidate viewing and task creation', async () => {
    fixture.detectChanges();
    await component.changePermission(member, 'grantAssignmentCandidates');
    expect(api.enableAssignmentCandidatesView).toHaveBeenCalledOnceWith('2');
    expect(component.users()[1].canViewAssignmentCandidates).toBeTrue();
    await component.changePermission(component.users()[1], 'grantTaskCreation');
    expect(api.enableTaskCreation).toHaveBeenCalledOnceWith('2');
    expect(component.users()[1].canCreateTasks).toBeTrue();
  });

  it('grants site-log management', async () => {
    fixture.detectChanges();
    await component.changePermission(member, 'grantSiteLog');
    expect(api.enableSiteLogManagement).toHaveBeenCalledOnceWith('2');
    expect(component.users()[1].canManageSiteLog).toBeTrue();
  });

  it('revokes site-log management using the returned effective capability', async () => {
    const allowed = { ...member, canManageSiteLog: true };
    api.list.and.returnValue(of([admin, allowed]));
    fixture.detectChanges();
    await component.changePermission(allowed, 'revokeSiteLog');
    expect(api.disableSiteLogManagement).toHaveBeenCalledOnceWith('2');
    expect(component.users()[1].canManageSiteLog).toBeFalse();
  });

  it('does not offer ineffective permission changes for ADMIN', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr')[0].querySelectorAll('button').length).toBe(1);
    openPermissionMenu(0);
    const labels = Array.from(document.querySelectorAll<HTMLButtonElement>('.permission-menu__item')).map(
      button => button.textContent ?? ''
    );
    expect(labels).toEqual(['Cambiar a miembro']);
    await component.changePermission(admin, 'revokeSiteLog');
    await component.changePermission(admin, 'revokePersonnel');
    await component.changePermission(admin, 'revokeTaskCreation');
    expect(api.disableSiteLogManagement).not.toHaveBeenCalled();
    expect(api.disablePersonnelCreation).not.toHaveBeenCalled();
    expect(api.disableTaskCreation).not.toHaveBeenCalled();
  });

  it('cancels without a request', async () => {
    fixture.detectChanges();
    confirm.and.resolveTo(false);
    await component.changePermission(member, 'promote');
    expect(api.enablePermissions).not.toHaveBeenCalled();
    expect(component.users()[1]).toEqual(member);
  });

  it('disables the cell trigger during a request and prevents duplicate requests', async () => {
    const pending = new Subject<UserDirectoryRecord>();
    api.enablePermissions.and.returnValue(pending);
    fixture.detectChanges();
    await component.changePermission(member, 'promote');
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll(
      '.user-permission-actions button'
    ) as NodeListOf<HTMLButtonElement>;
    expect(Array.from(buttons).every(button => button.disabled)).toBeTrue();
    await component.changePermission(member, 'promote');
    expect(api.enablePermissions).toHaveBeenCalledTimes(1);
    pending.next({ ...member, role: 'ADMIN', canCreatePersonnel: true });
    pending.complete();
    expect(component.saving()).toBeFalse();
  });

  for (const status of [401, 403, 404, 409, 500, 0]) {
    it(`handles mutation HTTP ${status} without exposing internal messages`, async () => {
      fixture.detectChanges();
      api.enablePermissions.and.returnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status,
              error: { message: 'SQL INTERNAL SECRET' }
            })
        )
      );
      await component.changePermission(member, 'promote');
      expect(component.error()).toBeTruthy();
      expect(component.error()).not.toContain('SQL INTERNAL');
      expect(component.saving()).toBeFalse();
      expect(component.notice()).toBeNull();
      if (status === 401) expect(logout).toHaveBeenCalled();
      if (status === 403) expect(component.canManagePermissions()).toBeFalse();
    });
  }

  it('handles list errors', () => {
    api.list.and.returnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    fixture.detectChanges();
    expect(component.loading()).toBeFalse();
    expect(component.error()).toContain('No tienes permisos');
  });

  it('closes the existing session after self-demotion, without rewriting its token', async () => {
    fixture.detectChanges();
    await component.changePermission(admin, 'demote');
    expect(confirm.calls.mostRecent().args[0].text).toContain('Tu sesión se cerrará');
    expect(logout).toHaveBeenCalled();
    expect(session()).toBeNull();
  });

  it('ignores a response from a previous tenant session', async () => {
    const pending = new Subject<UserDirectoryRecord>();
    api.enablePermissions.and.returnValue(pending);
    fixture.detectChanges();
    await component.changePermission(member, 'promote');
    session.set({ ...initialSession, accessToken: 'new', user: { ...initialSession.user, tenantId: 'other' } });
    pending.next({ ...member, role: 'ADMIN', canCreatePersonnel: true });
    expect(component.users()).toEqual([]);
    expect(component.notice()).toBeNull();
  });
});
