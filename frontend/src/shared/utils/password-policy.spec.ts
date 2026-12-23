import { FormControl, Validators } from '@angular/forms';
import { passwordError, passwordPolicy } from './password-policy';

describe('Backend password policy', () => {
  for (const value of ['Valid123!', 'Abc1234 ', 'Abc1234\n', 'Abc1234á', 'Abc1234😀']) {
    it(`accepts the backend character rules (${JSON.stringify(value)})`, () => {
      expect(new FormControl(value, passwordPolicy).valid).toBeTrue();
    });
  }
  for (const value of ['12345678', 'abcdefgh', 'Abcd1234', 'Letters!!', 'A1!', 'áááá123!']) {
    it(`rejects insufficient complexity (${value})`, () => {
      expect(new FormControl(value, passwordPolicy).hasError('passwordPolicy')).toBeTrue();
    });
  }
  it('keeps required and DTO-specific maximum length separate', () => {
    expect(new FormControl('', passwordPolicy).valid).toBeTrue();
    expect(new FormControl('', [Validators.required, passwordPolicy]).hasError('required')).toBeTrue();
    const value = 'Valid123!' + 'a'.repeat(100);
    expect(new FormControl(value, passwordPolicy).valid).toBeTrue();
    const invitation = new FormControl(value, [passwordPolicy, Validators.maxLength(100)]);
    expect(invitation.hasError('maxlength')).toBeTrue();
    expect(passwordError(invitation)).toContain('100');
  });
});
