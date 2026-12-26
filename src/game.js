/* =========================================================================
   NIKAN RUN — Entry Point Orchestrator (Modular ES Architecture)
   ========================================================================= */

import { save } from './data/save.js';
import { APP_VERSION } from './config.js';
import { sfx } from './systems/audio.js';
import { setAnimationUIHooks, loadCharacter } from './core/animations.js';
import { loadChaser } from './systems/chaser.js';
import { loadProps } from './systems/obstacles.js';
import { mats, buddyHalo, applyGraphicsQuality } from './world/scene.js';
import { mountOverlays, dom, showToast, syncMenuStats, syncMusicUI } from './ui/overlays.js';
import { bindControlsAndEvents, registerBackGuard, startLoop } from './core/loop.js';

/* ---------- Mount JS-Driven Overlays & Modals ---------- */
mountOverlays();

/* ---------- Wire Buddy Halo Material Swap ---------- */
buddyHalo.userData.neonA = mats.neonA;
buddyHalo.userData.neonB = mats.neonB;

/* ---------- Wire Animation Loader UI Hooks ---------- */
setAnimationUIHooks({
  onRigStatus: (text) => {
    dom.rigStatusEl.textContent = text;
  },
  onLoadingBar: (pct) => {
    dom.loadingBar.style.width = pct;
    const pctEl = document.getElementById('loading-pct');
    if (pctEl) pctEl.textContent = pct;
  },
  onLoadingStatus: (text) => {
    dom.loadingStatus.textContent = text;
  },
  onLoadingDone: () => {
    dom.loadingScreen.classList.add('done');
    if (save.lastSeenVersion !== APP_VERSION && dom.whatsNewOverlay) {
      dom.whatsNewOverlay.classList.remove('hidden');
    }
  },
  onToast: showToast,
});

/* ---------- Initial UI & Events ---------- */
syncMenuStats();
bindControlsAndEvents();
registerBackGuard();

document
  .querySelectorAll('[data-mood]')
  .forEach((el) => el.classList.toggle('active', el.dataset.mood === save.moodMode));
document
  .querySelectorAll('[data-cam]')
  .forEach((el) => el.classList.toggle('active', el.dataset.cam === save.cameraMode));
document
  .querySelectorAll('[data-quality]')
  .forEach((el) => el.classList.toggle('active', el.dataset.quality === (save.graphicsQuality || 'auto')));
const appliedPreset = applyGraphicsQuality(save.graphicsQuality || 'auto');
sfx.setAudioQuality(appliedPreset);
sfx.onUnlock(() => {
  if (dom.audioHintPill) dom.audioHintPill.classList.add('hidden');
});
window.addEventListener(
  'pointerdown',
  () => {
    sfx.unlock();
  },
  { once: true, passive: true }
);
window.addEventListener(
  'keydown',
  () => {
    sfx.unlock();
  },
  { once: true, passive: true }
);
window.__nikanAudioInfo = () => ({
  state: sfx.getContextState(),
  unlocked: sfx.unlocked,
  cachedBuffers: sfx.sfxCache.size,
  layer: sfx.music.layerParams.layer,
  theme: sfx.music.activeTheme.id,
  quality: sfx.quality,
});
syncMusicUI();

/* ---------- Offline-First PWA Service Worker Registration ---------- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        dom.pwaStatusText.textContent = reg.active ? 'آماده اجرا آفلاین ✓' : 'ذخیره فایل‌های آفلاین...';
        dom.pwaBadge.classList.toggle('ready', !!reg.active);
        reg.addEventListener('updatefound', () => {
          const sw = reg.installing;
          if (!sw) return;
          sw.addEventListener('statechange', () => {
            if (sw.state === 'activated') {
              dom.pwaStatusText.textContent = 'آماده اجرا آفلاین ✓';
              dom.pwaBadge.classList.add('ready');
            }
          });
        });
      })
      .catch(() => {
        dom.pwaStatusText.textContent = 'حالت آنلاین';
      });
  });
}

/* ---------- Boot ---------- */
loadCharacter();
loadChaser();
loadProps();
startLoop();

// Handle PWA manifest shortcut deep links (?shortcut=leaderboard)
try {
  const sc = new URLSearchParams(window.location.search).get('shortcut');
  if (sc === 'leaderboard') {
    document.getElementById('btn-open-board')?.click();
  }
} catch {
  /* ignore */
}
