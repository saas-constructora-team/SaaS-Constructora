import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../environments/environment';

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

const SESSION_KEY = 'constructora.session';

/**
 * Reescribe las URLs relativas `/api/...` a la base del backend definida en
 * tiempo de build, y adjunta el JWT de la sesión. Así basta un único punto de
 * configuración, incluso para los servicios que tienen la ruta escrita
 * directamente. En desarrollo `apiBaseUrl` es vacío y `ng serve` aplica
 * proxy.conf.json. El tenant lo deriva el servidor desde el token.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const url = req.url.startsWith('/api') && environment.apiBaseUrl
    ? `${environment.apiBaseUrl}${req.url}`
    : req.url;

  const isApiRequest =
    url.startsWith('/api') ||
    (environment.apiBaseUrl.length > 0 &&
      url.startsWith(`${environment.apiBaseUrl}/api`));
  if (!isApiRequest) {
    return next(req);
  }

  const token = req.context.get(SKIP_AUTH) ? null : readAccessToken();
  return next(
    token
      ? req.clone({ url, setHeaders: { Authorization: `Bearer ${token}` } })
      : req.clone({ url })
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
