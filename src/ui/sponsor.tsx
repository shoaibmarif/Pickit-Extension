// Sponsor credits and maker links. Shown only on Pickit's own pages (popup, side panel,
// settings, welcome), never injected into the websites people inspect: that would break
// the Chrome Web Store's ad policy and the promise that Pickit stays out of the page.

import { browser } from 'wxt/browser';
import { CREATOR, SPONSORS } from '@/core/config';
import { t } from '@/core/i18n';
import { Icon, type IconName } from './icons';

const openTab = (url: string) => void browser.tabs.create({ url });

const TAGLINES: Record<(typeof SPONSORS)[number]['id'], () => string> = {
  toolenhancer: () => t('sponsor_toolenhancer'),
  calcdigit: () => t('sponsor_calcdigit'),
};

/** The sponsors' names in one quiet line, for the popup and side panel footers. */
export function SponsorLine() {
  return (
    <p className="sponsor-line">
      <span>{t('sponsor_label')}</span>
      {SPONSORS.map((sponsor) => (
        <button key={sponsor.id} type="button" onClick={() => openTab(sponsor.url)} title={t('sponsor_open', sponsor.name)}>
          {sponsor.name}
        </button>
      ))}
    </p>
  );
}

/** Each sponsor's name, what it is and a link, for the settings and welcome pages. */
export function SponsorCredit() {
  return (
    <aside className="sponsors" aria-label={t('sponsor_label')}>
      {SPONSORS.map((sponsor) => (
        <div key={sponsor.id} className="credit">
          <p className="credit-copy">
            <strong>
              {t('sponsor_label')} {sponsor.name}
            </strong>
            {TAGLINES[sponsor.id]()}
          </p>
          <button
            type="button"
            className="btn btn-small"
            onClick={() => openTab(sponsor.url)}
            aria-label={t('sponsor_open', sponsor.name)}
          >
            {t('sponsor_cta')} <Icon name="external" size={13} />
          </button>
        </div>
      ))}
    </aside>
  );
}

const LINKS: { key: 'github' | 'linkedin' | 'portfolio'; icon: IconName; label: () => string }[] = [
  { key: 'github', icon: 'github', label: () => t('credits_github') },
  { key: 'linkedin', icon: 'linkedin', label: () => t('credits_linkedin') },
  { key: 'portfolio', icon: 'globe', label: () => t('credits_portfolio') },
];

/** Three icon buttons (GitHub, LinkedIn, portfolio) for tight footers. */
export function CreatorIcons() {
  return (
    <span className="creator-icons">
      {LINKS.map((link) => (
        <button
          key={link.key}
          type="button"
          className="creator-icon"
          title={link.label()}
          aria-label={link.label()}
          onClick={() => openTab(CREATOR[link.key])}
        >
          <Icon name={link.icon} size={15} />
        </button>
      ))}
    </span>
  );
}

/** "Made by …" with labelled links, for the welcome and settings pages. */
export function CreatorCredit() {
  return (
    <section className="credit" aria-label={t('credits_title')}>
      <p className="credit-copy">
        <strong>{t('credits_made_by', CREATOR.name)}</strong>
        {t('credits_open_source')}
      </p>
      <div className="credit-links">
        {LINKS.map((link) => (
          <button key={link.key} type="button" className="btn btn-small" onClick={() => openTab(CREATOR[link.key])}>
            <Icon name={link.icon} size={14} />
            {link.label()}
          </button>
        ))}
      </div>
    </section>
  );
}
