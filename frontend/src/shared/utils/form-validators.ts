import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const notBlank: ValidatorFn = control =>
  typeof control.value === 'string' && !!control.value.trim() ? null : { required: true };

/** Angular number inputs supply numbers; reject NaN, infinity and coerced text. */
export function finiteNumber(allowZero = false): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (control.value === null || control.value === '') return { required: true };
    return typeof control.value === 'number' &&
      Number.isFinite(control.value) &&
      (allowZero ? control.value >= 0 : control.value > 0)
      ? null
      : { numericValue: true };
  };
}

export const purchaseDate: ValidatorFn = control => {
  const value = control.value;
  if (!value) return { required: true };
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { date: true };
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? null : { date: true };
};
