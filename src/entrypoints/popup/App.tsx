import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { hexToRgb, nearestColorName, readableOn } from '@/core/color';
import { isRestrictedUrl, RATING_PROMPT_AFTER_PICKS, storeReviewUrl } from '@/core/config';
import { weightName } from '@/core/fonts';
import { t } from '@/core/i18n';
import { isFromPage } from '@/core/page-default';
import type { BackgroundRequest, FailureReason, PickMode, StartResponse } from '@/core/messages';
import { copy, IconButton, inDefaultFormat, Toaster } from '@/ui/components';
import { CommandMenu, type Command } from '@/ui/command-menu';
import { shortcutTitle, useLiveAccent, useShortcuts, useStored, useTheme } from '@/ui/hooks';
import { Icon, type IconName } from '@/ui/icons';
import { usePageDefault } from '@/ui/page-default';
import { CreatorIcons, SponsorLine } from '@/ui/sponsor';

const RECENT_COUNT = 12;

function failureMessage(reason: FailureReason): { title: string; text: string } {
  switch (reason) {
    case 'restricted':
      return { title: t('popup_failure_restricted_title'), text: t('popup_failure_restricted_text') };
    case 'no-access':
      return { title: t('popup_failure_no_access_title'), text: t('popup_failure_no_access_text') };
    default:
      return { title: t('popup_failure_unknown_title'), text: t('popup_failure_unknown_text') };
  }
}

function Tool(props: { icon: IconName; title: string; shortcut: string; disabled: boolean; primary?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={props.primary ? 'tool tool-primary' : 'tool'}
      title={shortcutTitle(props.shortcut)}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      <Icon name={props.icon} size={18} />
      <span className="tool-text">
        <span className="tool-title">{props.title}</span>
        {props.shortcut && (
          <span className="tool-shortcut" aria-hidden="true">
            {props.shortcut}
          </span>
        )}
      </span>
    </button>
  );
}

export function App() {
  useTheme();
  const shortcuts = useShortcuts();
  const [settings, setSettings] = useStored('settings');
  const [colors, , colorsLoaded] = useStored('colors');
  const [fonts] = useStored('fonts');
  const [stats, setStats] = useStored('stats');
  const [tab, setTab] = useState<{ id?: number; url?: string; windowId?: number } | null>(null);
  const [failure, setFailure] = useState<FailureReason | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void browser.tabs.query({ active: true, currentWindow: true }).then(([active]) => {
      setTab(active ?? {});
      if (isRestrictedUrl(active?.url)) setFailure('restricted');
    });
  }, []);

  async function start(mode: PickMode) {
    if (tab?.id === undefined || busy) return;
    setBusy(true);
    try {
      const request: BackgroundRequest = { t: 'start', mode, tabId: tab.id };
      const response = (await browser.runtime.sendMessage(request)) as StartResponse | undefined;
      if (response?.ok) window.close();
      else setFailure(response?.reason ?? 'unknown');
    } catch {
      setFailure('unknown');
    } finally {
      setBusy(false);
    }
  }

  function openPanel() {
    if (tab?.windowId === undefined) return;
    browser.sidePanel
      .open({ windowId: tab.windowId })
      .then(() => window.close())
      .catch(() => setFailure('unknown'));
  }

  const blocked = failure === 'restricted' || tab === null;
  // The page's own colours fill the strip until there are picks to show there.
  const page = usePageDefault(colors, fonts);
  const strip =
    colors.length > 1 ? colors : [...colors, ...page.pageColors.filter((c) => c.hex !== colors[0]?.hex)];
  const current = strip.find((c) => c.id === selected) ?? page.color;
  const currentRgb = current ? hexToRgb(current.hex) : null;
  const font = page.font;
  const askForRating = stats.picks >= RATING_PROMPT_AFTER_PICKS && !stats.ratingDismissed;

  useLiveAccent(current?.hex, settings.theme);

  const commands: Command[] = [
    { id: 'pick-colour', label: t('popup_command_pick_colour'), hint: shortcuts.color || undefined, icon: 'pipette', run: () => void start('color') },
    { id: 'inspect-font', label: t('popup_command_inspect_font'), hint: shortcuts.font || undefined, icon: 'type', run: () => void start('font') },
    { id: 'workspace', label: t('popup_command_open_workspace'), icon: 'panel', run: openPanel },
    ...(current
      ? [
          {
            id: 'copy-colour',
            label: t('popup_command_copy_latest'),
            icon: 'copy' as const,
            run: () => void copy(inDefaultFormat(current.hex, settings), t('popup_toast_copied_colour')),
          },
        ]
      : []),
    {
      id: 'theme',
      label: settings.theme === 'dark' ? t('popup_command_light_theme') : t('popup_command_dark_theme'),
      icon: settings.theme === 'dark' ? 'sun' : 'moon',
      run: () => setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' })),
    },
    { id: 'settings', label: t('popup_command_open_settings'), icon: 'settings', run: () => void browser.runtime.openOptionsPage() },
  ];

  const value = current ? inDefaultFormat(current.hex, settings) : '';

  return (
    <main className="popup">
      {/* The latest colour fills the top of the popup, header included. */}
      <div
        className={current ? 'field' : 'field field-empty'}
        style={current && currentRgb ? { backgroundColor: current.hex, color: readableOn(currentRgb) } : undefined}
      >
        <header className="popup-head">
          <span className="brand-name">Pickit</span>
          <div className="row popup-actions">
            <CommandMenu commands={commands} />
            <IconButton icon="settings" label={t('popup_settings_label')} onClick={() => void browser.runtime.openOptionsPage()} />
          </div>
        </header>

        {colorsLoaded && page.ready && !current && <p className="field-hint">{t('popup_empty_colours')}</p>}

        {current && currentRgb && (
          <button
            type="button"
            className="field-copy"
            aria-label={t('popup_recent_copy_label', value)}
            title={t('popup_latest_copy_title')}
            onClick={() => void copy(value, t('popup_toast_copied_colour'))}
          >
            <span className="field-name">{nearestColorName(currentRgb)}</span>
            <span className="field-meta">
              <span className="value">{value}</span>
              {isFromPage(current) ? (
                <span className="truncate">{t('page_default_note')}</span>
              ) : (
                <span className="value truncate">{current.token ?? (current.origin === 'screen' ? t('popup_origin_screen') : current.origin)}</span>
              )}
              <Icon name="copy" />
            </span>
          </button>
        )}
      </div>

      {strip.length > 1 && (
        <div className="recent" role="group" aria-label={colors.length > 1 ? t('popup_recent_colours_label') : t('page_default_note')}>
          {strip.slice(0, RECENT_COUNT).map((color) => (
            <button
              key={color.id}
              type="button"
              className="recent-swatch"
              style={{ backgroundColor: color.hex, color: readableOn(hexToRgb(color.hex)!) }}
              aria-label={t('popup_recent_copy_label', inDefaultFormat(color.hex, settings))}
              aria-pressed={color.id === current?.id}
              title={t('popup_recent_copy_title', inDefaultFormat(color.hex, settings))}
              onClick={() => {
                setSelected(color.id);
                void copy(inDefaultFormat(color.hex, settings));
              }}
            />
          ))}
        </div>
      )}

      <section className="tools" aria-label={t('popup_tools_label')}>
        <Tool
          primary
          icon="pipette"
          title={t('popup_tool_pick_title')}
          shortcut={shortcuts.color}
          disabled={blocked || busy}
          onClick={() => void start('color')}
        />
        <Tool
          icon="type"
          title={t('popup_tool_font_title')}
          shortcut={shortcuts.font}
          disabled={blocked || busy}
          onClick={() => void start('font')}
        />
      </section>

      {failure && (
        <div className="banner banner-warn" role="alert">
          <Icon name="alert" />
          <div>
            <strong>{failureMessage(failure).title}</strong>
            {failureMessage(failure).text}
          </div>
        </div>
      )}

      {font && (
        <section className="font-row" aria-label={isFromPage(font) ? t('page_default_note') : t('popup_latest_font_label')}>
          <span
            className="font-specimen"
            style={{ fontFamily: font.stack, fontWeight: font.weight, fontStyle: font.style }}
            aria-hidden="true"
          >
            Aa
          </span>
          <div className="grow">
            <div className="font-family truncate">{font.family}</div>
            <div className="faint small truncate">
              {isFromPage(font) && `${t('page_default_note')} · `}
              {t('popup_font_details', font.size, weightName(font.weight), font.sourceLabel)}
            </div>
          </div>
          <span className="dot" style={{ background: font.color }} title={font.color} />
        </section>
      )}

      <button type="button" className="panel-link" onClick={openPanel}>
        <span className="grow">
          <span className="panel-link-title">{t('popup_workspace_link')}</span>
          <span className="faint small truncate">{t('popup_workspace_link_sub')}</span>
        </span>
        <Icon name="panel" size={18} />
      </button>

      {askForRating && (
        <div className="banner rating">
          <Icon name="star" />
          <div className="grow">
            <strong>{t('popup_rating_title')}</strong>
            {t('popup_rating_text')}
            <div className="row" style={{ marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-small btn-primary"
                onClick={() => {
                  setStats((s) => ({ ...s, ratingDismissed: true }));
                  void browser.tabs.create({ url: storeReviewUrl() });
                }}
              >
                {t('popup_rating_rate')}
              </button>
              <button type="button" className="btn btn-small btn-ghost" onClick={() => setStats((s) => ({ ...s, ratingDismissed: true }))}>
                {t('popup_rating_dismiss')}
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="footer-row popup-foot">
        <SponsorLine />
        <CreatorIcons />
      </footer>

      <Toaster />
    </main>
  );
}
