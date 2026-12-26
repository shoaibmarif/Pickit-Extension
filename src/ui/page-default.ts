import { useEffect, useMemo, useState } from 'react';
import { browser } from 'wxt/browser';
import type { BackgroundRequest, ScanResponse } from '@/core/messages';
import { ownPick, pageColors, pageFont } from '@/core/page-default';
import type { ScanResult } from '@/core/scan';
import type { ColorEntry, FontEntry } from '@/core/storage';

/** A page too busy to answer by now gets the history instead; a late answer still counts. */
const PATIENCE_MS = 1500;

/**
 * Reads the current page once, when the popup or side panel opens, and decides what to show
 * first: the user's pick on this site, else the page's own main colour and font, else (when
 * the page cannot be read) the latest pick from anywhere.
 */
export function usePageDefault(colors: ColorEntry[], fonts: FontEntry[]) {
  const [since] = useState(() => Date.now());
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => setReady(true), PATIENCE_MS);
    void (async () => {
      try {
        const { id: windowId } = await browser.windows.getCurrent();
        if (windowId === undefined) return;
        const request: BackgroundRequest = { t: 'scan', windowId };
        const response = (await browser.runtime.sendMessage(request)) as ScanResponse | undefined;
        if (live && response?.ok) setScan(response.result);
      } catch {
        // No access to this page; the history is shown instead.
      } finally {
        if (live) setReady(true);
      }
    })();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, []);

  return useMemo(() => {
    const fromPage = scan ? pageColors(scan, since) : [];
    const first = <T extends { origin: string; ts: number }>(history: T[], page: T | undefined) =>
      scan ? (ownPick(history, scan.host, since) ?? page ?? history[0]) : ready ? history[0] : undefined;
    return {
      /** False while the page is being read, so views can avoid flashing something else. */
      ready,
      pageColors: fromPage,
      color: first(colors, fromPage[0]),
      font: first(fonts, scan ? pageFont(scan, since) : undefined),
    };
  }, [scan, ready, since, colors, fonts]);
}
