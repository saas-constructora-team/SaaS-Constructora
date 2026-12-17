import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiError } from '../core/api-error.model';
import { StatsResponse } from './stats.model';

@Injectable({ providedIn: 'root' })
export class StatsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/stats';

  /** `projectId` ausente = toda la empresa visible para el usuario autenticado. */
  get(projectId?: string | null): Observable<StatsResponse> {
    let params = new HttpParams();
    if (projectId) {
      params = params.set('projectId', projectId);
    }
    return this.http.get<StatsResponse>(this.apiUrl, { params });
  }
}

/** Traduce errores de estadísticas a un mensaje claro para la persona usuaria. */
export function statsErrorMessage(error: HttpErrorResponse): string {
  const body = error.error as Partial<ApiError> | null;
  const apiMessage =
    (typeof body?.message === 'string' && body.message) ||
    (body?.code === 'VALIDATION_ERROR'
      ? Object.values(body.details ?? {}).find((value): value is string => typeof value === 'string')
      : null);

  if (error.status === 503) {
    return 'El servicio de estadísticas no está disponible. Intenta de nuevo en unos segundos.';
  }
  switch (error.status) {
    case 400:
      return apiMessage ?? 'Los filtros de estadísticas no son válidos.';
    case 401:
      return 'Tu sesión expiró. Vuelve a iniciar sesión.';
    case 403:
      return 'No tienes permiso para consultar estas estadísticas.';
    case 404:
      return apiMessage ?? 'No se encontró el proyecto solicitado.';
    case 0:
      return 'No se pudo conectar con el servidor. Verifica que esté en ejecución.';
    default:
      return apiMessage ?? 'Ocurrió un error al cargar las estadísticas.';
  }
}
