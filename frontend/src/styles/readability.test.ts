import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, 'global.css'), 'utf8');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));
const px = (body: string) => [...body.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => Number(m[1]));

// Selectors that hold running text (sentences), not short labels.
const BODY_TEXT = /(^|[\s,])(p|li|\.field input|\.field select|\.field textarea|\.detail-text|\.field-note|\.muted-copy|\.methodology|\.recommendation p|\.finding-content p|\.empty-state p|\.error-state p|\.step-intro|\.field small|\.chart-caption|\.review-panel p)(?=[\s,:.]|$)/;

describe('text size (Phase 2 bug 6)', () => {
  it('has no text smaller than 12px', () => {
    const tooSmall = rules.filter((r) => px(r.body).some((size) => size < 12)).map((r) => `${r.selector} → ${px(r.body).join(',')}px`);
    expect(tooSmall).toEqual([]);
  });
  it('sets body text to at least 14px', () => {
    const small = rules.filter((r) => BODY_TEXT.test(r.selector) && px(r.body).some((size) => size < 14)).map((r) => `${r.selector} → ${px(r.body)}px`);
    expect(small).toEqual([]);
  });
});

// WCAG 2.x relative luminance and contrast ratio.
const channel = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const luminance = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255); };
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const token = (name: string) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? '';

describe('colour contrast (Phase 2 bug 6)', () => {
  const backgrounds = ['bg', 'surface', 'panel', 'raised'];
  it.each(['text', 'secondary', 'muted'])('--%s meets WCAG AA (4.5:1) on every background', (name) => {
    for (const bg of backgrounds) expect(contrast(token(name), token(bg)), `${name} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });
});

describe('hard-coded text colours (Phase 2 bug 6)', () => {
  // Dark text on a bright fill is checked against that fill, not the page.
  const ON_BRIGHT_FILL = /check-square|button-primary/;
  it('every color: value meets 4.5:1 on the lightest panel background', () => {
    const failing = [...css.matchAll(/([^{}]+)\{(?:[^{}]*;)?\s*color:\s*(#[0-9a-fA-F]{6})/g)]
      .filter(([, selector]) => !ON_BRIGHT_FILL.test(selector))
      .map(([, selector, colour]) => ({ selector: selector.trim(), colour, ratio: contrast(colour, token('raised')) }))
      .filter((item) => item.ratio < 4.5)
      .map((item) => `${item.selector} ${item.colour} ${item.ratio.toFixed(2)}`);
    expect(failing).toEqual([]);
  });
});
