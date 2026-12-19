import { useEffect, useRef, useState } from 'react';
import { BossSigil, ClassGlyph, ConsumableIcon, RelicIcon } from '../../art';
import { ACHIEVEMENTS, BOSSES, CHALLENGES, CHALLENGE_BY_ID, CLASSES, CLASS_BY_ID, CONSUMABLES, RELICS, SERVICES, STAKE_BY_ID } from '../../content';
import { isDescentMode, type RunConfig, type RunHistoryRecord } from '../../engine';
import { gameStore as game, useGame } from '../../store/gameStore';
import { useMeta } from '../../store/metaStore';
import { buildChallengeUrl } from '../shareUrl';

const modeLabels = {
  classic: 'Classic',
  'classic-strict': 'Classic Strict',
  'daily-classic': 'Daily Classic',
  descent: 'Descent',
  'daily-descent': 'Daily Descent',
  challenge: 'Challenge',
} as const;
function formatDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}
function replayConfig(r: RunHistoryRecord): RunConfig {
  const safeClass = r.classId && Object.hasOwn(CLASS_BY_ID, r.classId) ? r.classId : undefined;
  const descent = isDescentMode(r.mode);
  return {
    mode:
      r.mode === 'daily-classic' ? 'classic' : r.mode === 'daily-descent' ? 'descent' : r.mode,
    seed: r.seed,
    classId: descent ? (safeClass ?? 'warden') : undefined,
    challengeId: r.mode === 'challenge' && r.challengeId ? r.challengeId : undefined,
    stake: r.stake,
  };
}
export function CompendiumModal() {
  const { profile: p, history } = useMeta();
  const { committedState } = useGame();
  const [tab, change] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingReplay, setPendingReplay] = useState<{ cfg: RunConfig; fromDaily: boolean } | null>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const activeRun = committedState && !committedState.outcome ? committedState : null;
  useEffect(() => {
    if (pendingReplay && alertRef.current) {
      alertRef.current.scrollIntoView({ block: 'nearest' });
      alertRef.current.focus({ preventScroll: true });
    }
  }, [pendingReplay]);
  const lists = [
    RELICS.map((x) => ({
      ...x,
      description: x.description + ' ' + x.tooltip,
      seen: p.discoveredRelics.includes(x.id),
      icon: <RelicIcon relicId={x.id} />,
    })),
    BOSSES.map((x) => ({
      ...x,
      description: x.description + ' ' + x.example + ' ' + x.counterplay,
      seen: p.defeatedBosses.includes(x.id),
      icon: <BossSigil bossId={x.id} />,
    })),
    CONSUMABLES.map((x) => ({
      ...x,
      seen: p.discoveredConsumables.includes(x.id),
      icon: <ConsumableIcon consumableId={x.id} />,
    })),
    SERVICES.map((x) => ({
      ...x,
      seen: x.id === 'banish' ? true : p.discoveredEnchantments.includes(x.id),
      icon: '♦',
    })),
    ACHIEVEMENTS.map((x) => ({ ...x, seen: p.achievements.includes(x.id), icon: '✧' })),
  ];
  const currentList = tab < 5 ? lists[tab] : null;
  const seenCount = currentList ? currentList.filter((x) => x.seen).length : 0;
  const pct = currentList && currentList.length ? Math.round((seenCount / currentList.length) * 100) : 0;
  function requestReplay(r: RunHistoryRecord) {
    const cfg = replayConfig(r);
    if (activeRun) {
      setPendingReplay({ cfg, fromDaily: r.mode === 'daily-classic' || r.mode === 'daily-descent' });
    } else game.startRun(cfg);
  }
  return (
    <div className="stack">
      <p>
        {p.totalRuns} runs · {p.classicWins} Classic wins · {p.descentWins} Descent wins · Best streak{' '}
        {p.classicBestStreak} · Challenges {p.completedChallenges.length}/4
        {p.endlessBestFloor > 0 ? ' · Endless Best F' + p.endlessBestFloor : ''}
      </p>
      <div className="row">
        {['Relics', 'Bosses', 'Consumables', 'Services', 'Achievements'].map((name, i) => {
          const found = lists[i].filter((x) => x.seen).length;
          return (
            <button
              className="btn"
              key={name}
              data-testid={'compendium-tab-' + name.toLowerCase()}
              aria-pressed={i === tab}
              onClick={() => {
                change(i);
                setPendingReplay(null);
              }}
            >
              {name} · {found}/{lists[i].length}
            </button>
          );
        })}
        <button
          className="btn"
          data-testid="compendium-tab-runs"
          aria-pressed={tab === 5}
          onClick={() => {
            change(5);
            setPendingReplay(null);
          }}
        >
          Runs · {history.length}
        </button>
        <button
          className="btn"
          data-testid="compendium-tab-records"
          aria-pressed={tab === 6}
          onClick={() => {
            change(6);
            setPendingReplay(null);
          }}
        >
          Records
        </button>
      </div>
      {currentList ? (
        <>
          <div className="progress-wrap" aria-label={'Discovery progress ' + seenCount + ' of ' + currentList.length}>
            <div className="between">
              <small>
                {seenCount}/{currentList.length} discovered
              </small>
              <small className="gold">{pct}%</small>
            </div>
            <div className="progress-bar">
              <div style={{ width: pct + '%' }} />
            </div>
          </div>
          <div className="catalog">
            {currentList.map((x) => (
              <article className="panel stack" key={x.id}>
                <h3 className="row">
                  {x.icon} {x.name}
                </h3>
                <small className={x.seen ? 'gold' : ''}>
                  {x.id === 'banish'
                    ? 'Available'
                    : x.seen
                      ? ['Discovered', 'Defeated', 'Discovered', 'Discovered', 'Unlocked'][tab]
                      : tab === 4
                        ? 'Locked'
                        : 'Undiscovered'}
                </small>
                <p>{x.description}</p>
              </article>
            ))}
          </div>
        </>
      ) : tab === 6 ? (
        <div className="stack records-grid" data-testid="records-panel">
          <section className="panel stack">
            <h3>Career Highlights</h3>
            <p>
              Classic Best: <b>{p.classicBestOfficial ?? '—'}</b> · Strict Best:{' '}
              <b>{p.classicBestStrict ?? '—'}</b> · Descent Best: <b>{p.descentBestScore ?? '—'}</b> ·
              Blood Moon+ Wins: <b>{p.bloodMoonWins}</b>
            </p>
            <p>
              Endless Best: <b>{p.endlessBestFloor > 0 ? 'F' + p.endlessBestFloor : '—'}</b> (
              {p.endlessBestScore ?? '—'} pts) · Daily Classic:{' '}
              <b>{Object.keys(p.dailyClassicResults).length}</b> · Daily Descent:{' '}
              <b>{Object.keys(p.dailyDescentResults).length}</b>
            </p>
          </section>
          <section className="panel stack">
            <h3>Class Personal Bests</h3>
            <table>
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Stake Seal</th>
                  <th>Mastery</th>
                  <th>Best Score</th>
                </tr>
              </thead>
              <tbody>
                {CLASSES.map((c) => {
                  const stakeId = p.highestStakeByClass[c.id];
                  const hasMastery = p.masteryBadges.includes(c.id);
                  return (
                    <tr key={c.id}>
                      <th>
                        <span className="row" style={{ gap: 6, justifyContent: 'center' }}>
                          <ClassGlyph classId={c.id} /> {c.name}
                        </span>
                      </th>
                      <td>
                        {stakeId ? (
                          <span className="row" style={{ gap: 4, justifyContent: 'center' }}>
                            <span
                              className="stake-seal"
                              style={{ background: STAKE_BY_ID[stakeId].color }}
                            />
                            {STAKE_BY_ID[stakeId].name}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>{hasMastery ? '★' : '—'}</td>
                      <td>{p.bestScoreByClass[c.id] ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <section className="panel stack">
            <h3>Challenge Records</h3>
            <table>
              <thead>
                <tr>
                  <th>Challenge</th>
                  <th>Status</th>
                  <th>Mult</th>
                  <th>Best Score</th>
                </tr>
              </thead>
              <tbody>
                {CHALLENGES.map((ch) => (
                  <tr key={ch.id}>
                    <th>{ch.name}</th>
                    <td>{p.completedChallenges.includes(ch.id) ? '✓ Cleared' : 'Open'}</td>
                    <td>×{ch.scoreMultiplier.toFixed(2)}</td>
                    <td>{p.bestScoreByChallenge[ch.id] ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      ) : (
        <div className="stack">
          {pendingReplay && (
            <div className="panel stack" role="alert" tabIndex={-1} ref={alertRef}>
              <h3>Replace your active run?</h3>
              <p>
                Replaying seed <code>{pendingReplay.cfg.seed}</code> will overwrite your saved checkpoint.
                {pendingReplay.fromDaily && ' Replays as unranked.'}
                {(activeRun?.mode === 'daily-classic' || activeRun?.mode === 'daily-descent') &&
                  ' Abandoning this Daily run forfeits the ranked attempt.'}
              </p>
              <div className="row">
                <button
                  className="btn danger"
                  onClick={() => {
                    const cfg = pendingReplay.cfg;
                    setPendingReplay(null);
                    game.startRun(cfg);
                  }}
                >
                  Start Replay
                </button>
                <button className="btn" onClick={() => setPendingReplay(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
          {!history.length ? (
            <p className="muted">Complete a run to record it here.</p>
          ) : (
            history.map((r, idx) => {
              const win = r.outcome === 'victory';
              const hero = r.classId ? CLASS_BY_ID[r.classId]?.name : null;
              const date = formatDate(r.finishedAt);
              return (
                <article className="panel stack history-card" key={r.id}>
                  <div className="between">
                    <span className={'status-badge ' + (win ? 'is-win' : 'is-loss')}>
                      {win ? 'Victory' : 'Defeat'}
                    </span>
                    <strong className="gold">{r.score} pts</strong>
                  </div>
                  <p>
                    <b>
                      {r.isEndless
                        ? 'Endless'
                        : r.mode === 'challenge' && r.challengeId
                          ? CHALLENGE_BY_ID[r.challengeId].name
                          : (modeLabels[r.mode] ?? r.mode)}
                    </b>
                    {hero ? ' · ' + hero : ''}
                    {isDescentMode(r.mode) ? ' · ' + STAKE_BY_ID[r.stake].name : ''}
                    {' · Floor ' + r.floorReached}
                    {date ? ' · ' + date : ''}
                  </p>
                  {!!r.relics.length && (
                    <div className="history-relics" aria-label="Relics">
                      {r.relics.map((rid) => {
                        const rName = RELICS.find((x) => x.id === rid)?.name ?? rid;
                        return (
                          <span key={rid} role="img" aria-label={rName} title={rName}>
                            <RelicIcon relicId={rid} />
                          </span>
                        );
                      })}
                    </div>
                  )}
                  <div className="between">
                    <small>
                      Seed <code>{r.seed}</code>
                      {r.mode === 'daily-classic'
                        ? ' · Replays as Classic'
                        : r.mode === 'daily-descent'
                          ? ' · Replays as Descent'
                          : ''}
                    </small>
                    <div className="row">
                      <button
                        type="button"
                        className="btn"
                        onClick={async () => {
                          const url = buildChallengeUrl({
                            mode: r.mode,
                            seed: r.seed,
                            classId: r.classId,
                            stake: r.stake,
                            challengeId: r.challengeId,
                          });
                          try {
                            await navigator.clipboard.writeText(url);
                            setCopiedId(r.id);
                          } catch {
                            setCopiedId('err-' + r.id);
                          }
                        }}
                      >
                        {copiedId === r.id ? 'Copied!' : 'Copy Link'}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        data-testid={'btn-replay-history-' + idx}
                        onClick={() => requestReplay(r)}
                      >
                        Replay Seed
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
