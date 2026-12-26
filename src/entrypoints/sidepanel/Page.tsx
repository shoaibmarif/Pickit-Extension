import { useCallback, useEffect, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import { hexToRgb, nearestColorName } from '@/core/color';
import { exportColors } from '@/core/export';
import { isEnabled } from '@/core/features';
import { t, tp } from '@/core/i18n';
import type { BackgroundRequest, FailureReason, ScanResponse } from '@/core/messages';
import { hasAllSites, requestAllSites, watchAllSites } from '@/core/permissions';
import type { ScanColor, ScanResult } from '@/core/scan';
import { newId, type Settings } from '@/core/storage';
import { downloadCanvas, renderStyleGuide } from '@/core/style-guide';
import { ColorBar, copy, Empty, IconButton, inDefaultFormat, Segmented, Skeleton, toast } from '@/ui/components';
import { useStored } from '@/ui/hooks';
import { Icon } from '@/ui/icons';

type Role = 'all' | 'text' | 'background' | 'border';
type Status =
  | { kind: 'loading' }
  | { kind: 'done'; result: ScanResult }
  | { kind: 'failed'; reason: FailureReason };

const PALETTE_SIZE = 12;
/** Elements read before a scan stops; matches the limit in the page scanner. */
const SCAN_ELEMENT_LIMIT = 6000;

const usage = (color: ScanColor, role: Role) =>
  role === 'all' ? color.text + color.background + color.border : color[role];

export function Page({ settings }: { settings: Settings }) {
  const [status, setStatus] = useState<Status>({ kind: 'loading' });
  const [role, setRole] = useState<Role>('all');
  const [, setPalettes] = useStored('palettes');
  const [allSites, setAllSites] = useState(false);

  useEffect(() => {
    void hasAllSites().then(setAllSites);
    return watchAllSites(setAllSites);
  }, []);

  // Scans can overlap (tab switches while a slow page is still being read). Only the
  // newest request may update the view, so a late reply cannot show another tab's data.
  const latest = useRef(0);
  const scan = useCallback(async () => {
    const request = ++latest.current;
    setStatus({ kind: 'loading' });
    let next: Status;
    try {
      const { id: windowId } = await browser.windows.getCurrent();
      if (windowId === undefined) throw new Error('no window');
      const message: BackgroundRequest = { t: 'scan', windowId };
      const response = (await browser.runtime.sendMessage(message)) as ScanResponse;
      next = response.ok ? { kind: 'done', result: response.result } : { kind: 'failed', reason: response.reason };
    } catch {
      next = { kind: 'failed', reason: 'unknown' };
    }
    if (request === latest.current) setStatus(next);
  }, []);

  // Rescan when the user switches tab or the page finishes loading, in this window only.
  useEffect(() => {
    let windowId: number | undefined;
    void browser.windows.getCurrent().then((w) => {
      windowId = w.id;
    });
    void scan();
    const onActivated = (info: { windowId: number }) => {
      if (windowId === undefined || info.windowId === windowId) void scan();
    };
    const onUpdated = (_id: number, change: { status?: string }, tab: { active?: boolean; windowId?: number }) => {
      if (change.status === 'complete' && tab.active && (windowId === undefined || tab.windowId === windowId)) void scan();
    };
    browser.tabs.onActivated.addListener(onActivated);
    browser.tabs.onUpdated.addListener(onUpdated);
    return () => {
      browser.tabs.onActivated.removeListener(onActivated);
      browser.tabs.onUpdated.removeListener(onUpdated);
    };
  }, [scan]);

  if (!isEnabled('page-scan')) return null;

  if (status.kind === 'loading') {
    return (
      <div className="stack" aria-busy="true">
        <h2>{t('page_loading_heading')}</h2>
        <Skeleton height={56} />
        <Skeleton height={36} />
        <Skeleton height={260} />
      </div>
    );
  }

  if (status.kind === 'failed') {
    if (status.reason === 'restricted') {
      return (
        <Empty title={t('page_restricted_title')}>
          {t('page_restricted_body')}
        </Empty>
      );
    }
    if (allSites) {
      return (
        <Empty
          title={t('page_unreadable_title')}
          action={
            <button type="button" className="btn btn-primary" onClick={() => void scan()}>
              {t('page_scan_again')}
            </button>
          }
        >
          {t('page_unreadable_body')}
        </Empty>
      );
    }
    return (
      <Empty
        title={t('page_not_invoked_title')}
        action={
          <div className="row wrap">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void requestAllSites().then((ok) => ok && void scan())}
            >
              {t('page_allow_all_sites')}
            </button>
            <button type="button" className="btn" onClick={() => void scan()}>
              {t('page_scan_again')}
            </button>
          </div>
        }
      >
        {t('page_not_invoked_body')}
      </Empty>
    );
  }

  const { result } = status;
  const colors = result.colors.filter((c) => usage(c, role) > 0).sort((a, b) => usage(b, role) - usage(a, role));
  const topHexes = colors.slice(0, PALETTE_SIZE).map((c) => c.hex);
  const ribbonColors = result.colors
    .slice(0, PALETTE_SIZE)
    .map((color) => ({ hex: color.hex, weight: color.text + color.background + color.border }));

  function saveAsPalette() {
    const id = newId();
    setPalettes((list) => [...list, { id, name: result.host || t('page_default_palette_name'), colors: topHexes, ts: Date.now() }]);
    toast(t('page_saved_as_palette'));
  }

  async function downloadGuide() {
    await downloadCanvas(renderStyleGuide(result), `${result.host || 'page'}-style-guide.png`);
    toast(t('page_style_guide_downloaded'));
  }

  return (
    <div className="stack">
      <div className="row">
        <div className="grow">
          <h2 className="truncate">{result.host || t('page_this_page')}</h2>
          <div className="faint small truncate">{result.title}</div>
        </div>
        <IconButton icon="refresh" label={t('page_rescan')} onClick={() => void scan()} />
      </div>

      {ribbonColors.length > 0 && (
        <div className="bleed">
          <ColorBar
            colors={ribbonColors}
            onSelect={(hex) => void copy(inDefaultFormat(hex, settings), t('page_copied_colour'))}
          />
        </div>
      )}

      {isEnabled('style-guide') && (
        <div className="row">
          <button type="button" className="btn btn-primary grow" onClick={() => void downloadGuide()}>
            <Icon name="download" /> {t('page_style_guide_button')}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => void copy(exportColors(result.host, topHexes, 'css'), t('page_copied_css_variables'))}
          >
            {t('page_copy_tokens')}
          </button>
        </div>
      )}

      <section className="section">
        <div className="section-title-row">
          <h3>{tp('page_colours_heading', colors.length)}</h3>
          <button type="button" className="btn btn-small btn-ghost" onClick={saveAsPalette} disabled={!topHexes.length}>
            {t('page_save_as_palette')}
          </button>
        </div>
        <Segmented<Role>
          label={t('page_role_label')}
          value={role}
          options={[
            { value: 'all', label: t('page_role_all') },
            { value: 'text', label: t('page_role_text') },
            { value: 'background', label: t('page_role_background') },
            { value: 'border', label: t('page_role_border') },
          ]}
          onChange={setRole}
        />
        {colors.length === 0 && <p className="muted small">{t('page_no_colours_in_role')}</p>}
        <ul className="list">
          {colors.map((color) => {
            const rgb = hexToRgb(color.hex);
            const value = inDefaultFormat(color.hex, settings);
            return (
              <li key={color.hex}>
                <button type="button" className="list-row" onClick={() => void copy(value)} aria-label={t('page_copy_value', value)}>
                  <span className="list-swatch" style={{ background: color.hex }} />
                  <span className="grow">
                    <span className="value list-value">{value}</span>
                    <span className="faint small block">{rgb ? nearestColorName(rgb) : ''}</span>
                  </span>
                  <span className="faint small value">{tp('page_uses_count', usage(color, role))}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="section">
        <h3>{tp('page_typography_heading', result.fonts.length)}</h3>
        {result.fonts.map((font) => (
          <article key={font.family} className="scan-font">
            <div className="row">
              <span className="scan-font-name truncate" style={{ fontFamily: `"${font.family}", var(--pk-font)` }}>
                {font.family}
              </span>
              {!font.certain && <span className="badge">{t('page_font_likely')}</span>}
              <span className="faint small value scan-font-uses">{tp('page_uses_count', font.count)}</span>
            </div>
            <div className="faint small">
              {font.link ? (
                <a href={font.link} target="_blank" rel="noreferrer">
                  {font.sourceLabel}
                </a>
              ) : (
                font.sourceLabel
              )}
            </div>
            <dl className="scan-font-facts">
              <dt>{t('fonts_fact_weight')}</dt>
              <dd className="value">{font.weights.join('  ')}</dd>
              <dt>{t('fonts_fact_size')}</dt>
              <dd>
                <span className="value">{font.sizes.slice(0, 10).join('  ')} px</span>
                {font.sizes.length > 10 && <span className="faint"> {tp('page_more_sizes', font.sizes.length - 10)}</span>}
              </dd>
            </dl>
          </article>
        ))}
        {result.fonts.length === 0 && <p className="muted small">{t('page_no_text_found')}</p>}
      </section>

      {result.truncated && <p className="muted small">{tp('page_truncated_notice', SCAN_ELEMENT_LIMIT)}</p>}
    </div>
  );
}
