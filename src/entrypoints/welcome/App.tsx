import { useMemo, useState } from 'react';
import { hexToRgb, hslToRgb, nearestColorName, readableOn, rgbToHex, shades } from '@/core/color';
import { t } from '@/core/i18n';
import type { PickMode } from '@/core/messages';
import { Keys } from '@/ui/components';
import { useShortcuts, useTheme } from '@/ui/hooks';
import { CreatorCredit, SponsorCredit } from '@/ui/sponsor';

const steps = (): { title: string; text: string; shortcut?: PickMode }[] => [
  { title: t('welcome_step_pick_title'), text: t('welcome_step_pick_text'), shortcut: 'color' },
  { title: t('welcome_step_font_title'), text: t('welcome_step_font_text'), shortcut: 'font' },
  { title: t('welcome_step_workspace_title'), text: t('welcome_step_workspace_text') },
];

/** Hues across the chart, each expanded with the same shade scale the side panel uses. */
const HUES = [352, 12, 28, 44, 62, 96, 146, 172, 192, 208, 226, 250, 278, 316];
/** Rows of the chart, light to dark. The very lightest and darkest steps read as grey. */
const STEPS = [100, 200, 300, 400, 500, 600, 700, 800, 900];
const START = { column: 1, row: 4 };

/** A paint chart that names the colour under the pointer, the way the picker does on a page. */
function Chart() {
  const columns = useMemo(
    () =>
      HUES.map((hue) => {
        const scale = shades(hslToRgb(hue, 78, 52));
        return STEPS.map((step) => scale.find((s) => s.step === step)!.hex);
      }),
    [],
  );
  const [at, setAt] = useState(START);
  const hex = columns[at.column][at.row];
  const rgb = hexToRgb(hex)!;

  return (
    <div className="chart" aria-hidden="true">
      <div className="chart-label" style={{ backgroundColor: hex, color: readableOn(rgb) }}>
        <span className="chart-name">{nearestColorName(rgb)}</span>
        <span className="value">{rgbToHex(rgb)}</span>
      </div>
      <div className="chart-grid">
        {columns.map((column, x) => (
          <div key={HUES[x]} className="chart-column">
            {column.map((chip, y) => (
              <span
                key={chip}
                className={x === at.column && y === at.row ? 'chip is-on' : 'chip'}
                style={{ backgroundColor: chip }}
                onPointerEnter={() => setAt({ column: x, row: y })}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function App() {
  useTheme();
  const shortcuts = useShortcuts();

  return (
    <main className="welcome">
      <div className="band">
        <SponsorCredit />
      </div>

      <Chart />

      <header className="band welcome-head">
        <h1>
          {t('welcome_title_lead')} {t('welcome_title_accent')}
        </h1>
        <div className="welcome-start">
          <p>{t('welcome_tip_pin')}</p>
          <button type="button" className="btn btn-primary" onClick={() => window.close()}>
            {t('welcome_cta')}
          </button>
        </div>
      </header>

      <ul className="band steps">
        {steps().map((step) => (
          <li key={step.title}>
            <h2>{step.title}</h2>
            <p className="muted">{step.text}</p>
            {step.shortcut && shortcuts[step.shortcut] && (
              <Keys value={shortcuts[step.shortcut]} label={t('welcome_shortcut_label', shortcuts[step.shortcut])} />
            )}
          </li>
        ))}
      </ul>

      <footer className="band welcome-foot">
        <CreatorCredit />
      </footer>
    </main>
  );
}
