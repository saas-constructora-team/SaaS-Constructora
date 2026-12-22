import { environment } from '../../environments/environment';

const API_PREFIX = '/api';

/**
 * Resuelve una ruta `/api/...` contra la base del backend configurada.
 * Acepta bases con o sin el sufijo `/api` para no duplicarlo.
 * En desarrollo la base es vacía: la ruta se deja relativa y la resuelve
 * `proxy.conf.json`.
 */
export function apiUrl(path: string): string {
  const baseUrl: string = environment.apiBaseUrl;
  if (!baseUrl || !path.startsWith(API_PREFIX)) {
    return path;
  }

  const base = baseUrl.replace(/\/+$/, '');
  const rest = path.slice(API_PREFIX.length);
  return base.endsWith(API_PREFIX) ? `${base}${rest}` : `${base}${API_PREFIX}${rest}`;
}
