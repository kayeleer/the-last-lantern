import { useState } from 'react';
import { CardFace, Lantern, RelicIcon, WeaponEmblem } from '../../art';
import { ACHIEVEMENTS, CHALLENGE_BY_ID, CLASSES, CLASS_BY_ID, RELIC_BY_ID, STAKES, STAKE_BY_ID, stakeTier } from '../../content';
import { effectiveWeaponPower, generateShareCode, isDescentMode, type RunState } from '../../engine';
import { gameStore as game } from '../../store/gameStore';
import { useMeta } from '../../store/metaStore';
import { useSettings } from '../../store/settingsStore';
import { capSign, modeName, Page, Trace } from '../common';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { buildChallengeUrl } from '../shareUrl';

export function EndScreen({ s }: { s: RunState }) {
  const { profile: p, previousProfile: prev } = useMeta();
  const { cosmetics, reducedMotion, animationSpeed } = useSettings();
  const [copy, setCopy] = useState('Copy seed');
  const [summaryCopy, setSummaryCopy] = useState('Copy summary');
  const [linkCopy, setLinkCopy] = useState('Copy Challenge Link');
  const win = s.outcome === 'victory',
    recap = s.defeatRecap,
    t = s.stats;
  const noRoll = reducedMotion || animationSpeed === 'instant';
  const earned = prev ? p.totalEmbersEarned - prev.totalEmbersEarned : 0;
  const shownScore = useAnimatedNumber(s.score, { durationMs: 460, fromInitial: 0, disabled: noRoll });
  const shownEmbers = useAnimatedNumber(earned, { durationMs: 460, fromInitial: 0, disabled: noRoll });
  const hero = s.player.classId ? CLASS_BY_ID[s.player.classId] : null;
  const descent = isDescentMode(s.mode);
  const canEnterEndless = win && s.mode === 'descent' && !s.isEndless;
  const challenge = s.challengeId ? CHALLENGE_BY_ID[s.challengeId] : null;
  const shareText = [
    'THE LAST LANTERN',
    modeName(s) + (win ? ' Victory' : ' Defeat'),
    hero ? hero.name + ' · ' + STAKE_BY_ID[s.stake].name : null,
    'Score ' + s.score,
    s.isEndless ? 'Floor ' + s.floor : 'Floor ' + s.floor + '/' + s.totalFloors,
    'Streak ×' + s.streak.maxCountThisRun,
    'Seed ' + s.seed,
  ]
    .filter(Boolean)
    .join(' · ');
  const challengeUrl = buildChallengeUrl({
    mode: s.mode,
    seed: s.seed,
    classId: s.player.classId,
    stake: s.stake,
    challengeId: s.challengeId,
  });
  const prevStakeTier = prev
    ? Math.max(
        prev.descentWins > 0 ? 1 : 0,
        ...Object.values(prev.highestStakeByClass).map((st) => (st ? stakeTier(st) : 0)),
      )
    : 0;
  const nextStakeTier = Math.max(
    p.descentWins > 0 ? 1 : 0,
    ...Object.values(p.highestStakeByClass).map((st) => (st ? stakeTier(st) : 0)),
  );
  const unlocked = prev
    ? [
        ...CLASSES.filter(
          (c) => !prev.unlockedClasses.includes(c.id) && p.unlockedClasses.includes(c.id),
        ).map((c) => 'Class · ' + c.name),
        ...ACHIEVEMENTS.filter((a) => !prev.achievements.includes(a.id) && p.achievements.includes(a.id)).map(
          (a) => 'Achievement · ' + a.name,
        ),
        ...CLASSES.filter((c) => !prev.masteryBadges.includes(c.id) && p.masteryBadges.includes(c.id)).map(
          (c) => c.name + ' mastery',
        ),
        ...STAKES.filter(
          (st) => st.tier > 1 && prevStakeTier < st.tier - 1 && nextStakeTier >= st.tier - 1,
        ).map((st) => 'Stake · ' + st.name),
      ]
    : [];
  function newRun() {
    game.startRun({
      mode: s.mode === 'daily-classic' ? 'classic' : s.mode === 'daily-descent' ? 'descent' : s.mode,
      seed: generateShareCode(),
      classId: s.player.classId ?? undefined,
      challengeId: s.challengeId ?? undefined,
      stake: s.stake,
    });
  }
  return (
    <Page test="end-screen">
      <section className="result">
        <Lantern
          hp={s.player.hp}
          maxHp={s.player.maxHp}
          frameId={cosmetics.lanternFrameId}
          tier={win ? 'radiant' : 'none'}
        />
        <div>
          <small>
            {modeName(s)} · Floor {s.floor}
          </small>
          <h1>{win ? 'Victory' : 'Defeat'}</h1>
          <h2 className="gold">
            {shownScore} points · +{shownEmbers} Embers
          </h2>
        </div>
      </section>
      <div className="row end-actions">
        {canEnterEndless && (
          <button
            className="btn primary"
            data-testid="btn-enter-endless"
            onClick={game.enterEndless}
          >
            Continue into Endless (Floor 6)
          </button>
        )}
        <button
          className={canEnterEndless ? 'btn' : 'btn primary'}
          data-testid="btn-restart-seed"
          onClick={game.restartSameSeed}
        >
          Try Again (Same Seed)
        </button>
        <button className="btn" onClick={newRun}>
          New Run
        </button>
        <button className="btn" onClick={game.home}>
          Main Menu
        </button>
      </div>
      <div className="row">
        Seed <code>{s.seed}</code>
        <button
          className="btn"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(s.seed);
              setCopy('Copied');
            } catch {
              setCopy('Select seed to copy');
            }
          }}
        >
          {copy}
        </button>
        <button
          className="btn"
          data-testid="btn-copy-summary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(shareText);
              setSummaryCopy('Summary copied');
            } catch {
              setSummaryCopy('Copy unavailable');
            }
          }}
        >
          {summaryCopy}
        </button>
        <button
          className="btn"
          data-testid="btn-copy-link"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(challengeUrl);
              setLinkCopy('Link copied');
            } catch {
              setLinkCopy('Copy unavailable');
            }
          }}
        >
          {linkCopy}
        </button>
      </div>
      {(hero || s.relics.length > 0 || s.player.weapon) && (
        <section className="panel stack">
          <h2>Final build</h2>
          <div className="build-recap">
            {s.player.weapon && (
              <span className="build-chip">
                <WeaponEmblem rank={s.player.weapon.basePower} />
                Power {effectiveWeaponPower(s, s.player.weapon)} ·{' '}
                {s.player.weapon.cap === null ? 'Any' : capSign(s) + ' ' + s.player.weapon.cap} ·{' '}
                {s.player.weapon.slainMonsters.length} slain
              </span>
            )}
            {hero && (
              <span className="build-chip">
                <RelicIcon relicId={hero.keepsakeId} />
                {hero.keepsakeName}
              </span>
            )}
            {s.relics.map((r) => (
              <span className="build-chip" key={r.id}>
                <RelicIcon relicId={r.definitionId} />
                {RELIC_BY_ID[r.definitionId].name}
              </span>
            ))}
          </div>
        </section>
      )}
      <section className="panel stack">
        <h2>Score breakdown</h2>
        {descent ? (
          <>
            <p>
              {t.floorScores.length > 0
                ? t.floorScores.map((score, i) => 'Floor ' + (i + 1) + ' · ' + score).join(' / ')
                : ''}
              {!win &&
                (t.floorScores.length > 0 ? ' · ' : '') +
                  'Final floor ' +
                  (t.totalScore - t.floorScores.reduce((a, b) => a + b, 0))}
            </p>
            <p>
              {t.totalScore} base × {STAKE_BY_ID[s.stake].scoreMultiplier.toFixed(2)} {STAKE_BY_ID[s.stake].name}
              {challenge ? ' × ' + challenge.scoreMultiplier.toFixed(2) + ' ' + challenge.name : ''} = {s.score}
            </p>
          </>
        ) : (
          <p>
            {win
              ? s.player.hp + ' HP + ' + (s.score - s.player.hp) + ' final potion bonus'
              : '−' + (recap?.remainingMonsterThreat ?? 0) + ' remaining monster threat'}{' '}
            = {s.score}
          </p>
        )}
        <p>
          {t.roomsCleared} rooms · {t.monstersDefeated} monsters · {t.cleanKills} clean kills ·{' '}
          {t.actualHpRestored} HP restored
        </p>
        {unlocked.map((x) => (
          <strong key={x} className="gold">
            Unlocked · {x}
          </strong>
        ))}
      </section>
      {recap && (
        <section className="panel stack">
          <h2>Death recap</h2>
          <div className="row">
            {recap.lethalCardId && (
              <div className="thumb">
                <CardFace card={s.cards[recap.lethalCardId]} />
              </div>
            )}
            <div className="stack">
              <h3>
                {recap.lethalCardLabel} · {recap.lethalMethod}
              </h3>
              <p>
                {recap.incomingDamage} incoming damage against {recap.hpBefore} HP and {recap.guardBefore}{' '}
                guard
              </p>
              <p>
                Threat remaining · Room {recap.remainingRoomThreat} · Deck {recap.remainingDeckThreat}
              </p>
            </div>
          </div>
          {recap.survivalAlternative && <p className="heal">A way out · {recap.survivalAlternative}</p>}
          <Trace steps={recap.breakdown} />
          <h3>Last actions</h3>
          <ol className="trace">
            {recap.lastActions.map((a) => (
              <li key={a.revision}>
                <span>{a.summary}</span>
                <b>
                  {a.hpBefore} → {a.hpAfter} HP
                </b>
              </li>
            ))}
          </ol>
        </section>
      )}
    </Page>
  );
}
