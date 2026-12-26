/* =========================================================================
   NIKAN RUN — Pure Node PWA Manifest & Icon Asset Validator
   ========================================================================= */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export function validatePwaManifest(rootDir = ROOT) {
  const errors = [];
  const manifestPath = path.join(rootDir, 'manifest.webmanifest');
  if (!fs.existsSync(manifestPath)) {
    return { ok: false, errors: ['Missing manifest.webmanifest'] };
  }

  let m;
  try {
    m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (err) {
    return { ok: false, errors: [`Invalid JSON in manifest.webmanifest: ${err.message}`] };
  }

  if (!m.name || !m.short_name) errors.push('Manifest missing name or short_name');
  if (m.display !== 'standalone') errors.push(`Manifest display should be standalone (got ${m.display})`);
  if (m.theme_color !== '#0f1426') errors.push(`Manifest theme_color mismatch (got ${m.theme_color})`);
  if (m.background_color !== '#0b0e18') errors.push(`Manifest background_color mismatch (got ${m.background_color})`);

  const icons = Array.isArray(m.icons) ? m.icons : [];
  const hasAny192 = icons.some((i) => i.sizes === '192x192' && i.purpose === 'any');
  const hasAny512 = icons.some((i) => i.sizes === '512x512' && i.purpose === 'any');
  const hasMask192 = icons.some((i) => i.sizes === '192x192' && i.purpose === 'maskable');
  const hasMask512 = icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable');
  if (!hasAny192 || !hasAny512 || !hasMask192 || !hasMask512) {
    errors.push('Manifest must declare separate any and maskable icons for 192x192 and 512x512');
  }

  for (const ic of icons) {
    const clean = String(ic.src || '').replace(/^\.\//, '');
    const fp = path.join(rootDir, clean);
    if (!fs.existsSync(fp)) {
      errors.push(`Missing icon file: ${clean}`);
    } else if (fs.statSync(fp).size >= 100 * 1024) {
      errors.push(`Icon exceeds 100KB limit: ${clean}`);
    }
  }

  if (!Array.isArray(m.shortcuts) || m.shortcuts.length < 2) {
    errors.push('Manifest should include at least 2 shortcuts (Quick Play & Leaderboard)');
  }

  return { ok: errors.length === 0, errors, iconCount: icons.length, shortcutCount: m.shortcuts?.length || 0 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = validatePwaManifest();
  if (!res.ok) {
    console.error('[validate-pwa] FAILED:\n' + res.errors.map((e) => `  - ${e}`).join('\n'));
    process.exit(1);
  }
  console.log(`[validate-pwa] OK — ${res.iconCount} icons (<100KB each), ${res.shortcutCount} shortcuts, standalone.`);
}
