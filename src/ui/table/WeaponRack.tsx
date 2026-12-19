import { ClassGlyph, Lantern, WeaponEmblem } from '../../art';
import { CLASS_BY_ID, SERVICE_BY_ID } from '../../content';
import { effectiveWeaponPower, isDescentMode, maxGuardFor, type PublicDeckTracker, type RunState } from '../../engine';
import { gameStore as game } from '../../store/gameStore';
import { useDisplay } from '../../store/presentationStore';
import { useSettings } from '../../store/settingsStore';
import { useTheme } from '../../themes';
import { capSign, Icon, label } from '../common';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

export function WeaponRack({ s, tracker }: { s: RunState; tracker: PublicDeckTracker }) {
  const { weapon: w, rackPulse } = useDisplay();
  const theme = useTheme();
  if (!w)
    return (
      <div className="rack unarmed">
        <WeaponEmblem rank={2} />
        <b>No weapon</b>
        <small>Equip a diamond</small>
      </div>
    );
  const name =
    w.isClassStarter && s.player.classId
      ? CLASS_BY_ID[s.player.classId].weaponName
      : (theme.vocabulary.weaponNames[w.basePower] ?? 'Weapon');
  const kills = w.slainMonsters.map((id) => s.cards[id]).filter(Boolean);
  const history = kills.map(label).join(' → ');
  const chainHint =
    isDescentMode(s.mode) && !w.armedStreakGoldAwarded && w.consecutiveArmedKills > 0
      ? ' · Chain ' + w.consecutiveArmedKills + '/3 (+1g)'
      : '';
  return (
    <button
      className={'rack' + (rackPulse ? ' is-pulsing' : '')}
      data-testid="weapon-rack"
      title={name + ' · ' + (history || 'No trophies') + chainHint}
      onClick={() => game.overlay('trophies')}
    >
      <WeaponEmblem rank={w.basePower} />
      <strong>{name}</strong>
      <b className="power">POWER {effectiveWeaponPower(s, w)}</b>
      <span>{w.cap === null ? 'CAP · ANY' : 'CAP ' + capSign(s) + ' ' + w.cap}</span>
      {tracker.weaponHasNoPublicTargets && <small className="danger">NO LEGAL TARGETS</small>}
      {(w.enchantment || w.sharpened) && (
        <small className="gold">
          {[w.enchantment && SERVICE_BY_ID[w.enchantment].name, w.sharpened && 'Sharpened']
            .filter(Boolean)
            .join(' · ')}
        </small>
      )}
      {!!kills.length && (
        <span className="fan">
          {kills.slice(-5).map((c, i, list) => (
            <i key={c.id} style={{ transform: 'rotate(' + (i - (list.length - 1) / 2) * 8 + 'deg)' }}>
              {label(c)}
            </i>
          ))}
          <small>×{kills.length}</small>
        </span>
      )}
    </button>
  );
}
export function HeroRail({ s, tracker }: { s: RunState; tracker: PublicDeckTracker }) {
  const { hp, guard, gold, streak, popups } = useDisplay();
  const { cosmetics, reducedMotion, animationSpeed } = useSettings();
  const noRoll = reducedMotion || animationSpeed === 'instant';
  const shownHp = useAnimatedNumber(hp, { durationMs: 220, disabled: noRoll });
  const shownGuard = useAnimatedNumber(guard, { durationMs: 220, disabled: noRoll });
  const shownGold = useAnimatedNumber(gold, { durationMs: 220, disabled: noRoll });
  return (
    <aside className="hero-rail" aria-label="Hero">
      <div className="vitals">
        <Lantern
          className="hero-lamp"
          hp={hp}
          maxHp={s.player.maxHp}
          tier={streak.tier}
          frameId={cosmetics.lanternFrameId}
        />
        <div className="life" data-testid="hp" data-hp={hp}>
          <strong className={hp <= Math.ceil(s.player.maxHp * 0.4) ? 'danger' : ''}>{shownHp}</strong> / {s.player.maxHp} <small>HP</small>
        </div>
        <div className="life-bar">
          <div style={{ width: Math.min(100, Math.round((hp / s.player.maxHp) * 100)) + '%' }} />
        </div>
        <div className="resources">
          <span title={'Guard absorbs damage before HP · Maximum ' + maxGuardFor(s)}>
            <Icon name="guard" />
            {shownGuard} <span>Guard</span>
          </span>
          {isDescentMode(s.mode) && <b className="gold">{shownGold}g</b>}
          {cosmetics.masteryBadgeId && <ClassGlyph classId={cosmetics.masteryBadgeId} />}
        </div>
        <small className={s.room?.potionUsedInRoom ? 'muted' : 'heal'}>
          {s.room?.potionUsedInRoom ? 'Potion Used' : 'Potion Ready'}
        </small>
        {popups.map((x, i) => (
          <span
            key={x.id}
            className="delta-popup"
            style={{ top: 45 + i * 25, left: '35%', color: 'var(--' + x.tone + ')' }}
          >
            {x.text}
          </span>
        ))}
      </div>
      <WeaponRack s={s} tracker={tracker} />
    </aside>
  );
}
