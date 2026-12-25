/* =========================================================================
   NIKAN RUN — Offline OG Image Generator (Real Gameplay Screenshot + RTL HTML)
   Uses local Headless Edge + optional Python Pillow PNG quantization (<300KB).
   Zero runtime dependencies; commits only the final optimized assets/og-image.png.
   ========================================================================= */

import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TPL = JSON.parse(fs.readFileSync(path.join(__dirname, 'og-template.json'), 'utf8'));
const OUT_PNG = path.join(ROOT, 'assets', 'og-image.png');
const RAW_PNG = path.join(ROOT, 'assets', '.og-raw-tmp.png');
const TMP_HTML = path.join(__dirname, '.og-render-tmp.html');

const bgPath = path.join(ROOT, TPL.backgroundScreenshot);
const bgDataUri = `data:image/png;base64,${fs.readFileSync(bgPath).toString('base64')}`;

const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${TPL.width}px;
    height: ${TPL.height}px;
    overflow: hidden;
    background: ${TPL.bgDark};
    font-family: "Segoe UI", "Tahoma", system-ui, sans-serif;
  }
  .frame {
    position: relative;
    width: ${TPL.width}px;
    height: ${TPL.height}px;
    overflow: hidden;
  }
  .bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 34% 58%;
    filter: contrast(1.06) saturate(1.14);
    transform: scale(1.22);
  }
  .scrim {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(270deg, rgba(11,14,24,0.92) 0%, rgba(11,14,24,0.72) 44%, rgba(11,14,24,0.16) 76%, rgba(11,14,24,0.34) 100%),
      linear-gradient(0deg, rgba(11,14,24,0.78) 0%, rgba(11,14,24,0) 40%);
  }
  .neon-bar {
    position: absolute;
    bottom: 0;
    inset-inline: 0;
    height: 8px;
    background: linear-gradient(90deg, ${TPL.accentSecondary}, ${TPL.gold}, ${TPL.accentPrimary});
  }
  .content {
    position: relative;
    z-index: 2;
    height: 100%;
    padding: 58px 66px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: flex-start;
    max-width: 720px;
  }
  .badge {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 9px 20px;
    border-radius: 999px;
    background: rgba(72, 229, 255, 0.16);
    border: 1.5px solid rgba(72, 229, 255, 0.55);
    color: #9bf2ff;
    font-size: 22px;
    font-weight: 700;
    margin-bottom: 24px;
  }
  .dot {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background: #47e6a1;
    box-shadow: 0 0 12px #47e6a1;
  }
  .kicker {
    font-size: 26px;
    font-weight: 800;
    letter-spacing: 0.22em;
    color: ${TPL.gold};
    direction: ltr;
    margin-bottom: 10px;
  }
  .title {
    font-size: 112px;
    font-weight: 900;
    line-height: 1.02;
    color: #ffffff;
    text-shadow: 0 12px 34px rgba(0, 0, 0, 0.65);
  }
  .title span {
    color: ${TPL.accentPrimary};
  }
  .tagline {
    margin-top: 22px;
    font-size: 32px;
    font-weight: 600;
    color: rgba(244, 247, 255, 0.92);
    text-shadow: 0 4px 16px rgba(0, 0, 0, 0.65);
  }
  .meta-row {
    margin-top: 34px;
    display: flex;
    align-items: center;
    gap: 18px;
    font-size: 20px;
    font-weight: 600;
    color: rgba(226, 232, 248, 0.85);
  }
  .pill {
    padding: 7px 16px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.2);
  }
  .domain {
    position: absolute;
    left: 44px;
    bottom: 34px;
    z-index: 2;
    direction: ltr;
    font-family: ui-monospace, Consolas, monospace;
    font-size: 20px;
    font-weight: 700;
    color: rgba(255, 255, 255, 0.86);
    padding: 7px 14px;
    border-radius: 10px;
    background: rgba(11, 14, 24, 0.72);
    border: 1px solid rgba(255, 255, 255, 0.2);
  }
</style>
</head>
<body>
  <div class="frame">
    <img class="bg" src="${bgDataUri}" alt="" />
    <div class="scrim"></div>
    <div class="content">
      <div class="badge"><span class="dot"></span>${TPL.badgeFa}</div>
      <div class="kicker">${TPL.titleEn} · v0.5.0</div>
      <h1 class="title">نیکان <span>ران</span></h1>
      <p class="tagline">${TPL.taglineFa}</p>
      <div class="meta-row">
        <span class="pill" dir="ltr">3D · WebGL</span>
        <span class="pill">PWA آفلاین</span>
        <span class="pill">موبایل و دسکتاپ</span>
      </div>
    </div>
    <div class="domain">${TPL.domain}</div>
    <div class="neon-bar"></div>
  </div>
</body>
</html>`;

fs.writeFileSync(TMP_HTML, html, 'utf8');

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 9241;
const fileUrl = `file:///${TMP_HTML.replace(/\\/g, '/')}`;
const proc = spawn(
  edge,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--window-size=${TPL.width},${TPL.height}`,
    `--remote-debugging-port=${port}`,
    fileUrl,
  ],
  { stdio: 'ignore' }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let tabs;
  for (let i = 0; i < 30; i++) {
    try {
      tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      if (tabs.length) break;
    } catch {
      /* wait */
    }
    await sleep(200);
  }
  const target = tabs.find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    }
  };
  const send = (method, params = {}) =>
    new Promise((res) => {
      const cid = ++id;
      pending.set(cid, res);
      ws.send(JSON.stringify({ id: cid, method, params }));
    });
  await send('Emulation.setDeviceMetricsOverride', {
    width: TPL.width,
    height: TPL.height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await sleep(600);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(RAW_PNG, Buffer.from(shot.result.data, 'base64'));
  ws.close();

  // Quantize PNG with Python Pillow (offline, keeps sharp RTL typography & drops size well under 300KB)
  execFileSync('python', [
    '-c',
    `from PIL import Image; im = Image.open(r'${RAW_PNG}').convert('RGB'); q = im.quantize(colors=192, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG); q.save(r'${OUT_PNG}', format='PNG', optimize=True)`,
  ]);
  const kb = (fs.statSync(OUT_PNG).size / 1024).toFixed(1);
  console.log(`[generate-og] Saved ${OUT_PNG} (${kb} KB)`);
} finally {
  proc.kill();
  if (fs.existsSync(RAW_PNG)) fs.unlinkSync(RAW_PNG);
  if (fs.existsSync(TMP_HTML)) fs.unlinkSync(TMP_HTML);
  process.exit(0);
}
