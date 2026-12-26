import { describe, it, expect } from 'vitest';
import { validateSeoMeta } from '../scripts/validate-meta.mjs';
import { validatePwaManifest } from '../scripts/validate-pwa.mjs';

describe('SEO, OpenGraph, Twitter Card & iOS meta validation', () => {
  it('validates all required social/PWA tags and optimized 1200x630 OG image (<300KB)', () => {
    const res = validateSeoMeta();
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
    expect(res.ogSize).toEqual({ width: 1200, height: 630 });
    expect(res.ogBytes).toBeLessThan(300 * 1024);
  });

  it('validates standalone PWA manifest with maskable icons (<100KB) and shortcuts', () => {
    const res = validatePwaManifest();
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
    expect(res.shortcutCount).toBeGreaterThanOrEqual(2);
  });
});
