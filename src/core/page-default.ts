// What to show before the user has picked anything on a page: the page's own main colour
// and font, taken from a page scan. Nothing here is saved to the history.

import { hexToRgb, rgbToOklab } from './color';
import type { ScanResult } from './scan';
import type { ColorEntry, FontEntry } from './storage';

/** Marks entries that come from the page itself and are not in the history. */
const PAGE_ID = 'page:';
export const isFromPage = (entry: { id: string }) => entry.id.startsWith(PAGE_ID);

/** Below this OKLab chroma a colour reads as grey, black or white. */
const GREY_CHROMA = 0.04;
/** Above this, more saturation does not make a colour more likely to be the brand colour. */
const VIVID_CHROMA = 0.15;

/**
 * How much a colour characterises the page. Nearly every page uses black, white and greys
 * most, so usage alone would never find the brand colour; vividness counts as well.
 */
function prominence(color: ScanResult['colors'][number]): number {
  const rgb = hexToRgb(color.hex);
  if (!rgb) return 0;
  const [, a, b] = rgbToOklab(rgb);
  const chroma = Math.hypot(a, b);
  const uses = color.text + color.background + color.border;
  return Math.sqrt(uses) * (chroma < GREY_CHROMA ? 0.01 : Math.min(chroma, VIVID_CHROMA));
}

/** The page's colours as history-style entries, the most characteristic first. */
export function pageColors(scan: ScanResult, ts: number): ColorEntry[] {
  return [...scan.colors]
    .sort((a, b) => prominence(b) - prominence(a))
    .map(({ hex }) => ({ id: PAGE_ID + hex, hex, ts, origin: scan.host }));
}

/** The font most of the page's text is set in. */
export function pageFont(scan: ScanResult, ts: number): FontEntry | undefined {
  return scan.mainFont && { ...scan.mainFont, id: `${PAGE_ID}font`, ts };
}

/**
 * The user's own pick to show for a page, if there is one: anything picked since Pickit was
 * opened, the last screen pick, or the last pick on the same site. `history` is newest first.
 */
export function ownPick<T extends { origin: string; ts: number }>(history: T[], host: string, since: number): T | undefined {
  const newest = history[0];
  if (newest && (newest.ts >= since || newest.origin === 'screen')) return newest;
  return history.find((entry) => entry.origin === host);
}
