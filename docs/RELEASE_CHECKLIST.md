# چک‌لیست انتشار «نیکان ران» — `v0.5.0`

برای تأیید خودکار تمام موارد فنی، دستور زیر را اجرا کنید:

```powershell
npm run release:check
```

## موارد فنی و انتشار
- [x] هم‌راستایی نسخه در `package.json` و `src/config.js` (`APP_VERSION = '0.5.0'`)
- [x] متاتگ‌های کامل OpenGraph (`og:title`, `og:description`, `og:image`, `og:url`, `og:type`, `og:locale` `fa_IR` + `en_US`)
- [x] متاتگ‌های کامل Twitter Card (`summary_large_image`)
- [x] فایل واقعی `assets/og-image.png` با ابعاد `1200×630` و حجم بهینه زیر `300KB` (`100.9 KB`)
- [x] متاتگ‌های کامل iOS PWA و ۴ اسپلش اسکرین سبک (`splash-750x1334` تا `splash-1290x2796`)
- [x] `manifest.webmanifest` با `display: standalone`، رنگ‌های هماهنگ با OG، آیکون‌های جداگانه `any` و `maskable` (`<100KB`) و ۲ میانبر (`shortcuts`)
- [x] صفحه‌ی لود سبک با درصد واقعی، لوگوی CSS متحرک و lazy-prefetch کاراکترهای دیگر
- [x] مودال یک‌باره‌ی «جدید در v0.5.0» (`lastSeenVersion` بدون شکستن `saveVersion: 3`) و راهنمای سوایپ بار اول
- [x] دکمه‌ی «اشتراک‌گذاری نتیجه» (`navigator.share` + fallback کپی‌لینک) و CTA رکورد جدید در لیدربورد
- [x] صفر فایل صوتی باینری (`.mp3`/`.ogg`/`.wav`) — ۱۰۰٪ Web Audio API
- [x] به‌روز بودن هش `sw.js` (`npm run sw:check`)
- [x] سبز بودن `npm run lint && npm run format:check && npm test` (۵ فایل تست، ۳۴/۳۴ سبز)
- [ ] **تست نهایی روی گوشی واقعی (iPhone Safari + Android Chrome):** افزودن به صفحه اصلی، لود آفلاین بدون اینترنت و اشتراک‌گذاری تلگرام/واتساپ
