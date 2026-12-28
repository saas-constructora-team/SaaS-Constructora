import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { LoginResponse } from '@contracts/session';
import { InvitationService } from '../auth/invitation.service';
import { ProjectService } from '@features/projects';
import { InviteWorkerFormComponent } from './invite-worker-form.component';
import { InviteWorkerResponse } from '../auth/invitation.model';
import { SageAlertService } from '@shared/components/sage-alert.service';

const valid = {
  fullName: 'Worker',
  username: '',
  documentType: 'NATIONAL_ID' as const,
  documentNumber: '123',
  phone: '123',
  email: 'worker@example.com',
  emergencyContactName: 'Contact',
  emergencyContactPhone: '456',
  position: 'Operario',
  projectId: ''
};
const response: InviteWorkerResponse = {
  workerId: 'worker',
  membershipId: 'membership',
  userId: 'worker',
  email: valid.email,
  status: 'INVITED',
  invitationExpiresAt: '2027-01-01T12:00:00',
  emailSent: true,
  emailError: null
};

describe('InviteWorkerFormComponent', () => {
  let api: jasmine.SpyObj<InvitationService>;
  let session: ReturnType<typeof signal<LoginResponse | null>>;
  let toast: jasmine.Spy;
  beforeEach(() => {
    session = signal<LoginResponse | null>({
      accessToken: 'token',
      tokenType: 'Bearer',
      expiresInSeconds: 3600,
      user: { id: 'admin', tenantId: 'tenant', role: 'ADMIN', fullName: 'Admin', email: 'admin@example.com' }
    });
    api = jasmine.createSpyObj('InvitationService', ['invite', 'resend']);
    api.invite.and.returnValue(of(response));
    TestBed.configureTestingModule({
      imports: [InviteWorkerFormComponent],
      providers: [
        { provide: InvitationService, useValue: api },
        { provide: AuthService, useValue: { session } },
        { provide: ProjectService, useValue: { list: () => of([{ id: 'project', name: 'Project' }]) } }
      ]
    });
    toast = spyOn(TestBed.inject(SageAlertService), 'toast');
  });
  it('rejects invalid fields and reveals validation errors', () => {
    const fixture = TestBed.createComponent(InviteWorkerFormComponent);
    const c = fixture.componentInstance;
    c.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Este campo es obligatorio');
    expect(api.invite).not.toHaveBeenCalled();
    c.form.setValue({ ...valid, fullName: ' ', email: 'invalid' });
    c.submit();
    expect(api.invite).not.toHaveBeenCalled();
    c.form.controls.documentNumber.setValue('1'.repeat(51));
    expect(c.form.controls.documentNumber.hasError('maxlength')).toBeTrue();
  });
  it('invites without projectId and explains that assignment happens on acceptance', () => {
    const fixture = TestBed.createComponent(InviteWorkerFormComponent);
    const c = fixture.componentInstance;
    c.form.setValue(valid);
    c.submit();
    fixture.detectChanges();
    const { projectId, username, ...payload } = valid;
    expect(api.invite).toHaveBeenCalledOnceWith({
      ...payload,
      ...(username ? { username: username.toLowerCase() } : {})
    });
    expect(c.sent()).toBeTrue();
    expect(c.success()).toContain('pendiente de aceptación');
    expect(toast).toHaveBeenCalledWith('success', c.success());
    c.submit();
    expect(api.invite).toHaveBeenCalledTimes(1);
  });
  it('sends a selected real project to be assigned on acceptance', () => {
    const c = TestBed.createComponent(InviteWorkerFormComponent).componentInstance;
    c.form.setValue({ ...valid, projectId: 'project' });
    c.submit();
    expect(api.invite.calls.mostRecent().args[0].projectId).toBe('project');
  });

  it('reports immediate project assignment when the person is already an active member', () => {
    api.invite.and.returnValue(of({ ...response, status: 'ACTIVE', emailSent: true }));
    const fixture = TestBed.createComponent(InviteWorkerFormComponent);
    const c = fixture.componentInstance;
    c.form.setValue({ ...valid, projectId: 'project' });
    c.submit();
    fixture.detectChanges();
    expect(c.sent()).toBeTrue();
    expect(c.success()).toContain('ya era miembro activo');
    expect(c.success()).toContain('Se asignó al proyecto seleccionado');
    expect(toast).toHaveBeenCalledWith('success', c.success());
  });
  it('blocks duplicates while sending', () => {
    const pending = new Subject<InviteWorkerResponse>();
    api.invite.and.returnValue(pending);
    const c = TestBed.createComponent(InviteWorkerFormComponent).componentInstance;
    c.form.setValue(valid);
    c.submit();
    c.submit();
    expect(api.invite).toHaveBeenCalledTimes(1);
    expect(c.saving()).toBeTrue();
  });
  for (const status of [0, 400, 401, 403, 404, 409, 500]) {
    it(`handles HTTP ${status} without internal messages`, () => {
      api.invite.and.returnValue(throwError(() => ({ status, error: { message: 'SQL SECRET' } })));
      const c = TestBed.createComponent(InviteWorkerFormComponent).componentInstance;
      c.form.setValue(valid);
      c.submit();
      expect(c.saving()).toBeFalse();
      expect(c.error()).toBeTruthy();
      expect(c.error()).not.toContain('SECRET');
    });
  }
  it('does not send when personnel capability is unknown', () => {
    session.update(s => ({ ...s!, user: { ...s!.user, role: 'MEMBER' } }));
    const c = TestBed.createComponent(InviteWorkerFormComponent).componentInstance;
    c.form.setValue(valid);
    c.submit();
    expect(api.invite).not.toHaveBeenCalled();
  });
  it('keeps username validation and normalization in the invitation payload', () => {
    const c = TestBed.createComponent(InviteWorkerFormComponent).componentInstance;
    c.form.setValue({ ...valid, username: 'Invalid Name' });
    c.submit();
    expect(c.form.controls.username.hasError('pattern')).toBeTrue();
    expect(api.invite).not.toHaveBeenCalled();
    c.form.setValue({ ...valid, username: 'Worker.Name' });
    c.submit();
    expect(api.invite.calls.mostRecent().args[0].username).toBe('worker.name');
  });
  it('reports accepted sending without claiming delivery', () => {
    const fixture = TestBed.createComponent(InviteWorkerFormComponent);
    const c = fixture.componentInstance;
    fixture.detectChanges();
    c.form.setValue(valid);
    c.submit();
    fixture.detectChanges();
    expect(toast).toHaveBeenCalledWith('success', jasmine.stringContaining('esto no confirma su entrega'));
    expect(c.canResend()).toBeFalse();
  });
  it('keeps the recorded invitation when email fails and resends without inviting again', () => {
    api.invite.and.returnValue(of({ ...response, emailSent: false, emailError: 'PRIVATE' }));
    api.resend.and.returnValue(of({ ...response, workerId: null }));
    const fixture = TestBed.createComponent(InviteWorkerFormComponent);
    const c = fixture.componentInstance;
    fixture.detectChanges();
    c.form.setValue(valid);
    c.submit();
    fixture.detectChanges();
    expect(c.sent()).toBeTrue();
    expect(c.canResend()).toBeTrue();
    expect(c.success()).not.toContain('PRIVATE');
    expect(toast).toHaveBeenCalledWith('warning', jasmine.stringContaining('correo no pudo enviarse'));
    (fixture.nativeElement.querySelector('.invite-actions button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(api.resend).toHaveBeenCalledOnceWith('membership');
    expect(api.invite).toHaveBeenCalledTimes(1);
    expect(c.canResend()).toBeFalse();
    expect(c.success()).toContain('esto no confirma su entrega');
  });
  it('blocks simultaneous resends and handles another rejected email', () => {
    api.invite.and.returnValue(of({ ...response, emailSent: false }));
    const pending = new Subject<InviteWorkerResponse>();
    api.resend.and.returnValue(pending);
    const c = TestBed.createComponent(InviteWorkerFormComponent).componentInstance;
    c.form.setValue(valid);
    c.submit();
    c.resend();
    c.resend();
    expect(api.resend).toHaveBeenCalledTimes(1);
    expect(c.saving()).toBeTrue();
    pending.next({ ...response, emailSent: false, emailError: 'PRIVATE' });
    expect(c.saving()).toBeFalse();
    expect(c.canResend()).toBeTrue();
    expect(c.success()).not.toContain('PRIVATE');
  });
  it('handles an HTTP resend failure and allows a later retry', () => {
    api.invite.and.returnValue(of({ ...response, emailSent: false }));
    api.resend.and.returnValue(throwError(() => ({ status: 503, error: { message: 'PRIVATE' } })));
    const c = TestBed.createComponent(InviteWorkerFormComponent).componentInstance;
    c.form.setValue(valid);
    c.submit();
    c.resend();
    expect(c.saving()).toBeFalse();
    expect(c.canResend()).toBeTrue();
    expect(c.error()).toBeTruthy();
    expect(c.error()).not.toContain('PRIVATE');
    expect(api.invite).toHaveBeenCalledTimes(1);
  });
  it('does not resend without an identifier or after the session changes', () => {
    api.invite.and.returnValue(of({ ...response, emailSent: false, membershipId: '' }));
    const c = TestBed.createComponent(InviteWorkerFormComponent).componentInstance;
    c.form.setValue(valid);
    c.submit();
    c.resend();
    expect(api.resend).not.toHaveBeenCalled();
    c.lastInvitation.set({ ...response, emailSent: false });
    session.update(value => ({ ...value!, user: { ...value!.user, tenantId: 'other' } }));
    c.resend();
    expect(api.resend).not.toHaveBeenCalled();
  });
  it('maps details to touched fields without exposing server text', () => {
    const pending = new Subject<never>();
    api.invite.and.returnValue(pending);
    const fixture = TestBed.createComponent(InviteWorkerFormComponent);
    const c = fixture.componentInstance;
    fixture.detectChanges();
    c.form.setValue(valid);
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(api.invite).toHaveBeenCalledTimes(1);
    pending.error({ status: 400, error: { details: { documentNumber: 'PRIVATE' } } });
    fixture.detectChanges();
    expect(c.form.controls.documentNumber.hasError('server')).toBeTrue();
    expect(c.form.controls.documentNumber.touched).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('Revisa el valor');
    expect(fixture.nativeElement.textContent).not.toContain('PRIVATE');
    const input = fixture.nativeElement.querySelector('#invite-documentNumber') as HTMLInputElement;
    input.value = '';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(c.form.controls.documentNumber.hasError('server')).toBeFalse();
    expect(c.form.controls.documentNumber.hasError('required')).toBeTrue();
    input.value = '987654';
    input.dispatchEvent(new Event('input'));
    expect(c.form.controls.documentNumber.valid).toBeTrue();
  });
});
