/* =========================================================================
   NIKAN RUN — JS-Driven Overlays, HUD, Modals & Dynamic Renderers
   ========================================================================= */

import {
  APP_VERSION,
  WHATS_NEW_ITEMS,
  LEVELS,
  CHARACTER_ROSTER,
  HOVERBOARDS,
  DANCES,
  UPGRADES,
  MISSIONS,
  WEEKLY_MISSIONS,
  ACHIEVEMENTS,
} from '../config.js';
import {
  save,
  persistSave,
  getActiveChar,
  getActiveBoard,
  getCharSkinId,
  syncWeeklyReset,
  haptic,
} from '../data/save.js';
import { rt } from '../core/state.js';
import { sfx, MUSIC_TRACKS } from '../systems/audio.js';
import { applySelectedDance } from '../core/animations.js';
import { applyEquippedBoardStyle } from '../world/scene.js';

export const dom = {};

const OVERLAY_TEMPLATE = `
  <!-- Top In-Game HUD -->
  <header id="hud" class="hud hidden">
    <div class="hud-left">
      <div class="stat-pill primary">
        <span id="hud-score" class="stat-value mono">00000</span>
      </div>
      <div class="stat-pill coins">
        <span class="stat-icon">🐻</span>
        <span id="hud-coins" class="stat-value mono">0</span>
      </div>
      <div id="hud-combo" class="stat-pill combo hidden">
        <span class="stat-value mono">x<span id="hud-multiplier">1</span></span>
      </div>
    </div>

    <div class="hud-center">
      <div id="stage-progress-wrap" class="stage-progress-wrap">
        <div class="stage-meta">
          <span id="hud-stage-label">مرحله ۱</span>
          <span id="hud-dist-goal" class="mono">0 / 220m</span>
        </div>
        <div class="stage-bar"><div id="hud-stage-fill" class="stage-fill"></div></div>
      </div>
      <div id="zone-badge" class="zone-badge hidden">
        <span class="zone-dot"></span>
        <span id="zone-name">غروب نئون</span>
      </div>
      <div id="powerup-strip" class="powerup-strip"></div>
    </div>

    <div class="hud-right">
      <button id="btn-music" class="icon-btn" title="تغییر / قطع موزیک (M)" aria-label="تغییر موزیک">
        <svg id="music-icon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
      </button>
      <button id="btn-photo" class="icon-btn" title="حالت عکاسی" aria-label="حالت عکاسی">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
      </button>
      <button id="btn-pause" class="icon-btn" title="توقف" aria-label="توقف">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="8" y1="5" x2="8" y2="19"/><line x1="16" y1="5" x2="16" y2="19"/></svg>
      </button>
      <button id="btn-settings" class="icon-btn" title="تنظیمات" aria-label="تنظیمات">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
      </button>
    </div>
  </header>

  <!-- Title / Menu Overlay -->
  <section id="menu-overlay" class="overlay menu-overlay">
    <div class="menu-top">
      <div id="pwa-badge" class="brand-chip">
        <span class="pulse-dot"></span>
        <span id="pwa-status-text">در حال آماده‌سازی آفلاین...</span>
      </div>
      <div class="top-stats">
        <div class="bank-chip">
          <span>🐻</span>
          <strong id="menu-total-coins" class="mono">0</strong>
        </div>
        <div class="bank-chip stars-chip" title="ستاره‌های فصل (از رتبه‌های S / A+ / A)">
          <span>✦</span>
          <strong id="menu-chapter-stars" class="mono">0</strong>
        </div>
        <div class="best-chip">
          <span>🏆</span>
          <strong id="menu-best" class="mono">0</strong>
        </div>
      </div>
    </div>

    <div class="menu-hero">
      <h1 class="hero-title">نیکان <span>ران</span></h1>
      <p id="menu-active-stage" class="hero-sub">مرحله ۱ · شروع در غروب</p>
      <div id="menu-char-perk" class="char-perk-pill">نیکان · 🧲 آهنربای قوی‌تر برای خرس‌ها</div>
      <div id="audio-hint-pill" class="audio-hint-pill">🔊 صدا با اولین لمس فعال می‌شود</div>
    </div>

    <button id="btn-char-prev" class="carousel-btn left" aria-label="کاراکتر قبلی">◀</button>
    <button id="btn-char-next" class="carousel-btn right" aria-label="کاراکتر بعدی">▶</button>

    <div class="menu-bottom">
      <div class="menu-quick-tabs">
        <button id="btn-open-levels" class="tab-chip">🗺️ مراحل</button>
        <button id="btn-daily" class="tab-chip">📅 چالش روز</button>
        <button id="btn-open-wheel" class="tab-chip">🎡 چرخ شانس</button>
        <button id="btn-open-shop" class="tab-chip">🛒 فروشگاه</button>
        <button id="btn-open-missions" class="tab-chip">🎯 ماموریت</button>
        <button id="btn-open-board" class="tab-chip">🏆 رکوردها</button>
        <button id="btn-open-chars" class="tab-chip">👦 کاراکتر</button>
        <button id="btn-endless" class="tab-chip">∞ بی‌پایان</button>
        <button id="btn-menu-photo" class="tab-chip">📷</button>
      </div>
      <div class="menu-actions">
        <button id="btn-play" class="btn-primary big">
          <span id="btn-play-label">شروع مرحله ۱</span>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>
        </button>
      </div>
      <div class="menu-footer desk-only">
        <span class="kbd-hint"><kbd>A</kbd><kbd>D</kbd> تغییر لاین</span>
        <span class="kbd-hint"><kbd>W</kbd>/<kbd>Space</kbd> پرش</span>
        <span class="kbd-hint"><kbd>S</kbd>/<kbd>↓</kbd> سر خوردن</span>
        <span class="kbd-hint"><kbd>H</kbd> هاوربورد</span>
        <span class="kbd-hint"><kbd>M</kbd> موزیک</span>
        <span class="kbd-hint"><kbd>P</kbd> عکاسی</span>
      </div>
    </div>
  </section>

  <!-- Levels Modal -->
  <section id="levels-overlay" class="overlay center-overlay hidden">
    <div class="modal-card wide">
      <div class="drawer-head">
        <div>
          <div class="modal-kicker">CAMPAIGN</div>
          <h2>مراحل بازی</h2>
        </div>
        <button id="btn-close-levels" class="icon-btn small" aria-label="بستن">✕</button>
      </div>
      <div id="levels-grid" class="levels-grid"></div>
    </div>
  </section>

  <!-- Shop & Hoverboards Modal -->
  <section id="shop-overlay" class="overlay center-overlay hidden">
    <div class="modal-card wide">
      <div class="drawer-head">
        <div>
          <div class="modal-kicker">SHOP & BOARDS</div>
          <h2>فروشگاه و هاوربوردها</h2>
        </div>
        <button id="btn-close-shop" class="icon-btn small" aria-label="بستن">✕</button>
      </div>
      <div class="shop-bank">موجودی: <strong>🐻 <span id="shop-coins" class="mono">0</span></strong></div>
      <h3 class="shop-sec">هاوربوردها (پرش آلی + اسلاید خوابیده روی بورد!)</h3>
      <div id="boards-grid" class="shop-grid"></div>
      <h3 class="shop-sec">ارتقای قدرت‌ها</h3>
      <div id="upgrades-grid" class="shop-list"></div>
      <h3 class="shop-sec">💃 رقص‌های پیروزی (برای همه کاراکترها به جز Legend)</h3>
      <div id="dances-grid" class="shop-list"></div>
      <button id="btn-buy-board-charge" class="btn-primary full" style="margin-top:12px">خرید ۱ شارژ هاوربورد (🐻 60)</button>
    </div>
  </section>

  <!-- Missions & Achievements Modal -->
  <section id="missions-overlay" class="overlay center-overlay hidden">
    <div class="modal-card wide">
      <div class="drawer-head">
        <div>
          <div class="modal-kicker">MISSIONS & ACHIEVEMENTS</div>
          <h2>ماموریت‌ها و دستاوردها</h2>
        </div>
        <button id="btn-close-missions" class="icon-btn small" aria-label="بستن">✕</button>
      </div>
      <h3 class="shop-sec">ماموریت‌های اصلی / روزانه</h3>
      <div id="missions-list" class="shop-list"></div>
      <h3 class="shop-sec" style="margin-top:16px">ماموریت‌های هفتگی (ریست هر شنبه 📅)</h3>
      <div id="weekly-missions-list" class="shop-list"></div>
      <h3 class="shop-sec" style="margin-top:16px">نشان‌ها و دستاوردهای دائمی</h3>
      <div id="achievements-list" class="shop-list"></div>
    </div>
  </section>

  <!-- Daily Lucky Wheel Modal -->
  <section id="wheel-overlay" class="overlay center-overlay hidden">
    <div class="modal-card">
      <div class="drawer-head">
        <div>
          <div class="modal-kicker">LUCKY WHEEL</div>
          <h2>چرخ شانس روزانه</h2>
        </div>
        <button id="btn-close-wheel" class="icon-btn small" aria-label="بستن">✕</button>
      </div>
      <div class="wheel-wrap">
        <div class="wheel-pointer">▼</div>
        <div id="lucky-wheel" class="lucky-wheel"></div>
      </div>
      <p id="wheel-result" class="modal-desc" style="min-height:22px">روزی یک‌بار بچرخان و جایزه بگیر!</p>
      <button id="btn-spin-wheel" class="btn-primary full" style="margin-top:12px">چرخاندن چرخ 🎡</button>
    </div>
  </section>

  <!-- Family Leaderboard Modal -->
  <section id="leaderboard-overlay" class="overlay center-overlay hidden">
    <div class="modal-card wide">
      <div class="drawer-head">
        <div>
          <div class="modal-kicker">FAMILY LEADERBOARD</div>
          <h2>رده‌بندی خانوادگی</h2>
        </div>
        <button id="btn-close-board" class="icon-btn small" aria-label="بستن">✕</button>
      </div>
      <p class="modal-desc">بهترین امتیاز، برد و رتبه‌ی هر کاراکتر و مرحله به‌صورت محلی روی گوشی ثبت می‌شود.</p>
      <div class="segmented" style="margin-top:10px" id="lb-tabs">
        <button class="seg-btn active" data-lb-tab="chars">بر اساس کاراکتر</button>
        <button class="seg-btn" data-lb-tab="levels">بر اساس مرحله</button>
      </div>
      <div id="leaderboard-list" class="shop-list" style="margin-top:12px"></div>
      <button id="lb-share-cta" class="btn-primary full hidden" style="margin-top:12px">اشتراک‌گذاری رکورد جدید 📤</button>
    </div>
  </section>

  <!-- Characters Modal -->
  <section id="chars-overlay" class="overlay center-overlay hidden">
    <div class="modal-card wide">
      <div class="drawer-head">
        <div>
          <div class="modal-kicker">GENERATIONS</div>
          <h2>کاراکترهای بازی</h2>
        </div>
        <button id="btn-close-chars" class="icon-btn small" aria-label="بستن">✕</button>
      </div>
      <p class="modal-desc">کاراکتر دلخواهت را انتخاب کن؛ اگر چند طرح دارد، از همان سطر طرح را عوض کن.</p>
      <div id="chars-grid" class="chars-grid"></div>
    </div>
  </section>

  <!-- Exit Confirmation Modal -->
  <section id="exit-overlay" class="overlay center-overlay hidden">
    <div class="modal-card">
      <div class="modal-kicker">EXIT GAME</div>
      <h2>از بازی خارج می‌شی؟</h2>
      <p class="modal-desc">تمام مراحل و امتیازاتت روی گوشی ذخیره شده‌اند.</p>
      <div class="modal-actions">
        <button id="btn-exit-stay" class="btn-primary full">نه، توی بازی می‌مونم</button>
        <button id="btn-exit-confirm" class="btn-ghost full">بله، خروج</button>
      </div>
    </div>
  </section>

  <!-- Pause Modal -->
  <section id="pause-overlay" class="overlay center-overlay hidden">
    <div class="modal-card">
      <div class="modal-kicker">PAUSED</div>
      <h2>توقف موقت</h2>
      <div class="modal-actions">
        <button id="btn-resume" class="btn-primary full">ادامه بازی</button>
        <button id="btn-pause-music" class="btn-ghost full">🎵 موزیک: شوتو نایت</button>
        <button id="btn-pause-restart" class="btn-ghost full">شروع دوباره</button>
        <button id="btn-pause-menu" class="btn-ghost full">بازگشت به منو</button>
      </div>
    </div>
  </section>

  <!-- Stage Complete / Game Over Modal -->
  <section id="gameover-overlay" class="overlay center-overlay hidden">
    <div class="modal-card gameover-card">
      <div class="modal-kicker" id="go-kicker">RUN COMPLETE</div>
      <h2 id="go-title">آفرین نیکان!</h2>
      <div id="go-stars" class="go-stars hidden"></div>
      <div id="go-rank" class="go-rank hidden"></div>
      <div class="go-stats">
        <div class="go-stat"><span>امتیاز</span><strong id="go-score" class="mono">0</strong></div>
        <div class="go-stat"><span>بهترین</span><strong id="go-best" class="mono accent">0</strong></div>
        <div class="go-stat"><span>مسافت</span><strong id="go-dist" class="mono">0m</strong></div>
        <div class="go-stat"><span>خرس طلایی</span><strong id="go-coins" class="mono gold">0</strong></div>
      </div>
      <div class="modal-actions">
        <button id="btn-revive" class="btn-primary full hidden">❤️ ادامه بازی (🐻 150)</button>
        <button id="btn-next-level" class="btn-primary full hidden">مرحله بعدی ←</button>
        <button id="btn-share-result" class="btn-ghost full">اشتراک‌گذاری نتیجه 📤</button>
        <button id="btn-retry" class="btn-primary full">بازی دوباره</button>
        <button id="btn-go-menu" class="btn-ghost full">منوی اصلی</button>
      </div>
    </div>
  </section>

  <!-- Settings Drawer -->
  <aside id="settings-drawer" class="settings-drawer hidden" aria-label="تنظیمات">
    <div class="drawer-head">
      <h3>تنظیمات</h3>
      <button id="btn-close-settings" class="icon-btn small" aria-label="بستن">✕</button>
    </div>

    <div class="drawer-group">
      <label class="group-label">حال‌وهوای محیط</label>
      <div class="segmented" data-setting="mood">
        <button class="seg-btn active" data-mood="auto">پویا</button>
        <button class="seg-btn" data-mood="dusk">غروب</button>
        <button class="seg-btn" data-mood="night">شب</button>
        <button class="seg-btn" data-mood="mist">مه</button>
      </div>
    </div>

    <div class="drawer-group">
      <label class="group-label">زاویه دوربین</label>
      <div class="segmented" data-setting="camera">
        <button class="seg-btn active" data-cam="cinematic">سینمایی</button>
        <button class="seg-btn" data-cam="close">نزدیک</button>
        <button class="seg-btn" data-cam="high">بلند</button>
      </div>
    </div>

    <div class="drawer-group">
      <label class="group-label">کیفیت گرافیک</label>
      <div class="segmented" data-setting="quality">
        <button class="seg-btn active" data-quality="auto">پویا</button>
        <button class="seg-btn" data-quality="high">بالا</button>
        <button class="seg-btn" data-quality="medium">متوسط</button>
        <button class="seg-btn" data-quality="low">کم</button>
      </div>
    </div>

    <div class="drawer-group">
      <label class="group-label">آهنگ پس‌زمینه</label>
      <div class="segmented" data-setting="music">
        <button class="seg-btn active" data-music="shuto">شوتو</button>
        <button class="seg-btn" data-music="sunset">غروب</button>
        <button class="seg-btn" data-music="arcade">آرکید</button>
        <button class="seg-btn" data-music="off">خاموش</button>
      </div>
    </div>

    <div class="drawer-group row">
      <label class="group-label" for="toggle-audio">افکت صوتی</label>
      <button id="toggle-audio" class="switch on" role="switch" aria-checked="true"><span></span></button>
    </div>

    <div class="drawer-group">
      <label class="group-label slider-head" for="vol-master">کل صدا <span id="vol-master-val" class="mono">85%</span></label>
      <input id="vol-master" class="audio-slider" type="range" min="0" max="100" value="85" />
    </div>

    <div class="drawer-group">
      <label class="group-label slider-head" for="vol-music">موسیقی <span id="vol-music-val" class="mono">70%</span></label>
      <input id="vol-music" class="audio-slider" type="range" min="0" max="100" value="70" />
    </div>

    <div class="drawer-group">
      <label class="group-label slider-head" for="vol-sfx">افکت‌ها <span id="vol-sfx-val" class="mono">85%</span></label>
      <input id="vol-sfx" class="audio-slider" type="range" min="0" max="100" value="85" />
    </div>

    <div class="drawer-group">
      <label class="group-label slider-head" for="swipe-threshold">حساسیت سوایپ <span id="swipe-threshold-val" class="mono">22px</span></label>
      <input id="swipe-threshold" class="audio-slider" type="range" min="14" max="44" value="22" />
    </div>

    <div class="drawer-group row">
      <label class="group-label" for="toggle-game-only-audio">صدا فقط حین بازی</label>
      <button id="toggle-game-only-audio" class="switch" role="switch" aria-checked="false"><span></span></button>
    </div>

    <div class="drawer-group row">
      <label class="group-label" for="toggle-facing">چرخش ۱۸۰° مدل</label>
      <button id="toggle-facing" class="switch" role="switch" aria-checked="false"><span></span></button>
    </div>

    <div class="drawer-group row">
      <label class="group-label" for="toggle-pad">دکمه‌های لمسی</label>
      <button id="toggle-pad" class="switch on" role="switch" aria-checked="true"><span></span></button>
    </div>

    <div class="drawer-group row">
      <label class="group-label" for="toggle-share-cta">دکمه‌ی اشتراک رکورد جدید</label>
      <button id="toggle-share-cta" class="switch on" role="switch" aria-checked="true"><span></span></button>
    </div>

    <div id="rig-status" class="rig-status">مدل ریگ‌شده: در حال اتصال...</div>
    <div id="save-info" class="save-info">ذخیره‌سازی محلی در گوشی فعال است ✓</div>
  </aside>

  <!-- Photo Mode Bar -->
  <div id="photo-bar" class="photo-bar hidden">
    <span class="photo-tag">📷 چرخش آزاد</span>
    <div class="photo-moods" id="photo-poses">
      <button class="mood-pill" data-pose="walk">راه رفتن</button>
      <button class="mood-pill" data-pose="run">دویدن</button>
      <button class="mood-pill" data-pose="hurdle">پرش مانع</button>
      <button class="mood-pill" data-pose="dive">شیرجه</button>
      <button class="mood-pill" data-pose="slide_roll">رول اسلاید</button>
      <button class="mood-pill" data-pose="hit">ضربه</button>
      <button class="mood-pill" data-pose="knockdown">افتادن</button>
      <button class="mood-pill" data-pose="idle">استراحت</button>
      <button class="mood-pill" data-pose="dance">دنس 💃</button>
    </div>
    <div class="photo-moods">
      <button class="mood-pill" data-mood="dusk">غروب</button>
      <button class="mood-pill" data-mood="night">شب</button>
      <button class="mood-pill" data-mood="mist">مه</button>
    </div>
    <div class="photo-actions">
      <button id="btn-snap" class="btn-primary small">ذخیره عکس</button>
      <button id="btn-exit-photo" class="btn-ghost small">خروج</button>
    </div>
  </div>

  <!-- Mobile / iPhone Touch Controls -->
  <div id="touch-controls" class="touch-controls hidden">
    <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start">
      <button id="btn-headstart" class="board-pill hidden" style="border-color:#ffb347;color:#ffd08a" aria-label="شروع سریع">
        <span>🚀 شروع سریع</span>
        <span class="mono" style="font-size:0.78rem">100</span>
      </button>
      <button id="btn-board" class="board-pill" aria-label="هاوربورد">
        <span class="board-icon">🛹</span>
        <span id="board-count" class="mono">2</span>
      </button>
    </div>
    <div class="dpad">
      <button class="pad-btn" data-act="up" aria-label="پرش">▲</button>
      <div class="pad-mid">
        <button class="pad-btn" data-act="left" aria-label="چپ">◀</button>
        <button class="pad-btn" data-act="right" aria-label="راست">▶</button>
      </div>
      <button class="pad-btn" data-act="down" aria-label="سر خوردن">▼</button>
    </div>
  </div>

  <!-- What's New Modal (shown once per version update) -->
  <section id="whatsnew-overlay" class="overlay center-overlay hidden">
    <div class="modal-card wide">
      <div class="drawer-head">
        <div>
          <div class="modal-kicker">WHAT'S NEW · v${APP_VERSION}</div>
          <h2>جدید در نسخه v${APP_VERSION} ✨</h2>
        </div>
        <button id="btn-close-whatsnew" class="icon-btn small" aria-label="بستن">✕</button>
      </div>
      <ul class="whatsnew-list">
        ${WHATS_NEW_ITEMS.map((item) => `<li>${item}</li>`).join('')}
      </ul>
      <div class="modal-actions">
        <button id="btn-dismiss-whatsnew" class="btn-primary full">عالیه، بزن بریم! 🚀</button>
      </div>
    </div>
  </section>

  <!-- First-Run Swipe / Touch Onboarding Tip -->
  <div id="first-run-tip" class="first-run-tip hidden">
    <span>👆 چپ/راست: تغییر لاین</span>
    <span>↑ پرش</span>
    <span>↓ اسلاید</span>
    <span>دابل‌تپ: هاوربورد</span>
  </div>

  <!-- Jetpack Vertical Capsule Fuel Gauge -->
  <div id="jetpack-gauge" class="jetpack-gauge hidden" aria-label="سوخت جت‌پک">
    <span class="jg-icon">🚀</span>
    <div class="jg-tube"><div id="jetpack-gauge-fill" class="jg-fill"></div></div>
    <span id="jetpack-gauge-sec" class="jg-sec mono">6.0s</span>
  </div>

  <!-- 3-2-1 Start Countdown Overlay -->
  <div id="countdown-overlay" class="countdown-overlay hidden" aria-live="polite">
    <span id="countdown-num" class="countdown-num">3</span>
  </div>

  <div id="toast" class="toast hidden"></div>
`;

export function mountOverlays() {
  const root = document.getElementById('ui-root');
  if (root) {
    root.innerHTML = OVERLAY_TEMPLATE;
  }
  const byId = (id) => document.getElementById(id);
  Object.assign(dom, {
    loadingScreen: byId('loading-screen'),
    loadingBar: byId('loading-bar'),
    loadingStatus: byId('loading-status'),
    hitFlash: byId('hit-flash'),
    speedLines: byId('speed-lines'),
    hud: byId('hud'),
    menuOverlay: byId('menu-overlay'),
    levelsOverlay: byId('levels-overlay'),
    shopOverlay: byId('shop-overlay'),
    missionsOverlay: byId('missions-overlay'),
    wheelOverlay: byId('wheel-overlay'),
    leaderboardOverlay: byId('leaderboard-overlay'),
    charsOverlay: byId('chars-overlay'),
    pauseOverlay: byId('pause-overlay'),
    exitOverlay: byId('exit-overlay'),
    whatsNewOverlay: byId('whatsnew-overlay'),
    firstRunTip: byId('first-run-tip'),
    jetpackGauge: byId('jetpack-gauge'),
    jetpackGaugeFill: byId('jetpack-gauge-fill'),
    jetpackGaugeSec: byId('jetpack-gauge-sec'),
    countdownOverlay: byId('countdown-overlay'),
    countdownNum: byId('countdown-num'),
    gameoverOverlay: byId('gameover-overlay'),
    settingsDrawer: byId('settings-drawer'),
    photoBar: byId('photo-bar'),
    touchControls: byId('touch-controls'),
    toastEl: byId('toast'),
    hudScore: byId('hud-score'),
    hudCoins: byId('hud-coins'),
    hudCombo: byId('hud-combo'),
    hudMultiplier: byId('hud-multiplier'),
    stageProgressWrap: byId('stage-progress-wrap'),
    hudStageLabel: byId('hud-stage-label'),
    hudDistGoal: byId('hud-dist-goal'),
    hudStageFill: byId('hud-stage-fill'),
    zoneBadge: byId('zone-badge'),
    zoneName: byId('zone-name'),
    zoneDot: document.querySelector('.zone-dot'),
    powerupStrip: byId('powerup-strip'),
    boardCountEl: byId('board-count'),
    menuBestEl: byId('menu-best'),
    menuTotalCoinsEl: byId('menu-total-coins'),
    menuChapterStarsEl: byId('menu-chapter-stars'),
    menuActiveStageEl: byId('menu-active-stage'),
    menuCharPerkEl: byId('menu-char-perk'),
    btnPlayLabel: byId('btn-play-label'),
    rigStatusEl: byId('rig-status'),
    pwaBadge: byId('pwa-badge'),
    pwaStatusText: byId('pwa-status-text'),
    audioHintPill: byId('audio-hint-pill'),
  });
}

let toastTimer = null;
export function showToast(msg) {
  dom.toastEl.textContent = msg;
  dom.toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => dom.toastEl.classList.add('hidden'), 1800);
}

export function syncMenuStats() {
  dom.menuBestEl.textContent = save.bestScore.toLocaleString('en-US');
  dom.menuTotalCoinsEl.textContent = save.totalCoins.toLocaleString('en-US');
  if (dom.menuChapterStarsEl) dom.menuChapterStarsEl.textContent = (save.chapterStars || 0).toLocaleString('en-US');
  dom.menuActiveStageEl.textContent = `مرحله ${rt.currentLevel.id} · ${rt.currentLevel.name}`;
  dom.btnPlayLabel.textContent = `شروع مرحله ${rt.currentLevel.id}`;
  const ch = getActiveChar();
  const displayName = ch.skinLabel ? `${ch.name} (${ch.skinLabel})` : ch.name;
  if (dom.menuCharPerkEl) dom.menuCharPerkEl.textContent = `${displayName} · ${ch.perkLabel || ''}`;
}

export function syncMusicUI() {
  const id = save.musicTrack || 'shuto';
  const tr = MUSIC_TRACKS[id] || MUSIC_TRACKS.shuto;
  document.querySelectorAll('[data-music]').forEach((el) => el.classList.toggle('active', el.dataset.music === id));
  const btnHud = document.getElementById('btn-music');
  if (btnHud) btnHud.classList.toggle('muted', id === 'off');
  const btnPause = document.getElementById('btn-pause-music');
  if (btnPause) btnPause.textContent = id === 'off' ? '🔇 موزیک: خاموش' : `🎵 موزیک: ${tr.name}`;
}

export function bindSwitch(id, initial, onChange) {
  const el = document.getElementById(id);
  let val = initial;
  el.classList.toggle('on', val);
  el.setAttribute('aria-checked', String(val));
  el.addEventListener('click', () => {
    val = !val;
    el.classList.toggle('on', val);
    el.setAttribute('aria-checked', String(val));
    onChange(val);
    persistSave();
  });
}

let activeLeaderboardTab = 'chars';

export function renderLeaderboard(tab = activeLeaderboardTab) {
  activeLeaderboardTab = tab;
  const lbShare = document.getElementById('lb-share-cta');
  if (lbShare) {
    lbShare.classList.toggle('hidden', !(rt.showLbShareCta && save.shareCtaEnabled !== false));
  }
  document.querySelectorAll('[data-lb-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lbTab === tab);
    btn.onclick = () => renderLeaderboard(btn.dataset.lbTab);
  });
  const list = document.getElementById('leaderboard-list');
  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  if (tab === 'levels') {
    list.innerHTML = LEVELS.map((lv) => {
      const rec = save.levelBestScores?.[lv.id];
      const badge = rec ? `رتبه ${rec.rank}${rec.noHit ? ' · بی‌برخورد' : ''}` : 'هنوز ثبت نشده';
      return `
      <div class="shop-row">
        <div>
          <h4>مرحله ${lv.id} · ${lv.name}</h4>
          <p>${badge}</p>
        </div>
        <strong class="mono" style="color:var(--gold);font-size:1rem">${rec ? rec.score.toLocaleString('en-US') : '—'}</strong>
      </div>`;
    }).join('');
    return;
  }
  const rows = CHARACTER_ROSTER.filter((c) => c.unlockedByDefault)
    .map((ch) => {
      const st = save.charStats[ch.id] || { bestScore: 0, runs: 0, wins: 0 };
      return { name: ch.name, perk: ch.perkLabel || '', ...st };
    })
    .sort((a, b) => b.bestScore - a.bestScore);
  list.innerHTML = rows
    .map(
      (r, i) => `
    <div class="shop-row">
      <div>
        <h4>${medals[i] || ''} ${r.name}</h4>
        <p>${r.runs} بازی · ${r.wins} برد</p>
      </div>
      <strong class="mono" style="color:var(--gold);font-size:1.05rem">${r.bestScore.toLocaleString('en-US')}</strong>
    </div>
  `
    )
    .join('');
}

export function renderLevelsGrid(onStartStage) {
  const grid = document.getElementById('levels-grid');
  grid.innerHTML = LEVELS.map((lv) => {
    const locked = lv.id > save.unlockedLevel;
    const stars = save.starsByLevel[lv.id] || 0;
    const starStr = [0, 1, 2].map((i) => (i < stars ? '⭐' : '☆')).join('');
    return `
      <button class="level-card ${locked ? 'locked' : ''} ${lv.id === rt.currentLevel.id ? 'active' : ''}" data-lv="${lv.id}" ${locked ? 'disabled' : ''}>
        <span class="level-num">${locked ? '🔒 قفل' : `مرحله ${lv.id}`}</span>
        <span class="level-name">${lv.name}</span>
        <span class="level-goal">${lv.targetDistance}m · 🐻 ${lv.targetCoins}</span>
        <span class="level-stars">${starStr}</span>
      </button>
    `;
  }).join('');

  grid.querySelectorAll('[data-lv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.lv);
      const found = LEVELS.find((x) => x.id === id);
      if (!found || id > save.unlockedLevel) return;
      rt.currentLevel = found;
      dom.levelsOverlay.classList.add('hidden');
      syncMenuStats();
      onStartStage();
    });
  });
}

export function renderShop() {
  document.getElementById('shop-coins').textContent = save.totalCoins.toLocaleString('en-US');
  const bGrid = document.getElementById('boards-grid');
  bGrid.innerHTML = HOVERBOARDS.map((b) => {
    const owned = save.ownedBoards.includes(b.id);
    const equipped = save.equippedBoard === b.id;
    const btnHtml = equipped
      ? `<button class="shop-btn done" disabled>انتخاب شده ✓</button>`
      : owned
        ? `<button class="shop-btn ghost" data-equip-board="${b.id}">استفاده</button>`
        : `<button class="shop-btn" data-buy-board="${b.id}">خرید (🐻 ${b.price})</button>`;
    return `
      <div class="board-card ${equipped ? 'equipped' : ''}">
        <div class="board-swatch" style="background:${b.hex};box-shadow:0 0 12px ${b.hex}"></div>
        <h4>${b.name}</h4>
        <p>${b.ability}</p>
        ${btnHtml}
      </div>
    `;
  }).join('');

  bGrid.querySelectorAll('[data-equip-board]').forEach((btn) => {
    btn.addEventListener('click', () => {
      save.equippedBoard = btn.dataset.equipBoard;
      applyEquippedBoardStyle();
      persistSave();
      renderShop();
      showToast(`بورد «${getActiveBoard().name}» انتخاب شد`);
    });
  });
  bGrid.querySelectorAll('[data-buy-board]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = HOVERBOARDS.find((x) => x.id === btn.dataset.buyBoard);
      if (!b || save.totalCoins < b.price) return showToast('سکه کافی نداری!');
      save.totalCoins -= b.price;
      save.ownedBoards.push(b.id);
      save.equippedBoard = b.id;
      applyEquippedBoardStyle();
      persistSave();
      syncMenuStats();
      renderShop();
      sfx.powerup();
      haptic([20, 40, 20]);
      showToast(`${b.name} خریداری و فعال شد!`);
    });
  });

  const uGrid = document.getElementById('upgrades-grid');
  uGrid.innerHTML = UPGRADES.map((u) => {
    const lv = save.upgrades[u.id] || 1;
    const isMax = lv >= u.maxLevel;
    const price = u.basePrice + (lv - 1) * u.stepPrice;
    return `
      <div class="shop-row">
        <div>
          <h4>${u.name} <span class="mono" style="color:var(--accent-2);font-size:0.75rem">Lv ${lv}/${u.maxLevel}</span></h4>
          <p>${u.desc}</p>
        </div>
        ${
          isMax
            ? `<button class="shop-btn done" disabled>حداکثر ✓</button>`
            : `<button class="shop-btn" data-up="${u.id}">ارتقا (${price})</button>`
        }
      </div>
    `;
  }).join('');

  uGrid.querySelectorAll('[data-up]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const u = UPGRADES.find((x) => x.id === btn.dataset.up);
      const lv = save.upgrades[u.id] || 1;
      const price = u.basePrice + (lv - 1) * u.stepPrice;
      if (!u || lv >= u.maxLevel || save.totalCoins < price) return showToast('سکه کافی نداری!');
      save.totalCoins -= price;
      save.upgrades[u.id] = lv + 1;
      persistSave();
      syncMenuStats();
      renderShop();
      sfx.powerup();
      haptic(20);
      showToast(`${u.name} ارتقا یافت!`);
    });
  });

  const dGrid = document.getElementById('dances-grid');
  if (dGrid) {
    dGrid.innerHTML = DANCES.map((d) => {
      const owned = save.ownedDances.includes(d.id);
      const eq = save.equippedDance === d.id;
      const btn = eq
        ? `<button class="shop-btn done" disabled>انتخاب شده ✓</button>`
        : owned
          ? `<button class="shop-btn ghost" data-eq-dance="${d.id}">استفاده</button>`
          : `<button class="shop-btn" data-buy-dance="${d.id}">خرید (🐻 ${d.price})</button>`;
      return `<div class="shop-row"><div><h4>${d.name}</h4><p>${d.desc}</p></div>${btn}</div>`;
    }).join('');

    dGrid.querySelectorAll('[data-eq-dance]').forEach((btn) => {
      btn.addEventListener('click', () => {
        save.equippedDance = btn.dataset.eqDance;
        persistSave();
        applySelectedDance();
        renderShop();
        showToast('رقص پیروزی تغییر کرد! 💃');
      });
    });
    dGrid.querySelectorAll('[data-buy-dance]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = DANCES.find((x) => x.id === btn.dataset.buyDance);
        if (!d || save.totalCoins < d.price) return showToast('سکه کافی نداری!');
        save.totalCoins -= d.price;
        save.ownedDances.push(d.id);
        save.equippedDance = d.id;
        persistSave();
        applySelectedDance();
        syncMenuStats();
        renderShop();
        sfx.win();
        haptic([20, 30, 20]);
        showToast(`رقص «${d.name}» برای همه کاراکترها باز شد! 💃`);
      });
    });
  }
}

export function renderMissions() {
  const list = document.getElementById('missions-list');
  list.innerHTML = MISSIONS.map((m) => {
    const cur = Math.min(m.target, Math.floor(save.stats[m.statKey] || 0));
    const claimed = save.claimedMissions.includes(m.id);
    const done = cur >= m.target;
    const pct = Math.min(100, (cur / m.target) * 100);
    return `
      <div class="shop-row">
        <div>
          <h4>${m.title}</h4>
          <p><span class="mono">${cur}/${m.target}</span> · جایزه: 🐻 ${m.reward}</p>
          <div class="mission-bar"><div class="mission-fill" style="width:${pct}%"></div></div>
        </div>
        ${
          claimed
            ? `<button class="shop-btn done" disabled>دریافت شد ✓</button>`
            : done
              ? `<button class="shop-btn" data-claim="${m.id}">دریافت جایزه</button>`
              : `<button class="shop-btn ghost" disabled>در حال انجام</button>`
        }
      </div>
    `;
  }).join('');

  list.querySelectorAll('[data-claim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = MISSIONS.find((x) => x.id === btn.dataset.claim);
      if (!m || save.claimedMissions.includes(m.id)) return;
      save.claimedMissions.push(m.id);
      save.totalCoins += m.reward;
      persistSave();
      syncMenuStats();
      renderMissions();
      sfx.win();
      haptic([20, 30, 30]);
      showToast(`+${m.reward} خرس طلایی دریافت شد!`);
    });
  });

  const weeklyEl = document.getElementById('weekly-missions-list');
  if (weeklyEl) {
    syncWeeklyReset();
    weeklyEl.innerHTML = WEEKLY_MISSIONS.map((m) => {
      const cur = Math.min(m.target, Math.floor(save.weeklyStats?.[m.statKey] || 0));
      const claimed = (save.claimedWeekly || []).includes(m.id);
      const done = cur >= m.target;
      const pct = Math.min(100, (cur / m.target) * 100);
      return `
        <div class="shop-row">
          <div>
            <h4>${m.title}</h4>
            <p><span class="mono">${cur}/${m.target}</span> · جایزه: 🐻 ${m.reward} + ${m.stars} ✦</p>
            <div class="mission-bar"><div class="mission-fill" style="width:${pct}%"></div></div>
          </div>
          ${
            claimed
              ? `<button class="shop-btn done" disabled>دریافت شد ✓</button>`
              : done
                ? `<button class="shop-btn" data-claim-weekly="${m.id}">دریافت جایزه</button>`
                : `<button class="shop-btn ghost" disabled>در حال انجام</button>`
          }
        </div>
      `;
    }).join('');
    weeklyEl.querySelectorAll('[data-claim-weekly]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = WEEKLY_MISSIONS.find((x) => x.id === btn.dataset.claimWeekly);
        if (!m || save.claimedWeekly.includes(m.id)) return;
        save.claimedWeekly.push(m.id);
        save.totalCoins += m.reward;
        save.chapterStars = (save.chapterStars || 0) + (m.stars || 0);
        persistSave();
        syncMenuStats();
        renderMissions();
        sfx.win();
        haptic([20, 30, 30]);
        showToast(`+${m.reward} سکه و +${m.stars} ✦ دریافت شد!`);
      });
    });
  }

  const achEl = document.getElementById('achievements-list');
  if (achEl) {
    const earnedSet = new Set(save.earnedBadges || []);
    achEl.innerHTML = ACHIEVEMENTS.map((a) => {
      let done = earnedSet.has(a.id);
      if (!done) {
        if (a.type === 'first_win') done = save.unlockedLevel > 1 || Object.keys(save.starsByLevel).length > 0;
        else if (a.type === 'bestScore') done = save.bestScore >= a.target;
        else if (a.type === 'unlockedLevel') done = save.unlockedLevel >= a.target;
        else if (a.type === 'stat') done = (save.stats[a.statKey] || 0) >= a.target;
      }
      return `
      <div class="shop-row">
        <div>
          <h4>${done ? a.icon : '🔒'} ${a.title}</h4>
          <p>${a.desc}</p>
        </div>
        <span class="shop-btn ${done ? 'done' : 'ghost'}">${done ? 'باز شد ✓' : 'قفل'}</span>
      </div>
    `;
    }).join('');
  }
}

let _portraitsPreloaded = false;
function preloadCharacterPortraits() {
  if (_portraitsPreloaded) return;
  _portraitsPreloaded = true;
  for (const ch of CHARACTER_ROSTER) {
    if (!ch.unlockedByDefault) continue;
    const urls = [ch.previewImg, ...(Array.isArray(ch.skins) ? ch.skins.map((s) => s.previewImg) : [])].filter(Boolean);
    for (const url of new Set(urls)) {
      const img = new Image();
      img.src = url;
    }
  }
}

export function renderCharsGrid(onSelectChar) {
  preloadCharacterPortraits();
  const grid = document.getElementById('chars-grid');
  grid.innerHTML = CHARACTER_ROSTER.map((ch) => {
    const isActive = ch.id === save.selectedChar;
    const locked = !ch.unlockedByDefault;
    const hasSkins = Array.isArray(ch.skins) && ch.skins.length > 1;
    const activeSkinId = hasSkins ? getCharSkinId(ch.id) : null;
    const activeSkin = hasSkins ? ch.skins.find((s) => s.id === activeSkinId) || ch.skins[0] : ch;
    const thumbSrc = activeSkin.previewImg || ch.previewImg || '';
    const skinPills = hasSkins
      ? `<div class="skin-pills">${ch.skins
          .map(
            (sk) =>
              `<button class="skin-pill ${sk.id === activeSkinId ? 'active' : ''}" data-skin-char="${ch.id}" data-skin-id="${sk.id}">${sk.label}</button>`
          )
          .join('')}</div>`
      : '';
    const thumbHtml =
      !locked && thumbSrc
        ? `<div class="char-thumb" data-thumb-char="${ch.id}"><img src="${thumbSrc}" alt="${ch.name}" width="68" height="68" /></div>`
        : `<div class="char-thumb locked" aria-hidden="true"><span>🔒</span></div>`;
    return `
      <div class="char-card ${isActive ? 'active' : ''} ${locked ? 'locked' : ''}" data-char-id="${ch.id}">
        ${thumbHtml}
        <div class="char-info">
          <div class="char-head-row">
            <h4>${ch.name}</h4>
            ${skinPills}
          </div>
          <div class="char-era">${ch.era}</div>
          <p class="char-desc">${locked ? ch.unlockHint : ch.description}</p>
        </div>
        ${
          isActive
            ? `<span class="char-badge">انتخاب شده ✓</span>`
            : locked
              ? `<span class="char-badge">قفل</span>`
              : `<button class="shop-btn" data-select-char="${ch.id}">انتخاب</button>`
        }
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-skin-char]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const charId = btn.dataset.skinChar;
      const skinId = btn.dataset.skinId;
      save.selectedSkinByChar = save.selectedSkinByChar || {};
      const alreadyActive = save.selectedChar === charId && getCharSkinId(charId) === skinId;
      save.selectedChar = charId;
      save.selectedSkinByChar[charId] = skinId;
      persistSave();
      renderCharsGrid(onSelectChar);
      if (!alreadyActive) onSelectChar();
      haptic(14);
    });
  });

  grid.querySelectorAll('[data-thumb-char]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = el.dataset.thumbChar;
      if (!id || id === save.selectedChar) return;
      save.selectedChar = id;
      persistSave();
      renderCharsGrid(onSelectChar);
      onSelectChar();
      haptic(14);
    });
  });

  grid.querySelectorAll('[data-select-char]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.selectChar;
      if (id === save.selectedChar) return;
      save.selectedChar = id;
      persistSave();
      renderCharsGrid(onSelectChar);
      dom.charsOverlay.classList.add('hidden');
      onSelectChar();
      haptic(18);
    });
  });
}

let _lastScoreStr = '';
let _lastCoinsVal = -1;
let _lastPuHtml = '';
let _lastDistStr = '';
let _lastMult = -1;

export function updateHUD(chaserAlertTimer) {
  const scoreStr = String(Math.floor(rt.score)).padStart(5, '0');
  if (scoreStr !== _lastScoreStr) {
    _lastScoreStr = scoreStr;
    dom.hudScore.textContent = scoreStr;
  }
  if (rt.runCoins !== _lastCoinsVal) {
    _lastCoinsVal = rt.runCoins;
    dom.hudCoins.textContent = rt.runCoins;
  }
  const showCombo = rt.comboTimer > 0 && rt.multiplier > 1;
  if (rt.multiplier !== _lastMult || dom.hudCombo.classList.contains('hidden') === showCombo) {
    _lastMult = rt.multiplier;
    dom.hudCombo.classList.toggle('hidden', !showCombo);
    dom.hudMultiplier.textContent = rt.multiplier;
  }
  if (rt.runMode === 'stage') {
    const pct = Math.min(100, (rt.distance / rt.currentLevel.targetDistance) * 100);
    const distStr = `${Math.floor(rt.distance)} / ${rt.currentLevel.targetDistance}m`;
    if (distStr !== _lastDistStr) {
      _lastDistStr = distStr;
      dom.hudStageFill.style.width = `${pct.toFixed(1)}%`;
      dom.hudDistGoal.textContent = distStr;
    }
  }
  const chips = [];
  if (chaserAlertTimer > 0)
    chips.push(
      `<span class="pu-chip" style="border-color:#ff4f6d;color:#ff8ea3">⚔️ تعقیب ${Math.ceil(chaserAlertTimer)}s</span>`
    );
  if (rt.jetpackTimer > 0) {
    const pct = Math.max(0, Math.min(100, (rt.jetpackTimer / Math.max(0.1, rt.jetpackMaxTime || 6)) * 100));
    const isLow = rt.jetpackTimer <= 1.6;
    chips.push(
      `<span class="pu-chip" style="border-color:${isLow ? '#ff4f6d' : '#ffb347'};color:${isLow ? '#ff99aa' : '#ffd08a'}">🚀 ${rt.jetpackTimer.toFixed(1)}s</span>`
    );
    if (dom.jetpackGauge) {
      dom.jetpackGauge.classList.remove('hidden');
      dom.jetpackGauge.classList.toggle('low', isLow);
      dom.jetpackGaugeFill.style.height = `${pct.toFixed(1)}%`;
      dom.jetpackGaugeSec.textContent = `${rt.jetpackTimer.toFixed(1)}s`;
    }
  } else if (dom.jetpackGauge) {
    dom.jetpackGauge.classList.add('hidden');
  }
  if (rt.activeBoardTimer > 0) chips.push(`<span class="pu-chip">🛹 ${Math.ceil(rt.activeBoardTimer)}s</span>`);
  if (rt.magnetTimer > 0) chips.push(`<span class="pu-chip">🧲 ${Math.ceil(rt.magnetTimer)}s</span>`);
  if (rt.sneakerTimer > 0) chips.push(`<span class="pu-chip">👟 ${Math.ceil(rt.sneakerTimer)}s</span>`);
  if (rt.nearMissStreak >= 2 && rt.nearMissStreakTimer > 0)
    chips.push(`<span class="pu-chip" style="border-color:#ffd15c;color:#ffd15c">⚡ ×${rt.nearMissStreak}</span>`);
  const puHtml = chips.join('');
  if (puHtml !== _lastPuHtml) {
    _lastPuHtml = puHtml;
    dom.powerupStrip.innerHTML = puHtml;
  }
  dom.speedLines.style.opacity =
    rt.state === 'playing' ? Math.max(0, Math.min(0.28, (rt.speed - 22) / 14)).toFixed(2) : '0';
}

export function setZoneBadge(name, hex) {
  dom.zoneName.textContent = name;
  dom.zoneDot.style.background = hex;
  dom.zoneDot.style.boxShadow = `0 0 10px ${hex}`;
}

export function setBoardCount(count) {
  dom.boardCountEl.textContent = count;
}

export function anyModalOpen() {
  return [
    dom.levelsOverlay,
    dom.shopOverlay,
    dom.missionsOverlay,
    dom.wheelOverlay,
    dom.leaderboardOverlay,
    dom.charsOverlay,
    dom.exitOverlay,
    dom.whatsNewOverlay,
    dom.settingsDrawer,
  ].some((el) => !el.classList.contains('hidden'));
}
