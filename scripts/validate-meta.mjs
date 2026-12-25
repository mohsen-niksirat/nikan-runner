/* =========================================================================
   NIKAN RUN — Pure Node Meta / OG / Twitter / Manifest Validator
   Verifies social preview readiness (Telegram, WhatsApp, X, iOS PWA).
   ========================================================================= */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function readPngSize(buf) {
  // PNG magic header + IHDR width/height bytes 16..23
  if (buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
    return null;
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

export function validateSeoMeta(rootDir = ROOT) {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const errors = [];

  const requiredPatterns = [
    ['title', /<title>[^<]+<\/title>/i],
    ['description', /<meta\s+name="description"\s+content="[^"]+"/i],
    ['theme-color', /<meta\s+name="theme-color"\s+content="#0f1426"/i],
    ['og:title', /<meta\s+property="og:title"\s+content="[^"]+"/i],
    ['og:description', /<meta\s+property="og:description"\s+content="[^"]+"/i],
    ['og:image', /<meta\s+property="og:image"\s+content="https:\/\/nikan\.mohsen\.loc\.cc\/assets\/og-image\.png"/i],
    ['og:url', /<meta\s+property="og:url"\s+content="https:\/\/nikan\.mohsen\.loc\.cc\/?"/i],
    ['og:type', /<meta\s+property="og:type"\s+content="website"/i],
    ['og:locale', /<meta\s+property="og:locale"\s+content="fa_IR"/i],
    ['og:locale:alternate', /<meta\s+property="og:locale:alternate"\s+content="en_US"/i],
    ['twitter:card', /<meta\s+name="twitter:card"\s+content="summary_large_image"/i],
    ['twitter:title', /<meta\s+name="twitter:title"\s+content="[^"]+"/i],
    ['twitter:description', /<meta\s+name="twitter:description"\s+content="[^"]+"/i],
    [
      'twitter:image',
      /<meta\s+name="twitter:image"\s+content="https:\/\/nikan\.mohsen\.loc\.cc\/assets\/og-image\.png"/i,
    ],
    ['apple-mobile-web-app-capable', /<meta\s+name="apple-mobile-web-app-capable"\s+content="yes"/i],
    [
      'apple-mobile-web-app-status-bar-style',
      /<meta\s+name="apple-mobile-web-app-status-bar-style"\s+content="black-translucent"/i,
    ],
    ['apple-touch-icon', /<link\s+rel="apple-touch-icon"\s+href="\.\/icons\/apple-touch-icon\.png"/i],
    ['manifest', /<link\s+rel="manifest"\s+href="\.\/manifest\.webmanifest"/i],
  ];

  for (const [label, re] of requiredPatterns) {
    if (!re.test(html)) errors.push(`Missing or invalid meta tag: ${label}`);
  }

  const ogPath = path.join(rootDir, 'assets', 'og-image.png');
  let ogBytes = 0;
  let ogSize = null;
  if (!fs.existsSync(ogPath)) {
    errors.push('Missing assets/og-image.png');
  } else {
    const buf = fs.readFileSync(ogPath);
    ogBytes = buf.length;
    ogSize = readPngSize(buf);
    if (!ogSize || ogSize.width !== 1200 || ogSize.height !== 630) {
      errors.push(`og-image.png must be 1200x630 (got ${ogSize ? `${ogSize.width}x${ogSize.height}` : 'invalid'})`);
    }
    if (ogBytes >= 300 * 1024) {
      errors.push(`og-image.png must be <300KB (got ${(ogBytes / 1024).toFixed(1)}KB)`);
    }
  }

  return { ok: errors.length === 0, errors, ogBytes, ogSize };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = validateSeoMeta();
  if (!res.ok) {
    console.error('[validate-meta] FAILED:\n' + res.errors.map((e) => `  - ${e}`).join('\n'));
    process.exit(1);
  }
  console.log(
    `[validate-meta] OK — all OG/Twitter/iOS meta tags valid, og-image.png ${res.ogSize.width}x${res.ogSize.height} (${(res.ogBytes / 1024).toFixed(1)} KB)`
  );
}
