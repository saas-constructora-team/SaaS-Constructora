import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const PASSWORD_MESSAGE = 'La contraseña debe tener al menos 8 caracteres e incluir letras, números y símbolos.';

/** Mirrors the backend PasswordPolicy: ASCII letters/digits and DOTALL. */
export const passwordPolicy: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  if (control.value == null || control.value === '') return null; // Required is a separate validator.
  return typeof control.value === 'string' && /^(?=.*[A-Za-z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$/su.test(control.value)
    ? null
    : { passwordPolicy: true };
};

export function passwordError(control: AbstractControl): string {
  if (control.hasError('server')) return 'Revisa la contraseña indicada.';
  if (control.hasError('required')) return 'La contraseña es obligatoria.';
  if (control.hasError('maxlength'))
    return `La contraseña no puede superar los ${control.getError('maxlength').requiredLength} caracteres.`;
  return PASSWORD_MESSAGE;
}
