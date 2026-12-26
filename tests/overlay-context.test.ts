import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const runtime = vi.hoisted(() => ({ id: 'pickit' as string | undefined }));
vi.mock('wxt/browser', () => ({ browser: { runtime } }));

import { contextAlive, saved } from '../src/core/overlay/context';

describe('an in-page copy left behind by an extension reload', () => {
  beforeEach(() => void (runtime.id = undefined));
  afterEach(() => void (runtime.id = 'pickit'));

  it('knows it is orphaned', () => {
    expect(contextAlive()).toBe(false);
  });
  it('reports an unsaved pick instead of throwing', async () => {
    await expect(saved(Promise.reject(new Error('Extension context invalidated.')))).resolves.toBe(false);
  });
});

describe('a working in-page copy', () => {
  it('confirms a save', async () => {
    expect(contextAlive()).toBe(true);
    await expect(saved(Promise.resolve())).resolves.toBe(true);
  });
  it('does not hide a real storage failure', async () => {
    await expect(saved(Promise.reject(new Error('Quota exceeded')))).rejects.toThrow('Quota exceeded');
  });
});
