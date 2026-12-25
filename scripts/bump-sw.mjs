/* =========================================================================
   NIKAN RUN — Zero-Dependency Deterministic Service Worker Hash Bumper
   Usage:
     node scripts/bump-sw.mjs          # updates CACHE_VERSION & CORE_ASSETS
     node scripts/bump-sw.mjs --check  # exits 1 if sw.js is out of date
   ========================================================================= */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SW_PATH = path.join(ROOT, 'sw.js');

const ROOT_FILES = ['index.html', 'manifest.webmanifest'];
const ASSET_DIRS = ['src', 'assets', 'vendor', 'icons'];
const TEXT_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.svg', '.webmanifest', '.json']);
const ALLOWED_EXTS = new Set([...TEXT_EXTS, '.glb', '.wasm', '.png', '.jpg', '.jpeg', '.webp']);

const EXCLUDE_PRECACHE = (rel) => rel === 'assets/og-image.png' || rel.startsWith('icons/splash-');

function walk(relDir, out) {
  const full = path.join(ROOT, relDir);
  if (!fs.existsSync(full)) return;
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const rel = path.posix.join(relDir.replace(/\\/g, '/'), entry.name);
    if (entry.isDirectory()) {
      walk(rel, out);
    } else if (entry.isFile() && ALLOWED_EXTS.has(path.extname(entry.name).toLowerCase()) && !EXCLUDE_PRECACHE(rel)) {
      out.push(rel);
    }
  }
}

export function collectAssets() {
  const list = [];
  for (const f of ROOT_FILES) {
    if (fs.existsSync(path.join(ROOT, f))) list.push(f);
  }
  for (const d of ASSET_DIRS) {
    walk(d, list);
  }
  list.sort((a, b) => a.localeCompare(b));
  return list;
}

export function computeHash(files) {
  const h = crypto.createHash('sha256');
  for (const rel of files) {
    h.update(rel);
    h.update('\0');
    const raw = fs.readFileSync(path.join(ROOT, rel));
    if (TEXT_EXTS.has(path.extname(rel).toLowerCase())) {
      // Normalize CRLF -> LF so Windows and Linux CI produce identical hashes
      const normalized = raw.toString('utf8').replace(/\r\n/g, '\n');
      h.update(normalized, 'utf8');
    } else {
      h.update(raw);
    }
    h.update('\0');
  }
  return h.digest('hex').slice(0, 10);
}

const files = collectAssets();
const hash = computeHash(files);
const version = `nikan-run-${hash}`;
const coreAssetUrls = ['./', ...files.map((f) => `./${f}`)];

const swRaw = fs.readFileSync(SW_PATH, 'utf8');
const hasEol = swRaw.includes('\r\n') ? '\r\n' : '\n';

const versionRe = /const CACHE_VERSION = '[^']+';/;
const assetsRe = /\/\/ <AUTO-ASSETS-START>[\s\S]*?\/\/ <AUTO-ASSETS-END>/;

if (!versionRe.test(swRaw) || !assetsRe.test(swRaw)) {
  console.error('[bump-sw] Missing CACHE_VERSION or AUTO-ASSETS markers in sw.js');
  process.exit(1);
}

const assetsBlock = [
  '// <AUTO-ASSETS-START>',
  'const CORE_ASSETS = [',
  ...coreAssetUrls.map((u) => `  '${u}',`),
  '];',
  '// <AUTO-ASSETS-END>',
].join(hasEol);

const nextSw = swRaw.replace(versionRe, `const CACHE_VERSION = '${version}';`).replace(assetsRe, assetsBlock);

const checkOnly = process.argv.includes('--check');
if (nextSw === swRaw) {
  console.log(`[bump-sw] sw.js is up to date (${version}, ${coreAssetUrls.length} entries).`);
  process.exit(0);
}

if (checkOnly) {
  console.error(`[bump-sw] sw.js is stale! Expected ${version}. Run: node scripts/bump-sw.mjs`);
  process.exit(1);
}

fs.writeFileSync(SW_PATH, nextSw, 'utf8');
console.log(`[bump-sw] Updated sw.js -> ${version} (${coreAssetUrls.length} entries).`);
