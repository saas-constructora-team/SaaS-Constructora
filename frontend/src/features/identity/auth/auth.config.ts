/**
 * Configuración pública de Google Identity Services (HU-01).
 *
 * El client-id NO se lee de variables de entorno ni se empaqueta en el bundle:
 * se obtiene en tiempo de ejecución del backend mediante
 * GET /api/auth/google/client-id. El valor es público (aparece en la consola
 * de Google y en el propio ID token), por lo que no supone un secreto.
 */
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

/** Respuesta del endpoint público del backend. */
interface GoogleClientIdResponse {
  clientId: string;
}

@Injectable({ providedIn: 'root' })
export class GoogleClientIdService {
  private readonly http = inject(HttpClient);

  /**
   * Obtiene el client-id de Google desde el backend. Devuelve cadena vacía si
   * el servidor no lo tiene configurado (el componente oculta el botón).
   */
  getClientId(): Observable<string> {
    return this.http
      .get<GoogleClientIdResponse>('/api/auth/google/client-id')
      .pipe(map(response => response.clientId ?? ''));
  }
}
