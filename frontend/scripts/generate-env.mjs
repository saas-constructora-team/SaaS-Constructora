#!/usr/bin/env node
/**
 * Genera src/environments/environment.ts con la configuración PÚBLICA del
 * frontend (valores que se empaquetan en el bundle del navegador).
 *
 * - API_BASE_URL: base del backend. Vacía en desarrollo (`ng serve` resuelve
 *   `/api` mediante proxy.conf.json); en producción debe apuntar al despliegue,
 *   p. ej. https://saas-constructora-backend.onrender.com
 * - El client-id de Google NO va aquí: se obtiene en tiempo de ejecución desde
 *   GET /api/auth/google/client-id del backend.
 *
 * NUNCA incluir secretos del backend (BD, JWT, API keys privadas).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = resolve(frontendRoot, 'src', 'environments', 'environment.ts');

// Se normaliza sin barras finales para que `${apiBaseUrl}/api/...` sea siempre válido.
const apiBaseUrl = (process.env.API_BASE_URL ?? '').trim().replace(/\/+$/, '');

mkdirSync(dirname(outputPath), { recursive: true });

const fileContent = `/* AUTO-GENERADO por scripts/generate-env.mjs. No editar a mano.
 * La configuración pública se define en tiempo de build; el client-id de
 * Google se obtiene del backend en tiempo de ejecución.
 */
export const environment = {
  apiBaseUrl: ${JSON.stringify(apiBaseUrl)}
} as const;
`;

writeFileSync(outputPath, fileContent);
console.log(
  `[generate-env] ${outputPath} generado (apiBaseUrl=${apiBaseUrl || '(relativo /api)'})`
);
