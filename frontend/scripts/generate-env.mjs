#!/usr/bin/env node
/**
 * Genera src/environments/environment.ts sin valores sensibles ni de configuración.
 *
 * El frontend NO usa variables de entorno: el client-id de Google se obtiene
 * en tiempo de ejecución desde GET /api/auth/google/client-id del backend.
 * Este script se mantiene para preservar el contrato de los hooks npm
 * (prestart/prebuild/prewatch) y el archivo environment.ts que consume Angular.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = resolve(frontendRoot, 'src', 'environments', 'environment.ts');

mkdirSync(dirname(outputPath), { recursive: true });

const fileContent = `/* AUTO-GENERADO por scripts/generate-env.mjs.
 * El frontend no usa variables de entorno: la configuración pública se obtiene
 * del backend en tiempo de ejecución. No editar a mano.
 */
export const environment = {} as const;
`;

writeFileSync(outputPath, fileContent);
console.log(`[generate-env] ${outputPath} generado sin variables de entorno.`);
