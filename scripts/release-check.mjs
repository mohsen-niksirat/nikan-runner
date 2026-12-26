/* =========================================================================
   NIKAN RUN — Automated Release Gate Checker (`npm run release:check`)
   Prints pass/fail status for every item in docs/RELEASE_CHECKLIST.md.
   ========================================================================= */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateSeoMeta } from './validate-meta.mjs';
import { validatePwaManifest } from './validate-pwa.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const results = [];
const record = (name, ok, detail = '') => results.push({ name, ok, detail });

// 1) Version alignment (package.json === config.js APP_VERSION)
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const cfgRaw = fs.readFileSync(path.join(ROOT, 'src', 'config.js'), 'utf8');
const cfgMatch = cfgRaw.match(/APP_VERSION\s*=\s*'([^']+)'/);
const cfgVer = cfgMatch ? cfgMatch[1] : 'missing';
record(
  'Version match (package.json & APP_VERSION)',
  pkg.version === '0.5.0' && cfgVer === '0.5.0',
  `${pkg.version} / ${cfgVer}`
);

// 2) OG / Twitter / iOS meta tags + og-image.png <300KB & 1200x630
const seo = validateSeoMeta(ROOT);
record(
  'OG/Twitter/iOS meta tags & og-image.png',
  seo.ok,
  seo.ok ? `${seo.ogSize.width}x${seo.ogSize.height}, ${(seo.ogBytes / 1024).toFixed(1)}KB` : seo.errors.join('; ')
);

// 3) Standalone PWA manifest, maskable icons <100KB, shortcuts
const pwa = validatePwaManifest(ROOT);
record(
  'PWA manifest, maskable icons (<100KB) & shortcuts',
  pwa.ok,
  pwa.ok ? `${pwa.iconCount} icons, ${pwa.shortcutCount} shortcuts` : pwa.errors.join('; ')
);

// 4) Zero audio binary files (100% Web Audio synthesized)
const badAudio = [];
const walkDir = (dir) => {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git') continue;
    const fp = path.join(dir, ent.name);
    if (ent.isDirectory()) walkDir(fp);
    else if (/\.(mp3|ogg|wav)$/i.test(ent.name)) badAudio.push(path.relative(ROOT, fp));
  }
};
walkDir(ROOT);
record('Zero binary audio files (.mp3/.ogg/.wav)', badAudio.length === 0, `${badAudio.length} found`);

// 5) Service Worker hash freshness
let swOk = false;
try {
  execFileSync(process.execPath, [path.join(__dirname, 'bump-sw.mjs'), '--check'], { stdio: 'pipe' });
  swOk = true;
} catch {
  swOk = false;
}
record('Service Worker cache version up to date', swOk, swOk ? 'sw.js synced' : 'run npm run sw:bump');

// 6) Release checklist doc exists
const checklistOk = fs.existsSync(path.join(ROOT, 'docs', 'RELEASE_CHECKLIST.md'));
record('docs/RELEASE_CHECKLIST.md present', checklistOk);

let failed = 0;
console.log('\n=== NIKAN RUN v0.5.0 Release Gate Check ===');
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
  if (!r.ok) failed += 1;
}
console.log(`===========================================\n`);
if (failed > 0) process.exit(1);
