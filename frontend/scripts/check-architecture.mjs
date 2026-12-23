#!/usr/bin/env node
/**
 * Guard de límites arquitectónicos del frontend (sin dependencias externas).
 * Verifica:
 *  - imports relativos que cruzan zonas top-level (salvo arranque/configuración)
 *  - deep imports a otro feature (salvo componentes/rutas lazy del composition root)
 *  - inversión de capas: shared/types -> features/app
 *  - paths rotos (incluidos alias)
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const IMPORT_RE = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"]+)\1/g;
const ROUTE_ENTRY_RE = /\.(component|routes)$/;

// Únicas excepciones de relative-cross-zone: bootstrap de Angular y configuración de entorno.
const ROOT_RELATIVE_ALLOWLIST = new Set([
  'src/main.ts:src/app/app.config.ts',
  'src/main.ts:src/app/app.component.ts',
  'src/shared/api/api-url.ts:src/environments/environment.ts'
]);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function toPosix(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

function zone(rel) {
  const parts = rel.split('/');
  if (parts[0] !== 'src') return 'external';
  if (parts[1] === 'features' && parts.length > 3) return `features/${parts[2]}`;
  if (parts[1] === 'app' || parts[1] === 'shared' || parts[1] === 'types') return parts[1];
  return 'root';
}

function resolveAlias(spec) {
  if (spec.startsWith('@contracts/')) return `src/types/${spec.slice('@contracts/'.length)}`;
  if (spec.startsWith('@shared/')) return `src/shared/${spec.slice('@shared/'.length)}`;
  if (spec.startsWith('@features/')) return `src/features/${spec.slice('@features/'.length)}`;
  if (spec.startsWith('@app/')) return `src/app/${spec.slice('@app/'.length)}`;
  return null;
}

const violations = [];
const files = walk(SRC).filter(p => p.endsWith('.ts'));

for (const file of files) {
  const src = toPosix(file);
  const text = fs.readFileSync(file, 'utf8');
  const srcZone = zone(src);

  for (const match of text.matchAll(IMPORT_RE)) {
    const spec = match[2];
    if (spec.startsWith('node:') || (!spec.startsWith('.') && !spec.startsWith('@'))) continue;
    if (spec.startsWith('@angular/') || spec.startsWith('@lucide/')) continue;

    let target;
    if (spec.startsWith('.')) {
      target = path
        .normalize(path.join(path.dirname(src), spec))
        .split(path.sep)
        .join('/');
    } else {
      const mapped = resolveAlias(spec);
      if (mapped === null) continue; // paquete externo (@rxjs, etc.)
      target = mapped;
    }

    const abs = path.join(ROOT, target);
    const exists = fs.existsSync(abs + '.ts') || fs.existsSync(path.join(abs, 'index.ts')) || fs.existsSync(abs);
    if (!exists) {
      violations.push(`${src}: path roto '${spec}' -> ${target}`);
      continue;
    }

    const targetZone = zone(target.endsWith('.ts') ? target : target + '.ts');
    if (targetZone === 'external') continue;

    if (spec.startsWith('.') && srcZone !== targetZone) {
      const key = `${src}:${target.endsWith('.ts') ? target : target + '.ts'}`;
      if (!ROOT_RELATIVE_ALLOWLIST.has(key)) {
        violations.push(`${src}: import relativo entre zonas (${srcZone} -> ${targetZone}) '${spec}'`);
      }
    }

    if ((srcZone === 'shared' || srcZone === 'types') && (targetZone.startsWith('features/') || targetZone === 'app')) {
      violations.push(`${src}: inversión de capas (${srcZone} -> ${targetZone}) '${spec}'`);
    }

    if (spec.startsWith('@features/')) {
      const parts = target.split('/');
      const owner = parts[2];
      const deep = parts.length > 3;
      if (srcZone !== `features/${owner}` && deep && !ROUTE_ENTRY_RE.test(parts[parts.length - 1])) {
        violations.push(`${src}: deep import a @features/${owner} (usar barrel) '${spec}'`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error(`check:arch — ${violations.length} violación(es):`);
  for (const v of violations) console.error('  ' + v);
  process.exit(1);
}
console.log(`check:arch OK — ${files.length} ficheros TS verificados`);
