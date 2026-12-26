<div align="center">

# نیکان ران — NIKAN RUN

**یک بازی سه‌بعدی مرحله‌محور سبک Subway Surfers با شخصیت ریگ‌شده‌ی نیکان، الهام‌گرفته از فضای اتمسفریک SHUTO / EDENFALL و معماری مینیمال git.gp**

![Version](https://img.shields.io/badge/version-v0.5.0-ff7e57?style=for-the-badge)
![Tests](https://img.shields.io/badge/Vitest-34%20passed-47e6a1?style=for-the-badge)
![CI](https://img.shields.io/badge/CI-ESLint%20%2B%20Prettier-1f6feb?style=for-the-badge)
![PWA](https://img.shields.io/badge/PWA-100%25%20Offline-48e5ff?style=for-the-badge)
![Engine](https://img.shields.io/badge/Three.js-0.170.0-111521?style=for-the-badge)

[**▶️ اجرای آنلاین (رایگان · بدون نصب)**](https://nikan.mohsen.loc.cc/) · [**چک‌لیست انتشار v0.5.0**](./docs/RELEASE_CHECKLIST.md)

</div>

---

## پیش‌نمایش

<div align="center">
  <img src="./assets/og-image.png" alt="نیکان ران — پیش‌نمایش نسخه v0.5.0 با شکارچی در غروب شوتو" width="760" />
</div>

> **نکته:** تمام اسکرین‌شات‌ها مستقیماً از رندر زنده WebGL بازی گرفته شده‌اند.

---

## نصب روی گوشی (PWA آفلاین) و اشتراک‌گذاری

- **آیفون (iOS Safari):** لینک `https://nikan.mohsen.loc.cc/` را در Safari باز کنید → آیکون **Share** → **Add to Home Screen**. پس از اولین بارگذاری کامل، بازی بدون اینترنت اجرا می‌شود.
- **اندروید (Chrome):** بازی را باز کنید → منوی سه نقطه → **Install app / Add to Home screen**.
- **اشتراک‌گذاری نتیجه:** در پایان هر مرحله یا ثبت رکورد جدید، با دکمه **«اشتراک‌گذاری نتیجه»** می‌توانید رتبه و لینک بازی را مستقیم در تلگرام/واتساپ/ایکس بفرستید (با fallback کپی‌لینک روی دسکتاپ).

---

## ویژگی‌های نسخه `v0.5.0` (خلاصه کل مسیر)

### 👦 شخصیت اصلی (ریگ کامل ۵۲ مفصلی)
- اتصال هم‌زمان **۵ انیمیشن واقعی** روی یک `AnimationMixer` واحد با انتقال نرم (`fadeIn`/`fadeOut`):
  - **راه رفتن (`Walking`)** — در منو و حالت استراحت
  - **دویدن (`Running`)** — هماهنگ با سرعت پیشرفت بازی
  - **پرش (`Regular_Jump`)** — با حذف کامل انحراف افقی ریشه (`stripRootDrift`)
  - **اسلاید (`slide_light`)** — کوتاه و سریع (`0.46s`)
  - **رقص پیروزی (`Arm_Circle_Shuffle`)** — اجرای نمایش ۳.۲ ثانیه‌ای روبه‌دوربین با کاغذرنگی هنگام عبور از خط پایان هر مرحله!

### ⚔️ شخصیت منفی و مکانیک تعقیب (`sword f`)
- مدل ریگ‌شده‌ی شکارچی شمشیرزن (`113` مفصل همسان با انیمیشن `Running`)
- برخورد اول / کاهش سرعت: نیکان سکندری می‌خورد (`Stumble Recoil`) و شکارچی با هاله‌ی قرمز و هشدار `⚔️ تعقیب` نزدیک پشت سرش ظاهر می‌شود.
- با ادامه‌ی دویدن بدون برخورد، شکارچی عقب می‌ماند؛ برخورد دوم در زمان تعقیب باعث باخت می‌شود.
- فعال‌سازی **هاوربورد** شکارچی را دوباره به عقب می‌راند.

### 🛹 چهار هاوربورد متنوع (بدون پرش و اسلاید روی بورد)
| هاوربورد | قیمت | قابلیت اختصاصی |
|---|---|---|
| **بورد سایبر** | رایگان | سپر ضدبرخورد + **جذب خودکار سکه‌های نزدیک** |
| **بورد آتشین** | `250` 🐻 | **ضریب امتیاز `2×`** هنگام سواری |
| **بورد آسمان** | `450` 🐻 | **شناور بالاتر** و عبور از روی موانع کوتاه |
| **بورد رعد** | `700` 🐻 | **سرعت توربو + خرد کردن خودکار موانع کوتاه** |

### 🗺️ ساختار مرحله‌محور + فروشگاه + ماموریت‌ها
- **۶ مرحله در ۳ فصل نوری** (غروب شوتو، شب بارانی، سحر مه‌آلود) + حالت **بی‌پایان (`∞`)**
- سیستم **۱ تا ۳ ستاره (⭐)** و دروازه پایان طلایی
- **قوس سکه‌های هماهنگ با فیزیک پرش و سرعت عمومی بازی** (نه سرعت لحظه‌ای سکندری)
- **فروشگاه (`🛒`)**: خرید هاوربورد، خرید شارژ اضافی و ارتقای سطح `Lv 1 → Lv 5` برای آهنربا، کفش پرش بلند و مدت هاوربورد
- **جت‌پک (`🚀`)** با مدل سه‌بعدی و دنباله‌ی شعله + **جعبه شانس (`🎁`)** + **۴ ماموریت (`🎯`)** + **لرزش لمسی (`Haptics`)**
- **حالت عکاسی (`📷`)** با دوربین آزاد `OrbitControls` و ذخیره عکس `PNG`
- **محافظ دکمه بازگشت گوشی** با پنجره تایید خروج

### 🎨 گرافیک و محیط (SHUTO × `git.gp`)
- آسفالت خیس PBR با `roughnessMap` چاله‌های آب باران و بازتاب نور نئون
- انعکاس واقعی محیط (`PMREMGenerator` + `RoomEnvironment`)
- برج‌های شیشه‌ای چندمدله، درخت‌های شکوفه، تابلوهای بزرگراهی روشن و خطوط ترافیک هوایی متحرک
- مدل‌های سه‌بعدی اختصاصی ساخته‌شده با **Blender (`baku`)** با فشرده‌سازی Draco (`prop_tram.glb` و `prop_barrier.glb`)
- **ترامواهای متحرک روبه‌رو** از مرحله ۲ به بعد و در حالت بی‌پایان
- **رمپ توپر (`ExtrudeGeometry`)** با برخورد دیواره‌ی کناری و فیزیک پیوسته

### 📱 کاملاً آفلاین و قابل نصب روی آیفون (PWA)
- باندل محلی `Three.js 0.170.0` و `Draco Decoder` داخل پوشه `vendor/` (بدون وابستگی به CDN پس از کش اولیه)
- `manifest.webmanifest`، آیکون‌های اختصاصی iOS/PWA (`180 / 192 / 512`) و `sw.js` (`nikan-run-v13`)
- ذخیره‌سازی کامل مراحل، ستاره‌ها، سکه‌ها، هاوربوردها، ارتقاها و تنظیمات روی گوشی (`localStorage`)

---

## بهینه‌سازی مدل‌های سه‌بعدی (Draco + WebP)

| فایل | نوع | حجم خام | حجم فشرده | کاهش |
|---|---|---:|---:|---:|
| `assets/nikan_run.glb` | کاراکتر + دویدن (52 joint) | `34.76 MB` | `395 KB` | `98.9%` |
| `assets/nikan_walk.glb` | انیمیشن راه رفتن (52 joint) | `34.80 MB` | `407 KB` | `98.8%` |
| `assets/nikan_jump.glb` | انیمیشن پرش (52 joint) | `34.89 MB` | `423 KB` | `98.8%` |
| `assets/nikan_slide.glb` | انیمیشن اسلاید (52 joint) | `34.85 MB` | `415 KB` | `98.8%` |
| `assets/nikan_dance.glb` | انیمیشن رقص پیروزی (52 joint) | `35.72 MB` | `658 KB` | `98.2%` |
| `assets/chaser_model.glb` | شکارچی منفی (113 joint) | — | `444 KB` | بهینه |
| `assets/chaser_run.glb` | دویدن شکارچی (113 joint) | — | `319 KB` | بهینه |
| `assets/prop_tram.glb` | تراموای SHUTO (Blender/baku) | — | `38 KB` | Draco |
| `assets/prop_barrier.glb` | مانع بزرگراهی (Blender/baku) | — | `37 KB` | Draco |

---

## کنترل‌ها

| عمل | موبایل / آیفون | دسکتاپ |
|---|---|---|
| تغییر لاین | سوایپ چپ/راست یا دکمه‌های لمسی | `A` / `D` یا `←` / `→` |
| پرش | سوایپ بالا یا دکمه `▲` | `W` / `↑` / `Space` |
| سر خوردن | سوایپ پایین یا دکمه `▼` | `S` / `↓` |
| فعال‌سازی هاوربورد | دابل‌تپ روی صفحه یا دکمه `🛹` | `H` |
| حالت عکاسی | دکمه `📷` | `P` |
| توقف | دکمه `⏸` | `Esc` |

---

## نصب روی آیفون (PWA)
1. آدرس بازی را در **Safari** آیفون باز کنید.
2. دکمه **Share** را بزنید و **Add to Home Screen** را انتخاب کنید.
3. پس از یک‌بار باز شدن و کش کامل، بازی **بدون نیاز به اینترنت** اجرا می‌شود.

---

## اجرای محلی و افزودن کاراکترهای آینده

```powershell
npx serve .
```

برای افزودن مدل‌های جدید (مثلاً **نیکان نوجوانی / بزرگسالی**) کافی است فایل `.glb` ریگ‌شده را فشرده کرده و در `CHARACTER_ROSTER` داخل [`src/config.js`](./src/config.js) ثبت کنید:

```powershell
npx --yes @gltf-transform/cli optimize "input.glb" "assets/nikan_teen.glb" --compress draco --texture-compress webp --texture-size 1024 --simplify false
```

---

## معماری ماژول‌ها (ES Modules — Zero-Build Static)

پروژه بدون هیچ bundler یا CDN خارجی و کاملاً به‌صورت **ماژول‌های بومی ES** روی **GitHub Pages** اجرا می‌شود. تمام وابستگی‌های زمان اجرا (`Three.js` و `Draco Decoder`) از پوشه `vendor/` لود می‌شوند و ابزارهای توسعه (`ESLint`, `Prettier`, `Vitest`) فقط در `devDependencies` و GitHub Actions استفاده می‌شوند.

```mermaid
flowchart TD
  HTML["index.html (Canvas + Loading + #ui-root)"] --> ENTRY["src/game.js (Orchestrator)"]
  ENTRY --> UI["src/ui/overlays.js (JS-driven HUD & Modals)"]
  ENTRY --> LOOP["src/core/loop.js (State Machine & rAF Loop)"]
  ENTRY --> ANIM["src/core/animations.js (Mixer, Root Drift, Preload)"]
  ENTRY --> CHASER["src/systems/chaser.js (Villain Chaser Logic)"]
  ENTRY --> OBS["src/systems/obstacles.js (Pooled Props & Patterns)"]

  LOOP --> PHYS["src/core/physics.js (Jump, Collisions, Rival AI)"]
  LOOP --> COLL["src/systems/collectibles.js (Pooled Coins & Powerups)"]
  LOOP --> SCENE["src/world/scene.js (Three.js, LOD, Culling, DRS)"]
  LOOP --> AUDIO["src/systems/audio.js (Web Audio Music & SFX)"]
  LOOP --> SCORE["src/core/scoring.js (Pure Combo & Score Math)"]

  PHYS --> SCORE
  COLL --> SCORE
  COLL --> PHYS

  LOOP --> STATE["src/core/state.js (Shared Mutable Runtime)"]
  LOOP --> SAVE["src/data/save.js (saveVersion v3 + Migration)"]
  SAVE --> CONST["src/core/constants.js"]
  SAVE --> CFG["src/config.js (Levels, Chars, Boards, Dances)"]
```

### استراتژی کش آفلاین (`sw.js`) و نسخه‌بندی خودکار
- اسکریپت [`scripts/bump-sw.mjs`](./scripts/bump-sw.mjs) (بدون وابستگی خارجی) هش SHA-256 تمام فایل‌های استاتیک (`index.html`, `src/`, `assets/*.glb`, `vendor/`, `icons/`) را محاسبه و `CACHE_VERSION` و لیست `CORE_ASSETS` را داخل [`sw.js`](./sw.js) می‌نویسد.
- **`index.html` و ناوبری:** `network-first` (همیشه آخرین نسخه، با fallback آفلاین).
- **`assets/*.glb`، `vendor/` و `icons/`:** `cache-first` در کش نسخه‌دار.
- **سایر فایل‌های `src/`:** `stale-while-revalidate` (اجرای آنی آفلاین + به‌روزرسانی پس‌زمینه).
- **نکته مهم GitHub Pages:** چون Pages این ریپو در حالت `legacy` از شاخه‌ی `main` منتشر می‌شود، کامیت خودکار `github-actions[bot]` روی `main` معمولاً بیلد دوم Pages را خودکار تریگر نمی‌کند؛ بنابراین اجرای `npm run sw:bump` قبل از push باعث می‌شود هم Pages فوراً نسخه جدید `sw.js` را سرو کند و هم Workflow `sw-version.yml` و `ci.yml` (`npm run sw:check`) همیشه سبز بمانند.

---

## ساختار پروژه

```text
nikan-runner/
├── index.html                  # فقط Canvas، صفحه لودینگ و #ui-root
├── manifest.webmanifest        # مانیفست نصب PWA
├── sw.js                       # Service Worker خودکار-نسخه‌بندی‌شده
├── scripts/
│   └── bump-sw.mjs             # تولید خودکار هش SHA-256 و لیست CORE_ASSETS
├── tests/
│   └── game-logic.test.js      # تست‌های خالص Vitest (Daily hash, Migration, Scoring)
├── .github/workflows/
│   ├── ci.yml                  # ESLint + Vitest + sw:check
│   └── sw-version.yml          # همگام‌سازی خودکار CACHE_VERSION روی push به main
├── src/
│   ├── config.js               # مراحل، کاراکترها، هاوربوردها، رقص‌ها و ماموریت‌ها
│   ├── game.js                 # نقطه‌ی ورود مینیمال (orchestrator)
│   ├── styles.css              # استایل ریسپانسیو موبایل/آیفون
│   ├── core/
│   │   ├── constants.js        # ثابت‌های فیزیک و تم‌های نوری (MOODS)
│   │   ├── state.js            # وضعیت مشترک زمان اجرا
│   │   ├── scoring.js          # توابع خالص امتیاز و کمبو
│   │   ├── animations.js       # AnimationMixer، stripRootDrift و preload
│   │   ├── physics.js          # پرش، اسلاید، برخورد و هوش مصنوعی رقیب
│   │   └── loop.js             # حلقه‌ی اصلی، state machine و ورودی‌ها
│   ├── data/
│   │   └── save.js             # ذخیره‌سازی محلی، saveVersion v3 و migration
│   ├── systems/
│   │   ├── audio.js            # موتور موزیک و افکت‌های procedural Web Audio
│   │   ├── chaser.js           # منطق تعقیب و ریگ شکارچی
│   │   ├── obstacles.js        # Object Pooling موانع/ترام/جیپ و pattern spawner
│   │   └── collectibles.js     # Object Pooling سکه‌ها و پاورآپ‌ها
│   ├── world/
│   │   └── scene.js            # صحنه Three.js، PBR، LOD، Frustum Culling و DRS
│   └── ui/
│       └── overlays.js         # قالب‌های JS-محور HUD، منو و تمام مودال‌ها
├── assets/                     # مدل‌های سه‌بعدی فشرده‌شده (.glb)
├── vendor/                     # Three.js و Draco Decoder محلی (آفلاین)
├── icons/                      # آیکون‌های اپلیکیشن PWA و iOS
└── docs/screenshots/           # اسکرین‌شات‌های مستندات
```

### دستورات توسعه و کیفیت کد (بدون سرور و بدون تغییر در خروجی استاتیک)

```powershell
npm install          # نصب ابزارهای dev (ESLint, Prettier, Vitest)
npm run lint         # بررسی ESLint
npm run format:check # بررسی قالب‌بندی Prettier
npm test             # اجرای تست‌های خالص Vitest
npm run sw:bump      # به‌روزرسانی هش sw.js پیش از push
npm run sw:check     # بررسی به‌روز بودن sw.js
```

---

## Art Direction — SHUTO Sunset Real-time Pipeline

هویت بصری بازی بر پایه‌ی **«غروب اتمسفریک SHUTO»** طراحی شده است: تضاد نور نارنجی-طلایی خورشید پایین افق و سایه‌های سرد نیلی، درخشش کنترل‌شده‌ی نئون‌های فیروزه‌ای/نارنجی و بازتاب خیس آسفالت — کاملاً در WebGL بومی، بدون CDN، بدون تغییر در `vendor/` و بدون فایل تکسچر سنگین.

### مقایسه قبل و بعد (Before / After)

| قبل (Before) | بعد (After — SHUTO Sunset + Shaders + GPU Particles + Bloom) |
|---|---|
| ![Before Play](./docs/screenshots/before_play.png) | ![After Play](./docs/screenshots/after_play.png) |
| ![Before Menu](./docs/screenshots/before_menu.png) | ![After Menu](./docs/screenshots/after_menu.png) |

### جدول افکت‌های گرافیکی و هزینه‌ی تقریبی (Frame Budget)

| افکت | پیاده‌سازی | هزینه تقریبی (موبایل متوسط) | Preset `low` |
|---|---|---:|---|
| نور غروب + سایه‌ی محدود | `sunLight` پایین افق (`7.5×9m` اطراف بازیکن+شکارچی) + `HemisphereLight` سرد | `~0.3ms` | سایه خاموش (`0ms`) |
| Sky Dome شیدری | GLSL 3-band gradient + خورشید کم‌حجم + ابرهای ۲-اوکتاو + ستاره (بدون تکسچر) | `~0.2ms` | روشن |
| پنجره‌های نئونی ساختمان | Canvas procedural چندرنگ + `InstancedMesh` چراغ افق (۱ draw call) | `~0.1ms` | روشن |
| Speed Streaks حاشیه دید | Quad شیدری `AdditiveBlending` فعال از سرعت `>19 m/s` | `~0.2ms` | خاموش (`0ms`) |
| فلاکر و پالس نئون‌ها | `ShaderMaterial` تماماً روی GPU با `uTime` مشترک (۰ حلقه CPU) | `~0.1ms` | روشن |
| بازتاب خیس خورشید روی جاده | `onBeforeCompile` روی `MeshStandardMaterial` + `roughnessMap` (بدون Reflection Probe) | `~0.2ms` | روشن |
| سیستم ذرات واحد GPU | `ParticleSystem` یک‌تکه (`320` ذره، **۱ draw call** به جای ۷۲ مش) | `~0.3ms` | `40%` چگالی |
| Bloom + Vignette + Grade + ACES | پایپ‌لاین GLSL اختصاصی (`postfx.js`، نیم‌رزولوشن/ربع‌رزولوشن، threshold `1.02`) | `~1.1ms` (High) / `~0.6ms` (Medium) | خاموش (`0ms` — bypass مستقیم) |

### تنظیمات کیفیت گرافیک (در بخش تنظیمات)
ذخیره در `save.graphicsQuality` (بدون تغییر `saveVersion: 3`):
- **پویا (`auto`):** روی موبایل `medium` و روی دسکتاپ `high` را انتخاب می‌کند.
- **بالا (`high`):** Bloom نیم‌رزولوشن + سایه بازیکن/شکارچی + Speed Streaks + ذرات `100%` + `pixelRatio <= 1.5`.
- **متوسط (`medium`):** Bloom ربع‌رزولوشن + سایه + Speed Streaks + ذرات `70%` + `pixelRatio <= 1.25`.
- **کم (`low`):** بدون Post-processing (رندر مستقیم `ACESFilmic`/`sRGB` سخت‌افزاری)، بدون Speed Streaks، بدون سایه داینامیک، ذرات `40%` و `pixelRatio = 1.0`.

---

## Audio Design — 100% Synthesized Web Audio (0 KB Audio Files)

تمام صداها و موسیقی بازی **در لحظه با Web Audio API سنتز می‌شوند** — هیچ فایل `.mp3`، `.ogg` یا `.wav` در ریپو وجود ندارد (**حجم اضافه‌شده: `0 KB` دارایی صوتی**).

### معماری میکس و موسیقی Reactive
- **سیک‌وِنسر Lookahead (`src/systems/music.js`):** کلاک دقیق مبتنی بر `audioCtx.currentTime` (`lookahead = 120ms`, `interval = 25ms`) با تمپوی تطبیق‌پذیر با سرعت بازی (`+0%` تا `+18%` بدون restart) و تغییر آکورد بی‌وقفه بین فصل‌های نوری.
- **لایه‌های حالت با Crossfade نرم:** `menu` (پد گرم و ملودی خلوت)، `playing` (بیس + درام + آرپژ + delay)، `chase` (فیلتر تنگ‌تر، بیس مینور ناآرام و درام فشرده)، `board` (فیلتر باز + لایه‌ی glitch shimmer)، `celebrate` (رزولوشن ماژور + جینگل پیروزی) و `paused` (فیلتر lowpass `520Hz` — بدون mute خشن).
- **بوس‌های میکس:** `musicBus` + `sfxBus` → `masterGain` → `DynamicsCompressorNode` (جلوگیری از clipping هنگام هم‌زمانی سکه، پاورآپ و درام).
- **مدیریت Autoplay و پس‌زمینه:** `AudioContext` فقط پس از اولین لمس/کلیک کاربر فعال می‌شود (پیام کوچک راهنما در منو) و با `visibilitychange` خودکار fade و suspend/resume می‌شود.

### جدول افکت‌های صوتی (Pre-Rendered `OfflineAudioContext` Cache)

| افکت / لایه | روش سنتز (شکل‌موج / فیلتر / envelope) | هزینه CPU |
|---|---|---:|
| موسیقی «غروب شوتو» | بیس (`triangle`/`saw` + LP)، پد دو-اسیلاتور با detune/LFO، آرپژ (`square` + Delay)، کیت درام بدون فش‌فش | بسیار پایین (`~0.3ms`) |
| سکه (`coin`) | `sine` + `triangle` هارمونیک پنجم، تغییر `playbackRate` با `combo` (کش‌شده) | نزدیک به صفر |
| پرش (`jump`) / اسلاید (`slide`) | نویز کوتاه `bandpass` با sweep سریع + لحن کمکی، بدون فش‌فش پس‌زمینه (کش‌شده) | نزدیک به صفر |
| فرود (`land`) / لاین (`lane`) | `sine` با `lowpass` `220Hz` / پالس کوتاه `sine` (کش‌شده) | نزدیک به صفر |
| هاوربورد (`hum`) | `triangle` `92Hz` + `lowpass` `340Hz` + LFO `4.6Hz` (فقط حین سواری) | نزدیک به صفر |
| جت‌پک (`flame`) | بافر لوپ گرم `<320Hz` + هارمونیک توربین وابسته به سرعت (بدون نویز فرکانس بالا) | نزدیک به صفر |
| تعقیب (`chaseAlert` + `chaserStep`) | موتیف دو‌نت هشدار + گام‌های کم‌فرکانس با **`StereoPannerNode`** همگام با جایگاه شکارچی | نزدیک به صفر |
| چرخ شانس (`wheelTick`) | زمان‌بندی کاهش‌شتاب‌دار (`ease-out`) + جینگل پیروزی ماژور | نزدیک به صفر |

*(در حالت کیفیت `low`، افکت Delay/Echo خاموش، لایه‌ی glitch و دومین اسیلاتور پد غیرفعال و چگالی hi-hat نصف می‌شود.)*

---

## Game Design — Data-Driven Balance, Hazards & Meta Progression

تمام منطق بالانس، اسپاون، رتبه‌بندی و پیشرفت **کاملاً داده‌محور** در `src/config.js` و ماژول خالص [`src/systems/spawn.js`](./src/systems/spawn.js) (بدون DOM/Three.js) تعریف شده است. هیچ فایل `.glb` جدیدی اضافه نشده — تمام ۴ مانع/رویداد جدید به‌صورت **geometry procedural** و با Object Pooling ساخته شده‌اند.

### دیاگرام چرخه‌ی پیشرفت (Progression Loop)

```mermaid
flowchart LR
  RUN["اجرای مرحله / بی‌پایان / چالش روز"] --> SPAWN["spawn.js (منحنی سختی + الگوهای معتبر)"]
  SPAWN --> PLAY["کنترل: پرش (Coyote 80ms) · اسلاید (Buffer 100ms) · هاوربورد آلی/خوابیده"]
  PLAY --> MOMENTS["Near-Miss Streak · Hero Slow-Mo (0.3s) · موج باران نور"]
  MOMENTS --> END["scoring.js: رتبه‌ی S / A+ / A / B / C"]
  END --> COINS["خرس طلایی (فروشگاه/ارتقا/رقص)"]
  END --> STARS["ستاره‌های فصل ✦ (رتبه S/A+/A یا بی‌برخورد)"]
  END --> META["ماموریت روزانه · هفتگی (ریست شنبه) · نشان‌ها · لیدربورد لوکال"]
```

### جدول بلانس مراحل (محاسبه‌شده با شبیه‌ساز `estimateStageCoins` روی تمام ۱۰ مرحله)

| مرحله | فصل | نام | سرعت (`m/s`) | سختی (ابتدا→انتها) | حداقل زمان واکنش | هدف سکه | سکه موردانتظار | جایزه پایان |
|---:|---|---|---:|---:|---:|---:|---:|---:|
| 1 | فصل ۱: غروب شوتو | شروع در غروب | `15.5 → 19.5` | `0.324 → 0.664` | `1.346s` | 18 | 33 | 30 |
| 2 | فصل ۱: غروب شوتو | پل هوایی طلایی | `16.5 → 21.0` | `0.446 → 0.786` | `1.179s` | 32 | 58 | 45 |
| 3 | فصل ۲: شب بارانی | آسفالت خیس | `17.5 → 22.5` | `0.518 → 0.858` | `1.062s` | 44 | 78 | 60 |
| 4 | فصل ۲: شب بارانی | تونل نئون | `18.2 → 23.8` | `0.590 → 0.930` | `0.971s` | 58 | 105 | 80 |
| 5 | فصل ۳: سحر مه‌آلود | بام‌های نقره‌ای | `19.0 → 25.0` | `0.648 → 0.988` | `0.946s` | 72 | 131 | 100 |
| 6 | فصل ۳: سحر مه‌آلود | ماراتن سپیده‌دم | `19.8 → 26.0` | `0.720 → 1.060` | `0.946s` | 95 | 165 | 140 |
| 7 | فصل ۴: پل دریایی طلایی | غروب اقیانوس | `20.4 → 26.8` | `0.720 → 1.060` | `0.946s` | 105 | 185 | 160 |
| 8 | فصل ۴: پل دریایی طلایی | موج‌های نئون | `21.0 → 27.4` | `0.720 → 1.060` | `0.946s` | 120 | 202 | 185 |
| 9 | فصل ۵: خلیج سایبری | شب زمردی | `21.6 → 28.0` | `0.720 → 1.060` | `0.946s` | 135 | 223 | 210 |
| 10 | فصل ۵: خلیج سایبری | قهرمان شوتو | `22.2 → 28.6` | `0.720 → 1.060` | `0.946s` | 155 | 249 | 300 |

### آستانه‌ی رتبه‌های پایان مرحله و ارز ستاره‌های فصل (`✦`)

| رتبه | حداقل امتیاز فرمول | حداکثر برخورد مجاز | ستاره‌ی فصل (`✦`) |
|---|---:|---:|---:|
| **`S`** | 90 | 0 (بی‌برخورد) | `+2 ✦` |
| **`A+`** | 78 | 1 | `+1 ✦` |
| **`A`** | 65 | 2 | `+1 ✦` |
| **`B`** | 45 | بدون محدودیت | `0` |
| **`C`** | 0 | بدون محدودیت | `0` |

### موانع و رویدادهای Procedural جدید (بدون GLB جدید)
- **بازوی متحرک (`swing`):** بازوی افقی نئونی که با ریتم قابل‌خواندن باز و بسته می‌شود (`minLevel: 3`).
- **پیت برقی (`pit`):** منهول نئونی چشمک‌زن روی آسفالت — قابل پرش، همراه با SFX `electricZap` (`minLevel: 2`).
- **ترام زنجیره‌ای دوواگنه (`chain`):** دو واگن متصل با کوپلر نئونی و پاداش عبور نزدیک (`minLevel: 4`).
- **سکوی متلاشی‌شونده (`crumb`):** سکوی نئونی که بلافاصله پس از عبور بازیکن لرزیده و با افکت ذرات و SFX `deckCrumble` فرو می‌ریزد (`minLevel: 3`).
- **موج باران نور:** هر `185m` موج کوتاه بصری/صوتی (`waveAccent`) بدون فایل اضافی.
- **مودهای چالش روزانه (`DAILY_MODIFIERS`):** `slide_only`، `double_coins_dense`، `heavy_fog` و `speed_rush` (seed قطعی بر اساس تاریخ).

---

## تاریخچه تغییرات (Changelog)

### `v0.5.0` — طراحی بازی، بالانس داده‌محور، متاپروگرشن و حس کنترل
- افزودن `src/systems/spawn.js` (منطق خالص اسپاون/سختی، تضمین عبورپذیری الگوها و تخمین سکه) + داده‌های `SPAWN_PATTERNS` و `GAMEPLAY_BALANCE` در `src/config.js`
- ۴ مانع/رویداد procedural جدید (`swing`, `pit`, `chain`, `crumb`) + ۴ بافر SFX بدون فش‌فش + موج باران نور + ۴ مود چالش روزانه
- سیستم ماموریت‌های سه‌لایه (اصلی/روزانه، هفتگی با ریست **شنبه**، نشان‌های دائمی)، ارز **ستاره‌های فصل (`✦`)**، رتبه‌ی `S/A+/A/B/C` و لیدربورد دوتب (کاراکتر/مرحله)
- `Coyote Time` (`80ms`)، `Input Buffer` (`100ms`) برای پرش/اسلاید، اسلایدر حساسیت سوایپ در تنظیمات، کمبوی جاخالی نزدیک و **اسلوموشن قهرمانی (`0.3s`)** همگام با تمپو و فیلتر موسیقی
- تست‌های رگرسیون `tests/spawn-logic.test.js` و شبیه‌ساز ۱۰ مرحله‌ای `tests/balance-sim.test.js` (بازیکن تصادفی خوب)

### `v0.4.0` — موتور صوتی Reactive و SFXهای Buffer-Cached (Web Audio)
- افزودن `src/systems/audio-math.js` (منطق خالص testable)، `src/systems/music.js` (سیک‌وِنسر lookahead با تم‌های فصل‌ها و لایه‌های crossfade) و `src/systems/sfx-buffers.js` (`OfflineAudioContext` cache یک‌باره)
- همهمه‌ی LFO هاوربورد، شعله‌ی گرم بدون فش‌فش جت‌پک، هشدار تعقیب و گام‌های استریو‌-پن شکارچی + تیک‌های شتاب‌کاهنده‌ی چرخ شانس
- افزودن اسلایدرهای `کل صدا / موسیقی / افکت‌ها` و سوییچ `صدا فقط حین بازی` در Settings، مدیریت `visibilitychange`، پیام فعال‌سازی Autoplay در منو و تست‌های خالص Vitest (`tests/audio-logic.test.js`)

### `v0.3.0` — ارتقای گرافیکی SHUTO Sunset (Phases 1–5)
- نورپردازی غروب کم‌ارتفاع با سایه‌ی محدود به بازیکن/شکارچی، Sky Dome شیدری GLSL با خورشید و ابرهای سبک، و پنجره‌های نئونی چندرنگ + `InstancedMesh` چراغ‌های افق
- شیدر حاشیه دید Speed Streaks، فلاکر و پالس GPU نئون‌ها، و بازتاب خیس خورشید روی آسفالت (`onBeforeCompile`)
- سیستم ذرات واحد GPU (`src/world/particles.js` — ۱ draw call)، پاپ ستاره‌ای سکه، دنباله نئونی هاوربورد، شعله پالس‌دار جت‌پک، کاغذرنگی و نور رقص صحنه‌ای
- پایپ‌لاین سبک اختصاصی `src/world/postfx.js` (Bloom نیم‌رزولوشن/ربع‌رزولوشن با threshold `1.02`، Vignette، split-tone گرم/سرد، `ACESFilmic` و خروجی `sRGB`)
- پنل انتخاب کیفیت گرافیک (`پویا / بالا / متوسط / کم`) در Settings و بخش Art Direction با اسکرین‌شات قبل/بعد

### `v0.2.0` — بازسازی معماری، پایداری داده، بهینه‌سازی موبایل و CI
- شکستن `src/game.js` (~۴۰۰۰ خط) به ۱۲+ ماژول ES مستقل و انتقال تمام مودال‌ها به قالب‌های JS-محور (`src/ui/overlays.js`)
- افزودن `saveVersion: 3`، migration بک‌وارد-کمپتیبل از `v1`/`v2` و مدیریت امن خطاهای `JSON.parse`
- بهینه‌سازی موبایل: LOD چانک‌ها، Frustum Culling دستی، Object Pooling برای موانع/سکه‌ها/پاورآپ‌ها، Dynamic Resolution Scaling بر اساس FPS، preload اولویت‌دار کاراکتر مجاور و SFXهای procedural جدید
- خودکارسازی نسخه‌بندی `sw.js` با هش SHA-256 (`scripts/bump-sw.mjs`) و استراتژی کش `network-first` برای `index.html` و `cache-first` نسخه‌دار برای `assets/*.glb`
- افزودن `ESLint`، `Prettier`، تست‌های خالص `Vitest` و پایپ‌لاین GitHub Actions

### `v0.1.0` — انتشار اولیه مستندشده
- موتور سه‌بعدی آفلاین PWA با Three.js و Draco Decoder محلی
- کاراکتر ریگ‌شده‌ی نیکان با ۵ انیمیشن (`Walk`, `Run`, `Jump`, `Slide`, `Dance`) + نمایش رقص پیروزی
- شخصیت منفی شمشیرزن (`sword f`) با مکانیک تعقیب و سکندری
- ۴ هاوربورد متنوع با قابلیت‌های اختصاصی (بدون پرش و اسلاید روی بورد)
- فروشگاه، ارتقاها، جت‌پک سه‌بعدی، جعبه شانس، ماموریت‌ها و لرزش لمسی
- ۶ مرحله در ۳ فصل نوری + حالت بی‌پایان و حالت عکاسی
- مدل‌های سه‌بعدی ساخته‌شده با Blender (`baku`) و بهینه‌سازی فیزیک رمپ و پرش
