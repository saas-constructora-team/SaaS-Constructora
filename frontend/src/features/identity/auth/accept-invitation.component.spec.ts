import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { AcceptInvitationComponent } from './accept-invitation.component';
import { AuthService } from './auth.service';
import { LoginResponse } from '@contracts/session';
import { InvitationService } from './invitation.service';
import { RouterTestingHarness } from '@angular/router/testing';

const result: LoginResponse = {
  accessToken: 'new-token',
  tokenType: 'Bearer',
  expiresInSeconds: 3600,
  user: { id: 'worker', tenantId: 'new-company', role: 'MEMBER', fullName: 'Worker', email: 'worker@example.com' }
};

describe('AcceptInvitationComponent', () => {
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let session: ReturnType<typeof signal<LoginResponse | null>>;
  let preview: jasmine.Spy;
  let accept: jasmine.Spy;
  let navigate: jasmine.Spy;
  beforeEach(() => {
    params = new BehaviorSubject(convertToParamMap({ token: 'token' }));
    session = signal<LoginResponse | null>(null);
    preview = jasmine.createSpy('preview').and.returnValue(
      of({
        companyName: 'Company',
        email: result.user.email,
        expiresAt: '2027-01-01T12:00:00',
        requiresPassword: true
      })
    );
    accept = jasmine.createSpy('acceptInvitation').and.returnValue(of(result));
    navigate = jasmine.createSpy('navigateByUrl').and.resolveTo(true);
    TestBed.configureTestingModule({
      imports: [AcceptInvitationComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap: params } },
        { provide: Router, useValue: { navigateByUrl: navigate } },
        { provide: InvitationService, useValue: { preview } },
        { provide: AuthService, useValue: { session, acceptInvitation: accept } }
      ]
    });
    // RouterLink uses the real Router API; keep these tests focused on the form.
    TestBed.overrideComponent(AcceptInvitationComponent, { set: { template: '' } });
  });
  it('previews a public invitation', () => {
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    expect(preview).toHaveBeenCalledOnceWith('token');
    expect(c.preview()?.companyName).toBe('Company');
  });
  it('rejects a missing token without a request', () => {
    params.next(convertToParamMap({}));
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    c.accept();
    expect(preview).not.toHaveBeenCalled();
    expect(accept).not.toHaveBeenCalled();
    expect(c.error()).toContain('no contiene');
  });
  it('shows an expired, used or invalid token without an acceptance form', () => {
    preview.and.returnValue(throwError(() => ({ status: 400 })));
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    expect(c.preview()).toBeNull();
    expect(c.error()).toContain('ha vencido');
    c.accept();
    expect(accept).not.toHaveBeenCalled();
  });
  it('requires a new-account password of 8 to 100 characters and confirmation', () => {
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    for (const password of ['', 'short', '12345678', 'abcdefgh', 'Abcd1234', 'Letters!!', 'A1!' + 'x'.repeat(98)]) {
      c.form.patchValue({ password, confirmPassword: password });
      c.accept();
    }
    c.form.patchValue({ password: 'Valid123!', confirmPassword: 'different' });
    c.accept();
    expect(accept).not.toHaveBeenCalled();
  });
  it('accepts a new account and navigates to projects', () => {
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    c.form.patchValue({ password: 'Valid123!', confirmPassword: 'Valid123!' });
    c.accept();
    expect(accept).toHaveBeenCalledOnceWith({ token: 'token', password: 'Valid123!' });
    expect(navigate).toHaveBeenCalledOnceWith('/app/proyectos', { replaceUrl: true });
    expect(c.accepted()).toBeTrue();
    expect(c.form.controls.password.value).toBe('');
  });
  it('accepts an existing account without asking for or sending its password', () => {
    preview.and.returnValue(
      of({
        companyName: 'Company',
        email: result.user.email,
        expiresAt: '2027-01-01T12:00:00',
        requiresPassword: false
      })
    );
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    c.accept();
    expect(accept).toHaveBeenCalledOnceWith({ token: 'token' });
  });
  it('requires explicit consent before replacing a previous company session', () => {
    preview.and.returnValue(
      of({
        companyName: 'Company',
        email: result.user.email,
        expiresAt: '2027-01-01T12:00:00',
        requiresPassword: false
      })
    );
    session.set({ ...result, accessToken: 'previous', user: { ...result.user, tenantId: 'previous-company' } });
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    c.accept();
    expect(accept).not.toHaveBeenCalled();
    expect(c.error()).toContain('Confirma');
    c.form.controls.switchSession.setValue(true);
    c.accept();
    expect(accept).toHaveBeenCalled();
  });
  it('prevents duplicate acceptance requests', () => {
    preview.and.returnValue(
      of({
        companyName: 'Company',
        email: result.user.email,
        expiresAt: '2027-01-01T12:00:00',
        requiresPassword: false
      })
    );
    const pending = new Subject<LoginResponse>();
    accept.and.returnValue(pending);
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    c.accept();
    c.accept();
    expect(accept).toHaveBeenCalledTimes(1);
  });
  it('handles an invalid or expired token response without claiming success', () => {
    accept.and.returnValue(throwError(() => ({ status: 400 })));
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    c.form.patchValue({ password: 'Valid123!', confirmPassword: 'Valid123!' });
    c.accept();
    expect(c.error()).toContain('Si el enlace venció');
    expect(navigate).not.toHaveBeenCalled();
    expect(c.saving()).toBeFalse();
  });
  it('cancels acceptance if the link changes and discards a late result', () => {
    preview.and.returnValue(
      of({
        companyName: 'Company',
        email: result.user.email,
        expiresAt: '2027-01-01T12:00:00',
        requiresPassword: false
      })
    );
    const pending = new Subject<LoginResponse>();
    accept.and.returnValue(pending);
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    c.accept();
    params.next(convertToParamMap({ token: 'another' }));
    pending.next(result);
    expect(navigate).not.toHaveBeenCalled();
    expect(c.saving()).toBeFalse();
  });
  it('associates password details without exposing server text', () => {
    accept.and.returnValue(throwError(() => ({ status: 400, error: { details: { password: 'PRIVATE' } } })));
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    c.form.patchValue({ password: 'Valid123!', confirmPassword: 'Valid123!' });
    c.accept();
    expect(c.form.controls.password.hasError('server')).toBeTrue();
    expect(c.form.controls.password.touched).toBeTrue();
    expect(c.passwordMessage()).toContain('Revisa la contraseña');
    expect(c.error()).not.toContain('PRIVATE');
    c.form.controls.password.setValue('weak');
    expect(c.form.controls.password.hasError('server')).toBeFalse();
    expect(c.form.controls.password.hasError('passwordPolicy')).toBeTrue();
  });
  it('does not send a password even if a stale field value exists for an existing account', () => {
    const c = TestBed.createComponent(AcceptInvitationComponent).componentInstance;
    c.preview.update(value => ({ ...value!, requiresPassword: false }));
    c.form.patchValue({ password: 'weak', confirmPassword: 'different' });
    c.accept();
    expect(accept).toHaveBeenCalledOnceWith({ token: 'token' });
  });
});

describe('Invitation password field in the public page', () => {
  it('renders safe validation feedback and removes it when the password changes', async () => {
    const pending = new Subject<LoginResponse>();
    const accept = jasmine.createSpy('acceptInvitation').and.returnValue(pending);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'invitations/accept', component: AcceptInvitationComponent }]),
        { provide: AuthService, useValue: { session: signal(null), acceptInvitation: accept } },
        {
          provide: InvitationService,
          useValue: {
            preview: () =>
              of({
                companyName: 'Company',
                email: 'worker@example.com',
                expiresAt: '2027-01-01T12:00:00',
                requiresPassword: true
              })
          }
        }
      ]
    });
    const harness = await RouterTestingHarness.create();
    const c = await harness.navigateByUrl('/invitations/accept?token=test', AcceptInvitationComponent);
    harness.detectChanges();
    c.form.patchValue({ password: 'Valid123!', confirmPassword: 'Valid123!' });
    harness
      .routeNativeElement!.querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(accept).toHaveBeenCalledOnceWith({ token: 'test', password: 'Valid123!' });
    pending.error({ status: 400, error: { details: { password: 'PRIVATE' } } });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Revisa la contraseña');
    expect(harness.routeNativeElement!.textContent).not.toContain('PRIVATE');
    const input = harness.routeNativeElement!.querySelector('#invitation-password') as HTMLInputElement;
    input.value = 'weak';
    input.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(c.form.controls.password.hasError('server')).toBeFalse();
    expect(c.form.controls.password.hasError('passwordPolicy')).toBeTrue();
    expect(harness.routeNativeElement!.textContent).not.toContain('Revisa la contraseña');
  });
});
