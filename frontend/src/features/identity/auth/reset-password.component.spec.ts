import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { AuthService } from './auth.service';
import { ResetPasswordComponent } from './reset-password.component';

describe('ResetPasswordComponent validation', () => {
  let reset: jasmine.Spy;
  beforeEach(() => {
    reset = jasmine.createSpy('resetPassword').and.returnValue(of({ message: 'Contraseña actualizada' }));
    TestBed.configureTestingModule({
      imports: [ResetPasswordComponent],
      providers: [{ provide: AuthService, useValue: { resetPassword: reset } }]
    });
  });
  it('blocks weak passwords, renders mismatch and sends no confirmation', () => {
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    const c = fixture.componentInstance;
    fixture.detectChanges();
    c.token = 'test-token';
    for (const password of ['12345678', 'abcdefgh', 'Abcd1234', 'A1!']) {
      c.form.setValue({ newPassword: password, confirmPassword: password });
      c.onSubmit();
    }
    expect(reset).not.toHaveBeenCalled();
    c.form.setValue({ newPassword: 'Valid123!', confirmPassword: 'different' });
    c.onSubmit();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Las contraseñas no coinciden');
    c.form.controls.confirmPassword.setValue('Valid123!');
    c.onSubmit();
    expect(reset).toHaveBeenCalledOnceWith({ token: 'test-token', newPassword: 'Valid123!' });
  });
  it('renders server errors and clears them on edit without losing local validation', () => {
    const pending = new Subject<never>();
    reset.and.returnValue(pending);
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    const c = fixture.componentInstance;
    fixture.detectChanges();
    c.token = 'test-token';
    c.form.setValue({ newPassword: 'Valid123!', confirmPassword: 'Valid123!' });
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(reset).toHaveBeenCalledTimes(1);
    pending.error({ status: 400, error: { details: { newPassword: 'PRIVATE' } } });
    fixture.detectChanges();
    expect(c.form.controls.newPassword.hasError('server')).toBeTrue();
    expect(c.form.controls.newPassword.touched).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('Revisa la contraseña');
    expect(fixture.nativeElement.textContent).not.toContain('PRIVATE');
    const input = fixture.nativeElement.querySelector('#reset-password') as HTMLInputElement;
    input.value = 'weak';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(c.form.controls.newPassword.hasError('server')).toBeFalse();
    expect(c.form.controls.newPassword.hasError('passwordPolicy')).toBeTrue();
    input.value = 'Changed123!';
    input.dispatchEvent(new Event('input'));
    expect(c.form.controls.newPassword.valid).toBeTrue();
  });
  it('blocks duplicate submissions while waiting', () => {
    reset.and.returnValue(new Subject());
    const c = TestBed.createComponent(ResetPasswordComponent).componentInstance;
    c.form.setValue({ newPassword: 'Valid123!', confirmPassword: 'Valid123!' });
    c.onSubmit();
    c.onSubmit();
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
