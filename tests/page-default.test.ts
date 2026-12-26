import { describe, expect, it } from 'vitest';
import { isFromPage, ownPick, pageColors, pageFont } from '../src/core/page-default';
import type { ScanResult } from '../src/core/scan';

const use = (hex: string, text: number, background = 0) => ({ hex, text, background, border: 0 });
const scan = (colors: ScanResult['colors']): ScanResult => ({ title: '', host: 'site.com', colors, fonts: [], truncated: false });

describe('pageColors', () => {
  it('puts the brand colour before more common black, white and grey', () => {
    const [first] = pageColors(scan([use('#111111', 400), use('#FFFFFF', 0, 90), use('#5548E0', 12, 4)]), 1);
    expect(first).toMatchObject({ hex: '#5548E0', origin: 'site.com' });
    expect(isFromPage(first!)).toBe(true);
  });
  it('is not misled by one vivid icon', () => {
    expect(pageColors(scan([use('#FF0000', 0, 1), use('#2B6CB0', 60)]), 1)[0]!.hex).toBe('#2B6CB0');
  });
  it('uses the most common colour on a page without any vivid one', () => {
    expect(pageColors(scan([use('#FFFFFF', 0, 3), use('#222222', 80)]), 1)[0]!.hex).toBe('#222222');
  });
  it('handles a page without colours or text', () => {
    expect(pageColors(scan([]), 1)).toEqual([]);
    expect(pageFont(scan([]), 1)).toBeUndefined();
  });
});

describe('ownPick', () => {
  const pick = (origin: string, ts: number) => ({ origin, ts });
  it('prefers the last pick on the same site', () => {
    const here = pick('site.com', 5);
    expect(ownPick([pick('other.com', 9), here, pick('site.com', 1)], 'site.com', 100)).toBe(here);
  });
  it('shows a pick made since opening, wherever it came from', () => {
    const fresh = pick('other.com', 120);
    expect(ownPick([fresh, pick('site.com', 5)], 'site.com', 100)).toBe(fresh);
  });
  it('shows the latest screen pick', () => {
    const screen = pick('screen', 9);
    expect(ownPick([screen], 'site.com', 100)).toBe(screen);
  });
  it('finds nothing on a site without picks', () => {
    expect(ownPick([pick('other.com', 9)], 'site.com', 100)).toBeUndefined();
    expect(ownPick([], 'site.com', 100)).toBeUndefined();
  });
});
