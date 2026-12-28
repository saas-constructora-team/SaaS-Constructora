import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { safeHttpError } from '@shared/api/api-error';
import { AccessResponse } from '@contracts/access';
import { Observable, of, shareReplay, tap, throwError, catchError, finalize } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { LoginResponse } from '@contracts/session';

/**
 * Acceso global de la sesión: empresas activas, capacidades efectivas y
 * proyectos visibles en todas las empresas. Toda respuesta se descarta si la
 * sesión cambió mientras la petición estaba en vuelo.
 */
@Injectable({ providedIn: 'root' })
export class AccessService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly loaded = signal<{ session: LoginResponse; data: AccessResponse } | null>(null);
  private inFlight: { session: LoginResponse; request: Observable<AccessResponse> } | null = null;

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly access = computed<AccessResponse | null>(() => {
    const loaded = this.loaded();
    return loaded && loaded.session === this.auth.session() ? loaded.data : null;
  });

  /** Devuelve el acceso ya cargado o lanza una única petición por sesión. */
  ensureLoaded(): Observable<AccessResponse> {
    const session = this.auth.session();
    if (!session) return throwError(() => new Error('Sin sesión activa'));
    const current = this.access();
    if (current) return of(current);
    if (this.inFlight?.session === session) return this.inFlight.request;

    this.loading.set(true);
    this.error.set(null);
    const request = this.http.get<AccessResponse>('/api/projects/access').pipe(
      tap(data => {
        if (this.auth.session() === session) {
          this.loaded.set({ session, data });
          this.error.set(null);
          this.loading.set(false);
        }
      }),
      catchError(error => {
        if (this.auth.session() === session) {
          this.error.set(safeHttpError(error));
          this.loading.set(false);
        }
        return throwError(() => error);
      }),
      finalize(() => {
        if (this.inFlight?.session === session) this.inFlight = null;
      }),
      shareReplay(1)
    );
    this.inFlight = { session, request };
    return request;
  }

  /** Fuerza una lectura nueva tras cambiar de empresa o de sesión. */
  refresh(): Observable<AccessResponse> {
    this.loaded.set(null);
    this.inFlight = null;
    return this.ensureLoaded();
  }
}
