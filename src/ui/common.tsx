import type { ReactNode } from 'react';
import { BossSigil, TableTrimOverlay } from '../art';
import { BOSS_BY_ID, cardDisplayName, CHALLENGE_BY_ID, RELIC_BY_ID } from '../content';
import type { BossId, CalculationStep, CardInstance, RelicId, RunState } from '../engine';
import { AmbientCanvas } from '../fx';
import { gameStore as game, type OverlayId } from '../store/gameStore';
import { useSettings } from '../store/settingsStore';
import { useTheme } from '../themes';

const paths = {
  theme: 'M12 3a9 9 0 1 0 0 18c4 0-2-6 3-6h3c5 0 4-12-6-12ZM7 11h.1M10 7h.1M15 8h.1M6 15h.1',
  tracker: 'M4 7h12v14H4zM8 3h12v14',
  rulebook: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  settings:
    'M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11M13 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM19 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM10 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  home: 'M2 11 12 3l10 8M5 10v11h5v-7h4v7h5V10',
  compendium: 'M3 3h4v18H3zM10 3h3v18h-3zM15 5l4-1 3 16-4 1z',
  cosmetics: 'M12 2 4 11l8 11 8-11zM4 11h16M12 2l-3 9 3 11 3-11z',
  close: 'M5 5l14 14M5 19 19 5',
  next: 'M4 12h16m-7-7 7 7-7 7',
  down: 'M5 9l7 7 7-7',
  guard: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z',
  daily: 'M4 5h16v16H4zM8 3v5m8-5v5M4 10h16M9 15h6',
  tutorial: 'M3 9l9-5 9 5-9 5zM7 12v5q5 4 10 0v-5M21 9v8',
  descent: 'M3 5h6v5h6v5h6v5H3z',
  classic: 'M12 3q-11 8-8 13 3 4 8-1 5 5 8 1Q23 11 12 3Zm0 12-2 6h4z',
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Utilities({ menu = false, table = false }: { menu?: boolean; table?: boolean }) {
  const theme = useTheme();
  const option = (id: OverlayId & keyof typeof paths, label: string, test: string) => (
    <button
      key={id}
      className="tool"
      aria-label={label}
      title={label}
      data-testid={'btn-' + test}
      onClick={() => game.overlay(id)}
    >
      <Icon name={id} />
      {menu && <span>{id === 'theme' ? theme.name : label}</span>}
    </button>
  );
  return (
    <nav className="tools" aria-label="Game controls">
      {option('theme', 'Change theme', 'theme-drawer')}
      {table && option('tracker', 'Deck Tracker (D)', 'deck-tracker')}
      {option('rulebook', 'Rulebook', 'rulebook')}
      {option('settings', 'Settings', 'settings')}
      {!menu && (
        <button
          className="tool"
          title="Return to Title"
          aria-label="Return to Title"
          data-testid="btn-title"
          onClick={game.home}
        >
          <Icon name="home" />
        </button>
      )}
    </nav>
  );
}
export function Backdrop() {
  const s = useSettings();
  return (
    <>
      <AmbientCanvas reducedMotion={s.reducedMotion} disableParticles={s.disableParticles} />
      <TableTrimOverlay trimId={s.cosmetics.tableTrimId} />
    </>
  );
}
export function Page({ children, test }: { children: ReactNode; test: string }) {
  return (
    <main className="page overlay-scroll" data-testid={test}>
      <Backdrop />
      <div className="page-body">{children}</div>
    </main>
  );
}
export const label = (card: CardInstance) => cardDisplayName(card.suit, card.rank);
export const capSign = (s: RunState) =>
  s.mode === 'classic-strict' || s.activeBossId === 'rust-king' || s.challengeId === 'iron-vow' ? '<' : '≤';
export const modeName = (s: RunState) =>
  s.isTutorial
    ? 'Tutorial'
    : s.isEndless
      ? 'Endless'
      : s.mode === 'challenge' && s.challengeId
        ? CHALLENGE_BY_ID[s.challengeId].name
        : {
            classic: 'Classic',
            'classic-strict': 'Classic Strict',
            'daily-classic': 'Daily Classic',
            'daily-descent': 'Daily Descent',
            descent: 'Descent',
            challenge: 'Challenge',
          }[s.mode];
export const BOSS_RELIC_INTERACTIONS: Record<
  BossId,
  { readonly conflicts: readonly RelicId[]; readonly counters: readonly RelicId[] }
> = {
  gaoler: { conflicts: ['smoke-stained-cloak'], counters: ['crooked-compass'] },
  'veiled-widow': { conflicts: [], counters: ['master-key'] },
  'rust-king': { conflicts: [], counters: ['quicksilver-hilt'] },
  'leech-saint': { conflicts: ['crimson-covenant'], counters: ['second-draught'] },
  'twin-executioners': { conflicts: [], counters: ['crimson-covenant'] },
  'toll-collector': { conflicts: ['crown-of-avarice'], counters: [] },
  'mourning-bell': { conflicts: [], counters: ['crimson-covenant'] },
  'hollow-king': { conflicts: ['forgemasters-tongs', 'the-unbroken-edge'], counters: [] },
};
export function bossLiveStatus(s: RunState): { text: string; short: string; urgent: boolean } | null {
  if (!s.activeBossId || !s.room) return null;
  const f = s.floorCounters;
  const r = s.room;
  const nextRoom = r.committed ? r.committedRoomNumber : r.committedRoomNumber + 1;
  switch (s.activeBossId) {
    case 'leech-saint': {
      const left = Math.max(0, 4 - f.leechSaintUsed);
      return left ? { text: left + '/4 left', short: left + '/4', urgent: true } : { text: 'Exhausted', short: 'Done', urgent: false };
    }
    case 'twin-executioners': {
      const left = Math.max(0, 2 - f.twinExecutionersUsed);
      return left ? { text: left + '/2 left', short: left + '/2', urgent: true } : { text: 'Exhausted', short: 'Done', urgent: false };
    }
    case 'toll-collector': {
      const left = Math.max(0, 4 - f.tollCollectorUsed);
      return left ? { text: left + '/4 left', short: left + '/4', urgent: true } : { text: 'Exhausted', short: 'Done', urgent: false };
    }
    case 'mourning-bell': {
      if (r.mourningBellResolved) return { text: 'Spent', short: 'Spent', urgent: false };
      if (nextRoom % 3 === 0) {
        const possibleMonster = r.cardIds.some(
          (id) => id === r.concealedCardId || s.cards[id]?.kind === 'monster',
        );
        return possibleMonster
          ? { text: 'RINGS +4 dmg!', short: 'RINGS!', urgent: true }
          : { text: 'No monsters', short: 'Safe', urgent: false };
      }
      const away = 3 - (nextRoom % 3);
      return { text: 'In ' + away + (away === 1 ? ' room' : ' rooms'), short: 'In ' + away, urgent: false };
    }
    case 'hollow-king':
      return r.hollowKingBreakUsed
        ? { text: 'Spent', short: 'Spent', urgent: false }
        : { text: 'Armed ≤5 breaks', short: '≤5 brk', urgent: true };
    case 'veiled-widow':
      return r.concealedCardId
        ? { text: '1 hidden', short: 'Hidden', urgent: true }
        : { text: 'Revealed', short: 'Open', urgent: false };
    case 'rust-king':
      return { text: 'Strict < cap', short: 'Strict <', urgent: true };
    case 'gaoler':
      return { text: 'No Avoid', short: 'No Avoid', urgent: true };
  }
}
export function BossInfo({ id, run }: { id: BossId; run?: RunState }) {
  const b = BOSS_BY_ID[id];
  const interactions = BOSS_RELIC_INTERACTIONS[id];
  const conflicts = run?.relics
    .filter((r) => interactions.conflicts.includes(r.definitionId))
    .map((r) => RELIC_BY_ID[r.definitionId].name);
  const counters = run?.relics
    .filter((r) => interactions.counters.includes(r.definitionId))
    .map((r) => RELIC_BY_ID[r.definitionId].name);
  return (
    <section className="boss-info panel">
      <BossSigil bossId={id} />
      <div className="stack">
        <h3>{b.name}</h3>
        <p>
          {b.description} <span className="gold">{b.duration}</span>
        </p>
        <p>
          {b.example} {b.counterplay}
        </p>
        <small>{b.relicConflict}</small>
        {!!conflicts?.length && <strong className="danger">Conflict · {conflicts.join(', ')}</strong>}
        {!!counters?.length && <strong className="gold">Counter · {counters.join(', ')}</strong>}
      </div>
    </section>
  );
}
export function Trace({ steps }: { steps: readonly CalculationStep[] }) {
  return (
    <ol className="trace">
      {steps.map((step, i) => (
        <li key={i}>
          <span>
            {step.label} · {step.stat} {step.note}
          </span>
          <b>
            {step.before} → {step.after}
          </b>
        </li>
      ))}
    </ol>
  );
}
