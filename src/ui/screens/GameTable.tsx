import { useEffect, useRef } from 'react';
import { BossSigil } from '../../art';
import { audioEngine } from '../../audio';
import { BOSS_BY_ID } from '../../content';
import { endlessDamageBonus, getPublicDeckTracker, isDescentMode, type RunState } from '../../engine';
import { ParticleCanvas, type ParticleCanvasHandle } from '../../fx';
import { gameStore as game } from '../../store/gameStore';
import { presentationStore, useDisplay } from '../../store/presentationStore';
import { useSettings } from '../../store/settingsStore';
import { Backdrop, bossLiveStatus, modeName, Utilities } from '../common';
import { HeroRail } from '../table/WeaponRack';
import { Room } from '../table/Room';
import { DeckRail } from '../table/DeckRail';
import { ActionTray } from '../table/ActionTray';

export function GameTable({ s }: { s: RunState }) {
  const { streak, shakeClass, cardGhosts, banner, damageFlash } = useDisplay();
  const settings = useSettings(),
    particleRef = useRef<ParticleCanvasHandle>(null);
  const r = s.room!,
    tracker = getPublicDeckTracker(s);
  const boss = s.activeBossId && BOSS_BY_ID[s.activeBossId];
  const bossStatus = boss ? bossLiveStatus(s) : null;
  const room = r.committedRoomNumber + Number(!r.committed);
  useEffect(
    () =>
      presentationStore.onBurst((kind, origin, count) => {
        if (origin) {
          particleRef.current?.spawnBurst(kind, origin.x, origin.y, count);
          return;
        }
        const rect = document
          .querySelector(kind === 'stars' ? '.streak' : kind === 'ash' ? '.rack' : '.life')
          ?.getBoundingClientRect();
        if (rect) {
          particleRef.current?.spawnBurst(kind, rect.x + rect.width / 2, rect.y + rect.height / 2, count);
        }
      }),
    [],
  );
  useEffect(() => {
    const lowHp = Math.ceil(s.player.maxHp * 0.4);
    if (s.player.hp > lowHp || !settings.heartbeatEnabled) return;
    const timer = setInterval(() => {
      if (!document.hidden) audioEngine.sfx.playHeartbeat();
    }, 1500);
    return () => clearInterval(timer);
  }, [s.player.hp, s.player.maxHp, settings.heartbeatEnabled]);
  return (
    <main
      className="game-shell"
      data-testid="game-table"
      data-low-hp={s.player.hp <= Math.ceil(s.player.maxHp * 0.3) ? 'true' : undefined}
    >
      <Backdrop />
      <ParticleCanvas
        ref={particleRef}
        reducedMotion={settings.reducedMotion}
        disableParticles={settings.disableParticles}
      />
      <div
        className={'damage-vignette' + (damageFlash ? ' is-' + damageFlash : '')}
        aria-hidden="true"
      />
      <div className="ghost-layer" aria-hidden="true">
        {cardGhosts.map((g) => (
          <div
            key={g.id}
            className={'card-ghost ghost-' + g.kind + ' tone-' + g.tone}
            style={{
              left: g.rect.x,
              top: g.rect.y,
              width: g.rect.width,
              height: g.rect.height,
            }}
          >
            {g.kind === 'slash-armed' && (
              <svg className="ghost-slash" viewBox="0 0 100 140" preserveAspectRatio="none">
                <path d="M12 122 L88 18" />
                <path d="M22 128 L92 34" className="secondary" />
              </svg>
            )}
            {(g.kind === 'slash-bare' || g.kind === 'equip' || g.kind === 'potion') && (
              <span className="ghost-ring" />
            )}
            <span className="ghost-badge">{g.badge}</span>
          </div>
        ))}
      </div>
      {banner && (
        <div key={banner.id} className={'stage-banner tone-' + banner.tone} aria-hidden="true">
          <strong>{banner.title}</strong>
          <span>{banner.subtitle}</span>
        </div>
      )}
      <header className="game-header">
        <div className="mode">
          <div className="mode-title">
            <strong>
              {modeName(s)}{' '}
              {isDescentMode(s.mode) &&
                (s.isEndless ? '· Floor ' + s.floor : '· ' + s.floor + '/' + s.totalFloors)}
            </strong>
            {s.isEndless && endlessDamageBonus(s) > 0 && (
              <span className="status-badge is-loss" title="Endless Depth bonus monster damage">
                +{endlessDamageBonus(s)} dmg
              </span>
            )}
          </div>
          {isDescentMode(s.mode) && !s.isEndless && (
            <span className="floor-pips" aria-hidden="true">
              {Array.from({ length: s.totalFloors }, (_, i) => {
                const n = i + 1;
                const state = n < s.floor ? 'done' : n === s.floor ? 'active' : 'upcoming';
                return <i key={n} className={'floor-pip ' + state} />;
              })}
            </span>
          )}
          {boss && (
            <button
              className="boss-link"
              title={boss.name + (bossStatus ? ' · ' + bossStatus.text : '')}
              onClick={() => game.overlay('boss')}
            >
              <BossSigil bossId={boss.id} />
              <span className="boss-link-name">{boss.name}</span>
              {bossStatus && (
                <span className={'boss-counter' + (bossStatus.urgent ? ' is-urgent' : '')}>
                  {bossStatus.short}
                </span>
              )}
            </button>
          )}
        </div>
        <div className="progress">
          {r.isTerminalRoom ? (
            'Terminal Room'
          ) : (
            <>
              Room {room} · Resolve {r.requiredResolutions - r.resolvedInRoom} more
            </>
          )}
        </div>
        <span
          className="streak"
          data-tier={streak.tier}
          title="Lantern Streak · consecutive clean kills"
        >
          {streak.count ? streak.tier + ' ×' + streak.count : 'Streak · 0'}
        </span>
        <Utilities table />
      </header>
      <div className={'game-arena ' + shakeClass}>
        <HeroRail s={s} tracker={tracker} />
        <Room s={s} />
        <DeckRail s={s} tracker={tracker} />
      </div>
      <ActionTray s={s} />
    </main>
  );
}
