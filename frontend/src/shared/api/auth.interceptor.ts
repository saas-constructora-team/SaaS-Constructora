import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { apiUrl } from './api-url';

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

const SESSION_KEY = 'constructora.session';

/**
 * Reescribe las URLs relativas `/api/...` a la base del backend definida en
 * `environment.ts` / `environment.prod.ts`, y adjunta el JWT de la sesión.
 * Así basta un único punto de configuración, incluso para los servicios que
 * tienen la ruta escrita directamente. En desarrollo la base es vacía y
 * `ng serve` aplica proxy.conf.json. El tenant lo deriva el servidor del token.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api')) {
    return next(req);
  }

  const token = req.context.get(SKIP_AUTH) ? null : readAccessToken();
  return next(
    token
      ? req.clone({ url: apiUrl(req.url), setHeaders: { Authorization: `Bearer ${token}` } })
      : req.clone({ url: apiUrl(req.url) })
  ).pipe(
    catchError(error => {
      // Token rechazado por el servidor: se descarta la sesión para que al recargar el guard redirija al login.
      if (token && error instanceof HttpErrorResponse && error.status === 401) {
        localStorage.removeItem(SESSION_KEY);
      }
      return throwError(() => error);
    })
  );
};

function readAccessToken(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) {
      return null;
    }
    const session = JSON.parse(raw) as { accessToken?: unknown };
    return typeof session.accessToken === 'string' ? session.accessToken : null;
  } catch {
    return null;
  }
}
