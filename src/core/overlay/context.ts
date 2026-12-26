// The in-page script outlives the extension: when Pickit is updated or reloaded, a copy
// already running in a tab stays there but every chrome.* call it makes then fails with
// "Extension context invalidated". These helpers let such a copy notice and bow out.

import { browser } from 'wxt/browser';

/** False once the extension has been updated or reloaded and this copy is orphaned. */
export function contextAlive(): boolean {
  try {
    return Boolean(browser.runtime?.id);
  } catch {
    return false;
  }
}

/**
 * Waits for a write to extension storage. Resolves to false when it failed only because
 * this copy is orphaned; any other failure is a real one and is passed on.
 */
export async function saved(write: Promise<unknown>): Promise<boolean> {
  try {
    await write;
    return true;
  } catch (error) {
    if (contextAlive()) throw error;
    return false;
  }
}
