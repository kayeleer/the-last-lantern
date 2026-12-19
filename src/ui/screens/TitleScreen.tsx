import { useEffect, useState } from 'react';
import { CardFace, ClassGlyph, Lantern } from '../../art';
import { CARD_BY_ID, CHALLENGES, CHALLENGE_BY_ID, CLASSES, CLASS_BY_ID, STAKES, STAKE_BY_ID, stakeAtLeast, stakeTier } from '../../content';
import {
  dailyDescentClass,
  dailySeed,
  generateShareCode,
  type ChallengeId,
  type ClassId,
  type RunConfig,
  type StakeId,
} from '../../engine';
import { gameStore as game, useGame } from '../../store/gameStore';
import { useMeta } from '../../store/metaStore';
import { settingsStore, useSettings } from '../../store/settingsStore';
import { THEME_LIST } from '../../themes';
import { Icon, modeName, Page, Utilities } from '../common';
import { parseChallengeUrl } from '../shareUrl';

export function TitleScreen() {
  const { profile: p } = useMeta();
  const { cosmetics, themeId } = useSettings();
  const { committedState: active } = useGame();
  const [setup, setSetup] = useState<'descent' | 'classic' | 'challenge' | null>(null);
  const [hero, setHero] = useState<ClassId>('warden');
  const [stake, setStake] = useState<StakeId>('torchlight');
  const [challengeId, setChallengeId] = useState<ChallengeId>('dry-well');
  const [strict, setStrict] = useState(false);
  const [seed, setSeed] = useState('');
  const [replace, setReplace] = useState<RunConfig | null>(null);
  const [shared, setShared] = useState<RunConfig | null>(() =>
    typeof window !== 'undefined' ? parseChallengeUrl(window.location.search) : null,
  );
  function clearShared() {
    setShared(null);
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    }
  }
  const current = active && !active.outcome ? active : null;
  const highestClearedTier = Math.max(
    p.descentWins > 0 ? 1 : 0,
    ...Object.values(p.highestStakeByClass).map((st) => (st ? stakeTier(st) : 0)),
  );
  const stakeLocked = (id: StakeId) => stakeTier(id) > 1 && highestClearedTier < stakeTier(id) - 1;
  const [today, setToday] = useState(() => dailySeed());
  useEffect(() => {
    const tick = setInterval(() => setToday(dailySeed()), 15000);
    return () => clearInterval(tick);
  }, []);
  const daily = p.dailyClassicResults[today];
  const dailyReserved = !daily && game.isDailyReserved(today);
  const dailyDescent = p.dailyDescentResults[today];
  const dailyDescentReserved = !dailyDescent && game.isDailyDescentReserved(today);
  const dailyHero = dailyDescentClass(today);
  const progress = {
    warden: '',
    pugilist: p.barehandedKillsLifetime + '/8 kills',
    apothecary: p.hpRestoredLifetime + '/40 HP',
    cutpurse: p.roomsAvoidedLifetime + '/5 avoids',
    hexblade: p.discoveredEnchantments.length + '/2 enchants',
    gambler: p.descentWins > 0 ? 'Unlocked' : '25g peak or Win',
  };
  function start(config: RunConfig) {
    if (current) setReplace(config);
    else game.startRun(config);
  }
  const custom = () => seed.trim() || generateShareCode();
  const options = (id: 'descent' | 'classic' | 'challenge') => {
    const label =
      id === 'descent'
        ? 'Choose class, stake and seed'
        : id === 'challenge'
          ? 'Choose challenge, class and seed'
          : 'Classic Strict and seed';
    return (
      <button
        className="configure"
        data-testid={'setup-' + id}
        aria-expanded={setup === id}
        aria-label={label}
        title={label}
        onClick={() => setSetup(setup === id ? null : id)}
      >
        <Icon name="down" />
      </button>
    );
  };
  const seedField = (
    <label className="row">
      Seed{' '}
      <input
        data-testid="seed-input"
        value={seed}
        maxLength={80}
        placeholder="Random"
        onChange={(e) => setSeed(e.target.value)}
      />
    </label>
  );
  return (
    <Page test="title-screen">
      <header className="between mast">
        <div className="tools">
          <button className="tool" aria-label="Compendium" onClick={() => game.overlay('compendium')}>
            <Icon name="compendium" />
            <span>Compendium</span>
          </button>
          <button
            className="tool gold"
            aria-label={'Cosmetics Workshop · ' + p.embers + ' Embers'}
            onClick={() => game.overlay('cosmetics')}
          >
            <Icon name="cosmetics" />
            <span>Workshop</span> {p.embers}
          </button>
        </div>
        <Utilities menu />
      </header>
      <div className="title-layout">
        <section className="frontispiece">
          <div className="still-life" aria-hidden="true">
            <div className="halo" />
            {['clubs-13', 'diamonds-7', 'hearts-5', 'spades-14'].map((id, i) => (
              <div className={'prop prop-' + i} key={id}>
                <CardFace card={CARD_BY_ID[id]} uid={'title' + i} />
              </div>
            ))}
            <Lantern hp={20} frameId={cosmetics.lanternFrameId} className="title-lamp" />
          </div>
          <h1>
            <span>THE LAST</span> LANTERN
          </h1>
          <p>Four cards on the table. Twenty points of life.</p>
          <div className="quick-themes" role="group" aria-label="Quick theme switcher">
            {THEME_LIST.map((t) => (
              <button
                key={t.id}
                type="button"
                className="quick-theme"
                data-testid={'quick-theme-' + t.id}
                aria-pressed={t.id === themeId}
                aria-label={t.name + ' theme'}
                title={t.name}
                onClick={() => settingsStore.update({ themeId: t.id })}
              >
                <span className="dot" style={{ background: t.tokens.gold }} />
                <span>{t.name.split(' ')[0]}</span>
              </button>
            ))}
          </div>
          {p.totalRuns > 0 && (
            <p className="career-strip">
              {p.totalRuns} runs · {p.classicWins + p.descentWins} wins
              {p.descentBestScore !== null ? ' · Best Descent ' + p.descentBestScore : ''}
              {p.endlessBestFloor > 0 ? ' · Endless F' + p.endlessBestFloor : ''}
              {p.completedChallenges.length > 0 ? ' · Challenges ' + p.completedChallenges.length + '/4' : ''}
              {p.classicBestOfficial !== null ? ' · Best Classic ' + p.classicBestOfficial : ''}
            </p>
          )}
        </section>
        <section className="launch stack" aria-label="Start a run">
          {shared && (
            <div className="panel stack shared-banner" data-testid="shared-challenge-banner">
              <strong className="gold">Shared Challenge · {shared.seed}</strong>
              <small>
                {shared.mode === 'challenge' && shared.challengeId
                  ? CHALLENGE_BY_ID[shared.challengeId].name
                  : shared.mode === 'classic-strict'
                    ? 'Classic Strict'
                    : shared.mode === 'classic'
                      ? 'Classic'
                      : 'Descent'}
                {shared.classId ? ' · ' + CLASS_BY_ID[shared.classId].name : ''}
                {shared.mode === 'descent' && shared.stake
                  ? ' · ' + STAKE_BY_ID[shared.stake].name
                  : ''}
              </small>
              <div className="row">
                <button
                  type="button"
                  className="btn primary"
                  data-testid="btn-play-shared"
                  onClick={() => {
                    const cfg = shared;
                    clearShared();
                    start(cfg);
                  }}
                >
                  Play Shared Seed
                </button>
                <button type="button" className="btn" onClick={clearShared}>
                  Dismiss
                </button>
              </div>
            </div>
          )}
          {current && (
            <button className="btn primary" data-testid="btn-resume" onClick={game.resume}>
              Resume Run · {modeName(current)} · {current.player.hp} HP
            </button>
          )}
          {replace ? (
            <div className="panel stack" role="alert">
              <h2>Replace your current run?</h2>
              <p>
                Starting over will replace the saved checkpoint.
                {(current?.mode === 'daily-classic' || current?.mode === 'daily-descent') &&
                  ' Abandoning this Daily run forfeits the ranked attempt.'}
              </p>
              <button className="btn danger" onClick={() => game.startRun(replace)}>
                Start new run
              </button>
              <button className="btn" onClick={() => setReplace(null)}>
                Cancel
              </button>
            </div>
          ) : (
            <>
              <div className={'launch-row ' + (!current ? 'featured' : '')}>
                <button
                  data-testid="btn-play-descent"
                  onClick={() => start({ mode: 'descent', classId: hero, stake, seed: custom() })}
                >
                  <Icon name="descent" />
                  <span>
                    Play Descent
                    <small>
                      {CLASS_BY_ID[hero].name} · {STAKE_BY_ID[stake].name} · 5 floors
                    </small>
                  </span>
                </button>
                {options('descent')}
              </div>
              {setup === 'descent' && (
                <section className="setup stack">
                  <div className="classes">
                    {CLASSES.map((c) => {
                      const locked = !p.unlockedClasses.includes(c.id);
                      return (
                        <button
                          className="btn"
                          key={c.id}
                          data-testid={'class-' + c.id}
                          disabled={locked}
                          aria-pressed={hero === c.id}
                          title={[
                            c.description,
                            c.keepsakeName,
                            c.keepsakeDescription,
                            c.unlockRequirement,
                          ].join(' ')}
                          onClick={() => setHero(c.id)}
                        >
                          <ClassGlyph classId={c.id} />
                          {c.name}
                          {p.highestStakeByClass[c.id] && (
                            <span
                              className="stake-seal"
                              style={{ background: STAKE_BY_ID[p.highestStakeByClass[c.id]!].color }}
                              title={'Highest clear: ' + STAKE_BY_ID[p.highestStakeByClass[c.id]!].name}
                            />
                          )}
                          {locked && <small>{progress[c.id]}</small>}
                        </button>
                      );
                    })}
                  </div>
                  <p>
                    {CLASS_BY_ID[hero].entryHp - (stakeAtLeast(stake, 'blood-moon') ? 2 : 0)} HP ·{' '}
                    {CLASS_BY_ID[hero].weaponName ?? 'Barehanded'} {CLASS_BY_ID[hero].weaponPower}
                    <br />
                    {CLASS_BY_ID[hero].description} <b>{CLASS_BY_ID[hero].keepsakeName}</b> ·{' '}
                    {CLASS_BY_ID[hero].keepsakeDescription}
                  </p>
                  {p.unlockedClasses.length < CLASSES.length && (
                    <details>
                      <summary>Locked classes &amp; keepsakes</summary>
                      {CLASSES.filter((c) => !p.unlockedClasses.includes(c.id)).map((c) => (
                        <p key={c.id}>
                          <b>{c.name}</b> · {c.unlockRequirement} {c.description} <b>{c.keepsakeName}</b> ·{' '}
                          {c.keepsakeDescription}
                        </p>
                      ))}
                    </details>
                  )}
                  <div className="stakes-row" role="group" aria-label="Lantern Stakes">
                    {STAKES.map((st) => {
                      const locked = stakeLocked(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          className="btn stake-btn"
                          data-testid={'stake-' + st.id}
                          disabled={locked}
                          aria-pressed={stake === st.id}
                          title={st.description + ' (×' + st.scoreMultiplier.toFixed(2) + ' score)'}
                          onClick={() => setStake(st.id)}
                        >
                          <span className="stake-seal" style={{ background: st.color }} />
                          <strong>{st.name}</strong>
                          <small>×{st.scoreMultiplier.toFixed(2)}</small>
                        </button>
                      );
                    })}
                  </div>
                  <small>
                    {STAKE_BY_ID[stake].shortRule} · {STAKE_BY_ID[stake].description}
                    {highestClearedTier === 0 ? ' Win Descent to climb stakes.' : ''}
                  </small>
                  {seedField}
                </section>
              )}
              <div className="launch-row">
                <button
                  data-testid="btn-play-classic"
                  onClick={() => start({ mode: strict ? 'classic-strict' : 'classic', seed: custom() })}
                >
                  <Icon name="classic" />
                  <span>
                    Classic Scoundrel<small>44 cards · {strict ? 'Strict cap <' : 'Standard cap ≤'}</small>
                  </span>
                </button>
                {options('classic')}
              </div>
              {setup === 'classic' && (
                <section className="setup stack">
                  <label>
                    <input type="checkbox" checked={strict} onChange={(e) => setStrict(e.target.checked)} />{' '}
                    Classic Strict (&lt;)
                  </label>
                  {seedField}
                </section>
              )}
              <div className="launch-row">
                <button
                  data-testid="btn-play-challenge"
                  onClick={() =>
                    start({
                      mode: 'challenge',
                      challengeId,
                      classId: hero,
                      stake: 'torchlight',
                      seed: custom(),
                    })
                  }
                >
                  <Icon name="cosmetics" />
                  <span>
                    Challenge Runs
                    <small>
                      {CHALLENGE_BY_ID[challengeId].name} · ×
                      {CHALLENGE_BY_ID[challengeId].scoreMultiplier.toFixed(2)} ·{' '}
                      {p.completedChallenges.length}/4 cleared
                    </small>
                  </span>
                </button>
                {options('challenge')}
              </div>
              {setup === 'challenge' && (
                <section className="setup stack">
                  <div className="challenge-list">
                    {CHALLENGES.map((ch) => {
                      const done = p.completedChallenges.includes(ch.id);
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          className="btn challenge-card"
                          data-testid={'challenge-' + ch.id}
                          aria-pressed={challengeId === ch.id}
                          onClick={() => setChallengeId(ch.id)}
                        >
                          <strong>
                            {ch.name} {done ? '✓' : ''}
                          </strong>
                          <small>{ch.shortRule}</small>
                          <small className="gold">×{ch.scoreMultiplier.toFixed(2)} score</small>
                        </button>
                      );
                    })}
                  </div>
                  <p>{CHALLENGE_BY_ID[challengeId].description}</p>
                  <div className="classes">
                    {CLASSES.map((c) => {
                      const locked = !p.unlockedClasses.includes(c.id);
                      return (
                        <button
                          className="btn"
                          key={c.id}
                          disabled={locked}
                          aria-pressed={hero === c.id}
                          onClick={() => setHero(c.id)}
                        >
                          <ClassGlyph classId={c.id} />
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                  {seedField}
                </section>
              )}
              <div className="daily-pair">
                <div className="launch-row daily-compact">
                  <button
                    data-testid="btn-play-daily-descent"
                    onClick={() => start({ mode: 'daily-descent', seed: today })}
                  >
                    <Icon name="daily" />
                    <span>
                      Daily Descent
                      <small>
                        {CLASS_BY_ID[dailyHero].name}
                        {dailyDescent
                          ? ' · ' + dailyDescent.score + ' pts'
                          : dailyDescentReserved
                            ? ' · Used'
                            : ' · Ranked'}
                      </small>
                    </span>
                  </button>
                </div>
                <div className="launch-row daily-compact">
                  <button
                    data-testid="btn-play-daily"
                    onClick={() => start({ mode: 'daily-classic', seed: today })}
                  >
                    <Icon name="daily" />
                    <span>
                      Daily Classic
                      <small>
                        {today.slice(5)}
                        {daily
                          ? ' · ' + daily.score + ' pts'
                          : dailyReserved
                            ? ' · Used'
                            : ' · Ranked'}
                      </small>
                    </span>
                  </button>
                </div>
              </div>
              <button
                className="tutorial-link"
                data-testid="btn-play-tutorial"
                onClick={() => start({ mode: 'classic', seed: 'TUTORIAL', tutorial: true })}
              >
                <Icon name="tutorial" /> Interactive Tutorial <Icon name="next" />
              </button>
            </>
          )}
        </section>
      </div>
      <footer className="title-footer">
        A solo card game inspired by Scoundrel · Zach Gage &amp; Kurt Bieg
      </footer>
    </Page>
  );
}
