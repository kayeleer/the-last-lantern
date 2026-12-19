import { SHRINE_BY_ID } from '../../content';
import {
  effectiveWeaponPower,
  maxGuardFor,
  validateAction,
  type RunState,
  type ShrineOptionId,
} from '../../engine';
import { gameStore as game } from '../../store/gameStore';
import { capSign, Page, Utilities } from '../common';

function reasonLabel(reason: string | null) {
  switch (reason) {
    case 'INSUFFICIENT_GOLD':
      return 'Not enough gold';
    case 'NO_WEAPON_EQUIPPED':
      return 'No weapon equipped';
    case 'BELT_FULL':
      return 'Belt full (2/2)';
    case 'CONSUMABLE_NOT_USEFUL':
      return 'No effect right now';
    case 'TARGET_NOT_ELIGIBLE':
      return 'Insufficient HP';
    default:
      return reason ? reason.toLowerCase().replaceAll('_', ' ') : '';
  }
}

export function ShrineScreen({ s }: { s: RunState }) {
  const shrine = s.shrine!;
  const def = SHRINE_BY_ID[shrine.shrineId];
  const guardCap = maxGuardFor(s);
  return (
    <Page test="shrine-screen">
      <header className="between">
        <div>
          <small className="gold">Mid-floor Shrine · Floor {s.floor}</small>
          <h1>{def.name}</h1>
        </div>
        <Utilities />
      </header>
      <p className="muted">{def.subtitle}</p>
      <div className="panel shop-vitals" aria-label="Current vitals">
        <span className={s.player.hp <= Math.ceil(s.player.maxHp * 0.4) ? 'danger' : ''}>
          HP {s.player.hp}/{s.player.maxHp}
        </span>
        <span>
          Guard {s.player.guard}/{guardCap}
        </span>
        <strong className="gold">{s.player.gold} gold</strong>
        <span>
          {s.player.weapon
            ? 'Weapon ' +
              effectiveWeaponPower(s, s.player.weapon) +
              ' · ' +
              (s.player.weapon.cap === null ? 'Any' : capSign(s) + ' ' + s.player.weapon.cap)
            : 'Unarmed'}
        </span>
        <span>Belt {s.belt.filter(Boolean).length}/2</span>
      </div>
      <div className="shrine-grid">
        {def.options.map((opt) => {
          const action = {
            type: 'CHOOSE_SHRINE' as const,
            expectedRevision: s.revision,
            option: opt.id as ShrineOptionId,
          };
          const reason = validateAction(s, action);
          return (
            <button
              key={opt.id}
              type="button"
              className={'panel stack shrine-card' + (opt.id === 'leave' ? '' : ' is-offer')}
              data-testid={'shrine-' + opt.id}
              disabled={!!reason}
              onClick={() => game.dispatch(action)}
            >
              <h3>{opt.label}</h3>
              <span className={opt.cost === 'Free' ? 'muted' : 'danger'}>{opt.cost}</span>
              <strong className={opt.id === 'leave' ? 'muted' : 'gold'}>{opt.reward}</strong>
              {reason && <small className="muted">{reasonLabel(reason)}</small>}
            </button>
          );
        })}
      </div>
    </Page>
  );
}
