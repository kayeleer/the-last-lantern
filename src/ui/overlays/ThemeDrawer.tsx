import { THEME_LIST } from '../../themes';
import { settingsStore, useSettings } from '../../store/settingsStore';

export function ThemeDrawer() {
  const { themeId } = useSettings();
  return (
    <div className="stack">
      {THEME_LIST.map((t) => (
        <button
          key={t.id}
          data-testid={'theme-option-' + t.id}
          className="panel theme-choice"
          style={{ background: t.tokens.table, color: t.tokens.text }}
          onClick={() => settingsStore.update({ themeId: t.id })}
          aria-pressed={t.id === themeId}
        >
          <span className="swatches">
            {[t.tokens.cardStock, t.tokens.monster, t.tokens.weapon, t.tokens.potion, t.tokens.gold].map(
              (c, i) => (
                <i key={i} style={{ background: c }} />
              ),
            )}
          </span>
          <span>
            <strong style={{ fontFamily: t.tokens.displayFont }}>
              {t.name} {t.id === themeId ? '✓' : ''}
            </strong>
            <br />
            {t.description}
          </span>
        </button>
      ))}
    </div>
  );
}
