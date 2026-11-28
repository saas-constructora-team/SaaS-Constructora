/**
 * Configuración pública de producción.
 * Se aplica automáticamente en `ng build` mediante `fileReplacements` (angular.json).
 * Es un valor público: se empaqueta en el bundle del navegador.
 */
export const environment = {
  apiBaseUrl: 'https://saas-constructora-backend.onrender.com/api'
} as const;
