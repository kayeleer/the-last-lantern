import { RelicIcon } from '../../art';
import { SET_BONUSES } from '../../content';
import { archetypeCount, armedEligibility, getPublicDeckTracker, ordinaryLimit, type RunState } from '../../engine';
import { BossInfo, bossLiveStatus, capSign, label } from '../common';
import { relicDetails } from '../table/Room';

export function RelicList({ s }: { s: RunState }) {
  const activeSets = SET_BONUSES.filter((def) => archetypeCount(s, def.archetype) >= def.tier);
  return (
    <div className="stack">
      {activeSets.length > 0 && (
        <div className="panel stack">
          <h3>Active Set Bonuses</h3>
          {activeSets.map((def) => (
            <p key={def.id}>
              <b className="gold">✦ {def.name}</b> · {def.description}
            </p>
          ))}
        </div>
      )}
      {relicDetails(s).map((d) => (
        <article key={d.id} className="row">
          <RelicIcon relicId={d.id} />
          <b>{d.name}</b>
          <span className="gold">{d.counter}</span>
          <p>{d.description}</p>
        </article>
      ))}
    </div>
  );
}
export function DeckTrackerModal({ s }: { s: RunState }) {
  const t = getPublicDeckTracker(s);
  const bossStatus = bossLiveStatus(s);
  const monsterEntries = Object.entries(t.remainingMonstersByRank).filter(([, count]) => count > 0);
  const monsterCount = monsterEntries.reduce((sum, [, count]) => sum + count, 0);
  const armedLegalCount = s.player.weapon
    ? monsterEntries.reduce(
        (sum, [rank, count]) => sum + (armedEligibility(s, Number(rank)).legal ? count : 0),
        0,
      )
    : 0;
  const overCapCount = Math.max(0, monsterCount - armedLegalCount);
  const avgRank = monsterCount > 0 ? (t.remainingMonsterThreat / monsterCount).toFixed(1) : '0.0';
  return (
    <div className="stack">
      <h3>Remaining threat · {t.remainingMonsterThreat}</h3>
      <p>
        {t.drawPileCount} draws · {t.discardCount} discarded · {t.totalFloorCards} cards on this floor
      </p>
      <p>
        {monsterCount} monsters
        {s.player.weapon
          ? ` (${armedLegalCount} armed-legal · ${overCapCount} over cap · avg ${avgRank})`
          : monsterCount > 0
            ? ` (avg ${avgRank})`
            : ''}{' '}
        · {t.remainingWeaponCount} weapons · {t.remainingPotionCount} potions
      </p>
      <small>Counts include the current room. {t.roomConcealedCount ? 'One card is concealed.' : ''}</small>
      {s.player.weapon && (
        <small className="gold">
          Weapon cap {s.player.weapon.cap === null ? 'Any' : capSign(s) + ' ' + s.player.weapon.cap} — highlighted
          monster ranks are armed-legal
          {s.room &&
          !s.room.quicksilverHiltUsed &&
          s.relics.some((r) => r.definitionId === 'quicksilver-hilt') &&
          ordinaryLimit(s) < 14
            ? ' (+' + Math.min(2, 14 - ordinaryLimit(s)) + ' Quicksilver Hilt ready this room)'
            : ''}
          .
        </small>
      )}
      {!!t.topRevealedDrawCards.length && (
        <p>Revealed draws · {t.topRevealedDrawCards.map(label).join(' ')}</p>
      )}
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Monsters</th>
            <th>Weapons</th>
            <th>Potions</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 13 }, (_, i) => i + 2).map((n) => {
            const legalMonster =
              !!s.player.weapon && (t.remainingMonstersByRank[n] ?? 0) > 0 && armedEligibility(s, n).legal;
            return (
              <tr key={n} className={legalMonster ? 'cap-legal' : undefined}>
                <th>{n}</th>
                {[t.remainingMonstersByRank, t.remainingWeaponsByRank, t.remainingPotionsByRank].map((r, j) => (
                  <td key={j}>{r[n] ?? '–'}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <h3>Discard pile · {t.discardCount}</h3>
      <p>{t.discardedCards.map(label).join('  ') || 'Empty'}</p>
      <h3>Recent actions (newest first)</h3>
      {s.history.length ? (
        <ol className="trace" reversed>
          {s.history
            .slice(-10)
            .reverse()
            .map((a) => (
              <li key={a.revision}>
                <span>{a.summary}</span>
                <b>
                  {a.hpBefore} → {a.hpAfter} HP
                </b>
              </li>
            ))}
        </ol>
      ) : (
        <small>No actions taken yet.</small>
      )}
      {t.activeBossId && (
        <>
          <BossInfo id={t.activeBossId} run={s} />
          {bossStatus && (
            <p className={bossStatus.urgent ? 'danger' : 'muted'}>Curse · {bossStatus.text}</p>
          )}
        </>
      )}
      <RelicList s={s} />
    </div>
  );
}
