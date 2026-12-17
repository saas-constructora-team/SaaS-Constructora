import { FormControl, FormGroup, Validators } from '@angular/forms';
import { applyValidationErrors, safeHttpError, validationFields } from './api-error';

describe('Safe API errors', () => {
  it('maps details and legacy errors only to existing direct controls', () => {
    const form = new FormGroup({ email: new FormControl('user@example.com') });
    const error = {
      status: 400,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'PRIVATE',
        details: { email: 'PRIVATE', unknown: 'PRIVATE', 'nested.email': 'PRIVATE' },
        errors: [{ field: 'email', defaultMessage: 'PRIVATE' }]
      }
    };
    applyValidationErrors(form, error);
    expect(form.controls.email.hasError('server')).toBeTrue();
    expect(form.controls.email.touched).toBeTrue();
    expect(Object.keys(form.controls)).toEqual(['email']);
    expect(safeHttpError(error)).toBe('Revisa los campos indicados.');
    expect(error.error.code).toBe('VALIDATION_ERROR');
  });
  it('clears server errors on edit and preserves local validators', () => {
    const email = new FormControl('', [Validators.required, Validators.email]);
    applyValidationErrors(new FormGroup({ email }), { status: 400, error: { details: { email: 'PRIVATE' } } });
    expect(email.hasError('server')).toBeTrue();
    expect(email.hasError('required')).toBeTrue();
    email.setValue('invalid');
    expect(email.hasError('server')).toBeFalse();
    expect(email.hasError('email')).toBeTrue();
    email.setValue('valid@example.com');
    expect(email.valid).toBeTrue();
  });
  it('supports the previous field error format', () => {
    const email = new FormControl('user@example.com');
    applyValidationErrors(new FormGroup({ email }), {
      status: 400,
      error: {
        errors: [{ field: 'email', defaultMessage: 'PRIVATE' }]
      }
    });
    expect(email.hasError('server')).toBeTrue();
    expect(email.touched).toBeTrue();
  });
  it('ignores malformed bodies and non-validation statuses', () => {
    for (const body of [null, 'PRIVATE', { details: [] }, { details: null }, { errors: ['PRIVATE', null] }]) {
      expect(validationFields({ status: 400, error: body })).toEqual([]);
    }
    expect(validationFields({ status: 500, error: { details: { email: 'PRIVATE' } } })).toEqual([]);
  });
  it('never displays diagnostic messages including legacy general errors', () => {
    for (const status of [0, 400, 401, 403, 404, 409, 500, 503, 502]) {
      expect(
        safeHttpError({
          status,
          error: { message: 'PRIVATE', details: { email: 'PRIVATE' }, errors: [{ defaultMessage: 'PRIVATE' }] }
        })
      ).not.toContain('PRIVATE');
    }
  });
  it('retains the code-aware service unavailable response', () => {
    expect(safeHttpError({ status: 503, error: { code: 'SERVICE_UNAVAILABLE', message: 'PRIVATE' } })).toBe(
      'El servicio no está disponible en este momento. Intenta de nuevo en unos segundos.'
    );
    expect(safeHttpError({ status: 503 })).toBe('El servicio no está disponible temporalmente.');
  });
});
