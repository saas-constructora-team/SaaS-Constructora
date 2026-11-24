/**
 * Configuración pública de desarrollo.
 * En producción se sustituye por `environment.prod.ts` mediante `fileReplacements`.
 * Vacío para que `ng serve` resuelva `/api` con proxy.conf.json.
 */
export const environment = {
  apiBaseUrl: ''
} as const;
