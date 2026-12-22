import { InjectionToken } from '@angular/core';

/**
 * Puerto de sesión para adaptadores de transporte (`api`, `realtime`).
 * El composition root lo provee a partir del feature `identity`, de modo que
 * `shared` no dependa de ningún feature del dominio.
 */
export const AUTH_ACCESS_TOKEN = new InjectionToken<() => string | null>('AUTH_ACCESS_TOKEN');
