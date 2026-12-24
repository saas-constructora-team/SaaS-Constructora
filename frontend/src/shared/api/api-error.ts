import { FormGroup } from '@angular/forms';
import { ApiError } from '@contracts/api-error';

type HttpFailure = { status?: number; error?: unknown };
type ErrorBody = Partial<ApiError> & { errors?: unknown };

function errorBody(error: HttpFailure): ErrorBody | null {
  return error.error && typeof error.error === 'object' && !Array.isArray(error.error)
    ? (error.error as ErrorBody)
    : null;
}

/** Read field names only; server messages can contain private diagnostics. */
export function validationFields(error: HttpFailure): string[] {
  if (error.status !== 400) return [];
  const body = errorBody(error);
  const fields =
    body?.details && typeof body.details === 'object' && !Array.isArray(body.details)
      ? Object.keys(body.details).filter(key => typeof body.details![key] === 'string')
      : [];
  if (Array.isArray(body?.errors)) {
    for (const item of body.errors) {
      if (item && typeof item === 'object' && typeof item.field === 'string') fields.push(item.field);
    }
  }
  return [...new Set(fields)];
}

export function applyValidationErrors(form: FormGroup, error: HttpFailure): void {
  for (const field of validationFields(error)) {
    // Never interpret server-supplied nested paths or create controls.
    if (!Object.prototype.hasOwnProperty.call(form.controls, field)) continue;
    const control = form.controls[field];
    control.setErrors({ ...control.errors, server: true });
    control.markAsTouched();
    // Angular revalidates on value changes, clearing server errors while retaining local validators.
  }
}

export function safeHttpError(error: HttpFailure): string {
  switch (error.status) {
    case 400:
      return validationFields(error).length ? 'Revisa los campos indicados.' : 'Los datos enviados no son válidos.';
    case 401:
      return 'No se pudo autorizar la solicitud. Revisa tus datos o inicia sesión nuevamente.';
    case 403:
      return 'No tienes permiso para realizar esta acción.';
    case 404:
      return 'No se encontró la información solicitada.';
    case 409:
      return 'La operación entra en conflicto con el estado actual. Revisa los datos.';
    case 503:
      return errorBody(error)?.code === 'SERVICE_UNAVAILABLE'
        ? 'El servicio no está disponible en este momento. Intenta de nuevo en unos segundos.'
        : 'El servicio no está disponible temporalmente.';
    case 0:
      return 'No se pudo conectar con el servidor. Inténtalo nuevamente.';
    default:
      return 'No se pudo completar la operación. Inténtalo nuevamente.';
  }
}
