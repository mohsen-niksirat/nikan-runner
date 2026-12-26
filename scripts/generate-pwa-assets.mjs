/* =========================================================================
   NIKAN RUN — Offline Maskable Icon & iOS Splash Screen Generator
   Uses local Python Pillow to pad existing icons/icon-512.png with safe zone
   margins and produce lightweight (<40KB) iOS apple-touch-startup-image PNGs.
   ========================================================================= */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'icons', 'icon-512.png');

const pyScript = `
import os
from PIL import Image, ImageDraw

src = Image.open(r'${SRC}').convert('RGBA')
bg_rgb = (11, 14, 24)
out_dir = os.path.dirname(r'${SRC}')

def save_quant(im, fname, colors=128):
    p = os.path.join(out_dir, fname)
    q = im.convert('RGB').quantize(colors=colors, method=Image.Quantize.FASTOCTREE)
    q.save(p, format='PNG', optimize=True)
    kb = os.path.getsize(p) / 1024
    print(f'[pwa-assets] {fname}: {im.size[0]}x{im.size[1]} ({kb:.1f} KB)')

# Safe-zone maskable icons (inner icon scaled to 76% centered on #0b0e18)
for size in (192, 512):
    canvas = Image.new('RGBA', (size, size), (*bg_rgb, 255))
    inner = int(size * 0.76)
    resized = src.resize((inner, inner), Image.Resampling.LANCZOS)
    off = (size - inner) // 2
    canvas.paste(resized, (off, off), resized)
    save_quant(canvas, f'icon-maskable-{size}.png', colors=128)

# Common iOS splash screens
splashes = [
    (750, 1334),
    (1170, 2532),
    (1179, 2556),
    (1290, 2796),
]
for w, h in splashes:
    canvas = Image.new('RGBA', (w, h), (*bg_rgb, 255))
    # Subtle radial glow ring behind centered icon
    draw = ImageDraw.Draw(canvas, 'RGBA')
    cx, cy = w // 2, int(h * 0.46)
    r = int(min(w, h) * 0.28)
    for step in range(8, 0, -1):
        rr = int(r * (step / 8))
        alpha = int(16 * (1 - step / 9))
        draw.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=(255, 126, 87, alpha))
    icon_sz = int(min(w, h) * 0.28)
    resized = src.resize((icon_sz, icon_sz), Image.Resampling.LANCZOS)
    canvas.paste(resized, (cx - icon_sz // 2, cy - icon_sz // 2), resized)
    save_quant(canvas, f'splash-{w}x{h}.png', colors=96)
`;

if (!fs.existsSync(SRC)) {
  console.error('[pwa-assets] Missing icons/icon-512.png');
  process.exit(1);
}
execFileSync('python', ['-c', pyScript], { stdio: 'inherit' });
