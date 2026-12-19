import { audioEngine } from '../audio';
import { BOSS_BY_ID, ELITE_BY_ID } from '../content';
import type { GameAction, GameEvent, RunState } from '../engine';
import { FxConductor, type BurstKind, type FxStep } from '../fx';
import { externalStore } from './external';
import { settingsStore } from './settingsStore';

export interface CardOrigin {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export interface FxOriginContext {
  readonly cardRects: Record<string, CardOrigin>;
  readonly targetCardId?: string;
  readonly actionType?: GameAction['type'];
}
export interface CardGhost {
  readonly id: number;
  readonly kind: 'slash-armed' | 'slash-bare' | 'equip' | 'potion' | 'potion-wasted';
  readonly rect: CardOrigin;
  readonly badge: string;
  readonly tone: 'gold' | 'danger' | 'heal' | 'guard' | 'muted';
}
export interface StageBanner {
  readonly id: number;
  readonly title: string;
  readonly subtitle: string;
  readonly tone: 'boss' | 'streak' | 'phoenix';
}

export interface RelicCallout {
  readonly id: number;
  readonly relicId: string;
  readonly text: string;
}

const conductor = new FxConductor();
const sounds = audioEngine.sfx;
type Popup = { id: number; text: string; tone: string };
const stats = (s?: RunState) => ({
  hp: s?.player.hp ?? 20,
  guard: s?.player.guard ?? 0,
  gold: s?.player.gold ?? 0,
  weapon: s?.player.weapon ?? null,
  streak: s?.streak ?? { count: 0, tier: 'none' as const, maxCountThisRun: 0 },
});
const initial = () => ({
  ...stats(),
  popups: [] as Popup[],
  cardGhosts: [] as CardGhost[],
  banner: null as StageBanner | null,
  damageFlash: '' as '' | 'light' | 'heavy',
  rackPulse: false,
  revealedCardId: null as string | null,
  activeRelic: null as string | null,
  relicCallout: null as RelicCallout | null,
  shakeClass: '',
  narration: '',
  revision: 0,
});
const { set, ...store } = externalStore({ displayState: initial() });
type Display = ReturnType<typeof initial>;
function show(patch: Partial<Display>) {
  set({ displayState: { ...store.getSnapshot().displayState, ...patch } });
}
const bursts = new Set<(kind: BurstKind, origin?: { x: number; y: number }, count?: number) => void>();
let timerId = 0;
let rackPulseId = 0;
let shakeId = 0;
let calloutId = 0;
let activeRelicId = 0;
const timers = new Set<ReturnType<typeof setTimeout>>();
function later(fn: () => void, ms: number) {
  const timer = setTimeout(() => {
    timers.delete(timer);
    fn();
  }, ms);
  timers.add(timer);
}
function haptic(pattern: number | number[]) {
  if (settingsStore.getSnapshot().reducedMotion) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* ignore blocked vibration API */
  }
}
function centerOf(rect?: CardOrigin) {
  return rect ? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } : undefined;
}
function capitalize(value: string) {
  return value ? value[0].toUpperCase() + value.slice(1) : value;
}
function formatRelicCallout(e: Extract<GameEvent, { type: 'TRIGGER_ACTIVATED' }>): string | null {
  if (e.delta === 0 && e.stat !== 'status') return null;
  const signed = (e.delta >= 0 ? '+' : '') + e.delta;
  switch (e.stat) {
    case 'gold':
      return signed + 'g';
    case 'guard':
      return signed + ' guard';
    case 'hp':
    case 'heal':
      return signed + ' HP';
    case 'damage':
      return (e.delta > 0 ? '+' : '') + e.delta + ' dmg';
    case 'power':
      return signed + ' pow';
    default: {
      const text = e.label.trim();
      return text.length > 14 ? text.slice(0, 13) + '…' : text || null;
    }
  }
}
function resetTransient() {
  for (const timer of timers) clearTimeout(timer);
  timers.clear();
  show({
    popups: [],
    cardGhosts: [],
    banner: null,
    damageFlash: '',
    rackPulse: false,
    revealedCardId: null,
    activeRelic: null,
    relicCallout: null,
    shakeClass: '',
  });
}
function scene(s?: RunState) {
  audioEngine.setMusicScene(
    !s
      ? 'table'
      : s.shop || s.shrine
        ? 'shop'
        : s.activeBossId
          ? 'boss'
          : s.player.hp <= Math.ceil(s.player.maxHp * 0.4)
            ? 'tension'
            : 'table',
  );
}
function reset(s?: RunState) {
  conductor.cancel();
  resetTransient();
  set({ displayState: { ...initial(), ...stats(s) } });
  scene(s);
}
function catchUp() {
  conductor.catchUp();
  resetTransient();
}
function play(s: RunState, events: readonly GameEvent[], origin?: FxOriginContext) {
  const prevTier = store.getSnapshot().displayState.streak.tier;
  scene(s);
  const opts = settingsStore.getSnapshot();
  const motionEnabled = !opts.reducedMotion && opts.animationSpeed !== 'instant';
  const scale = opts.animationSpeed === 'fast' ? 0.48 : 1;
  const scaledMs = (ms: number) => Math.round(ms * scale * 1.1);
  const ghostMs = scaledMs(340);
  const steps = conductor.plan(events, opts);
  let remaining = steps.length,
    combo = 0;
  const hasWeaponBreak = motionEnabled && events.some((e) => e.type === 'WEAPON_BROKEN');
  const summary = s.history.at(-1)?.summary ?? 'Room dealt';
  show({
    revision: s.revision,
    narration: summary + ', ' + s.player.hp + ' HP and ' + s.player.guard + ' guard.',
    ...(hasWeaponBreak ? {} : { weapon: s.player.weapon }),
  });
  const emitBurst = (kind: BurstKind, point?: { x: number; y: number }, count?: number) => {
    bursts.forEach((fn) => fn(kind, point, count));
  };
  const spawnGhost = (ghost: Omit<CardGhost, 'id'>) => {
    if (!motionEnabled) return;
    const id = ++timerId;
    const next = [...store.getSnapshot().displayState.cardGhosts.slice(-3), { ...ghost, id }];
    show({ cardGhosts: next });
    later(() => {
      show({
        cardGhosts: store.getSnapshot().displayState.cardGhosts.filter((g) => g.id !== id),
      });
    }, ghostMs);
  };
  const showBanner = (banner: Omit<StageBanner, 'id'>, ms: number) => {
    if (!motionEnabled) return;
    const id = ++timerId;
    show({ banner: { ...banner, id } });
    later(() => {
      if (store.getSnapshot().displayState.banner?.id === id) show({ banner: null });
    }, scaledMs(ms));
  };
  const rectOf = (cardId?: string) => (cardId ? origin?.cardRects[cardId] : undefined);
  const combatEvent = events.find(
    (e): e is Extract<GameEvent, { type: 'COMBAT_STARTED' }> => e.type === 'COMBAT_STARTED',
  );
  const damageForTx = (txId: number) =>
    events.find(
      (e): e is Extract<GameEvent, { type: 'DAMAGE_APPLIED' }> =>
        e.type === 'DAMAGE_APPLIED' && e.txId === txId,
    );
  const combatCenter = centerOf(rectOf(combatEvent?.cardId ?? origin?.targetCardId));
  let bannerCandidate: { banner: Omit<StageBanner, 'id'>; ms: number; rank: number } | null = null;
  const considerBanner = (banner: Omit<StageBanner, 'id'>, ms: number, rank: number) => {
    if (!bannerCandidate || rank > bannerCandidate.rank) {
      bannerCandidate = { banner, ms, rank };
    }
  };
  const strike = (method: string) =>
    method === 'armed' ? sounds.playSwordSlash() : sounds.playBarehandedThud();
  for (const e of events) {
    if (e.type === 'ROOM_AVOIDED') {
      sounds.playAvoidSweep();
      if (motionEnabled) {
        for (const rect of Object.values(origin?.cardRects ?? {}).slice(0, 4)) {
          emitBurst('ash', centerOf(rect), 6);
        }
        haptic(14);
      }
    }
    if (e.type === 'ROOM_REROLLED') {
      sounds.playAvoidSweep();
      if (motionEnabled) {
        for (const rect of Object.values(origin?.cardRects ?? {}).slice(0, 4)) {
          emitBurst('ash', centerOf(rect), 6);
        }
        haptic(14);
      }
    }
    if (e.type === 'SHRINE_OPENED') {
      sounds.playOverhealShimmer();
    }
    if (e.type === 'SHRINE_RESOLVED') {
      sounds.playShopBuy();
    }
    if (e.type === 'ELITE_BOUNTY') {
      sounds.playStreakUp('blaze');
      const def = ELITE_BY_ID[e.affix];
      considerBanner(
        {
          title: 'Elite Slain · ' + def.name,
          subtitle: e.droppedConsumable ? def.bountyRule + ' (+item!)' : def.bountyRule,
          tone: 'streak',
        },
        1600,
        2,
      );
      if (motionEnabled) emitBurst('gold', combatCenter, 16);
    }
    if (e.type === 'WEAPON_EQUIPPED') {
      sounds.playWeaponEquip();
      if (motionEnabled) {
        const rect = rectOf(e.cardId);
        if (rect) {
          spawnGhost({ kind: 'equip', rect, badge: 'EQUIPPED', tone: 'gold' });
          emitBurst('gold-dust', centerOf(rect), 14);
        }
        const pulseToken = ++rackPulseId;
        show({ rackPulse: true });
        later(() => {
          if (rackPulseId === pulseToken) show({ rackPulse: false });
        }, scaledMs(320));
        haptic(14);
      }
    }
    if (e.type === 'POTION_RESOLVED') {
      if (e.wasted) sounds.playPotionDrink();
      if (motionEnabled) {
        const rect = rectOf(e.cardId);
        const noHeal = e.wasted || e.actualHeal === 0;
        const dryWell = s.challengeId === 'dry-well';
        if (rect) {
          spawnGhost({
            kind: noHeal ? 'potion-wasted' : 'potion',
            rect,
            badge: dryWell
              ? '0 HP · DRY WELL'
              : e.wasted
                ? '0 HP · USED'
                : noHeal
                  ? '0 HP · FULL'
                  : '+' + e.actualHeal + ' HP',
            tone: noHeal ? 'muted' : 'heal',
          });
          if (!noHeal) emitBurst('potion', centerOf(rect), 14);
        }
        haptic(12);
      }
    }
    if (e.type === 'CARD_EXCHANGED' && motionEnabled) {
      const revealedId = e.inCardId;
      show({ revealedCardId: revealedId });
      later(() => {
        if (store.getSnapshot().displayState.revealedCardId === revealedId) {
          show({ revealedCardId: null });
        }
      }, scaledMs(320));
      emitBurst('gold-dust', centerOf(rectOf(e.outCardId)), 12);
    }
    if (e.type === 'CONSUMABLE_USED') {
      if (e.definitionId === 'execution-seal') {
        sounds.playSwordSlash();
        if (motionEnabled) {
          const rect = rectOf(e.targetCardId ?? undefined);
          if (rect) {
            spawnGhost({ kind: 'slash-armed', rect, badge: 'SEALED', tone: 'gold' });
            emitBurst('sparks', centerOf(rect), 14);
          }
          haptic(16);
        }
      } else if (e.definitionId === 'reforge-scroll') {
        sounds.playWeaponEquip();
        if (motionEnabled) {
          const pulseToken = ++rackPulseId;
          show({ rackPulse: true });
          later(() => {
            if (rackPulseId === pulseToken) show({ rackPulse: false });
          }, scaledMs(320));
          const rackBox =
            typeof document !== 'undefined'
              ? document.querySelector('.rack')?.getBoundingClientRect()
              : undefined;
          emitBurst(
            'gold-dust',
            rackBox ? { x: rackBox.x + rackBox.width / 2, y: rackBox.y + rackBox.height / 2 } : undefined,
            14,
          );
          haptic(14);
        }
      } else if (e.definitionId === 'stone-skin') {
        sounds.playGuardBlock();
      } else if (e.definitionId === 'healing-salve') {
        sounds.playPotionDrink();
      } else if (e.definitionId === 'oracles-eye') {
        if (!events.some((ev) => ev.type === 'CARD_REVEALED')) sounds.playCardFlip();
      } else if (e.definitionId === 'phoenix-ash') {
        sounds.playOverhealShimmer();
        if (motionEnabled) {
          emitBurst('gold-dust', undefined, 14);
          haptic(12);
        }
      }
    }
    if (e.type === 'CARD_REVEALED' && motionEnabled) {
      const revealedId = e.cardId;
      show({ revealedCardId: revealedId });
      later(() => {
        if (store.getSnapshot().displayState.revealedCardId === revealedId) {
          show({ revealedCardId: null });
        }
      }, scaledMs(320));
    }
    if (e.type === 'COMBAT_STARTED') {
      if (!steps.some((x) => x.kind === 'hitstop')) strike(e.method);
      if (motionEnabled) {
        const txDamage = damageForTx(e.txId);
        const rect = rectOf(e.cardId);
        if (rect) {
          const hpLost = txDamage?.hpLost ?? 0;
          const guardAbsorbed = txDamage?.guardAbsorbed ?? 0;
          const badge =
            hpLost === 0 && guardAbsorbed === 0
              ? 'CLEAN!'
              : hpLost === 0 && guardAbsorbed > 0
                ? 'BLOCKED'
                : '−' + hpLost + ' HP';
          const tone = hpLost === 0 && guardAbsorbed === 0 ? 'gold' : hpLost === 0 ? 'guard' : 'danger';
          spawnGhost({
            kind: e.method === 'armed' ? 'slash-armed' : 'slash-bare',
            rect,
            badge,
            tone,
          });
        }
        haptic(txDamage?.heavy ? [22, 26, 34] : 16);
      }
    }
    if (e.type === 'DAMAGE_APPLIED' && e.hpLost > 0 && motionEnabled && !opts.disableShake) {
      const flash = e.heavy ? 'heavy' : 'light';
      show({ damageFlash: flash });
      later(() => {
        if (store.getSnapshot().displayState.damageFlash === flash) show({ damageFlash: '' });
      }, scaledMs(260));
    }
    if (e.type === 'FLOOR_STARTED' && e.bossId) {
      const boss = BOSS_BY_ID[e.bossId];
      if (boss) considerBanner({ title: boss.name, subtitle: boss.description, tone: 'boss' }, 1800, 2);
    }
    if (e.type === 'PHOENIX_ASH_TRIGGERED') {
      considerBanner(
        {
          title: 'Phoenix Ash',
          subtitle: 'Saved from lethal blow · Restored to ' + e.hpAfter + ' HP',
          tone: 'phoenix',
        },
        1600,
        3,
      );
    }
    if (e.type === 'STREAK_CHANGED' && e.tier !== prevTier && e.tier !== 'none') {
      considerBanner(
        {
          title: 'Lantern ' + capitalize(e.tier),
          subtitle: 'Streak ×' + e.after + ' clean kills',
          tone: 'streak',
        },
        1300,
        1,
      );
    }
    if (
      e.type === 'SHOP_RELIC_BOUGHT' ||
      e.type === 'SHOP_CONSUMABLE_BOUGHT' ||
      e.type === 'SHOP_SERVICE_APPLIED'
    )
      sounds.playShopBuy();
  }
  if (bannerCandidate) {
    const chosen: { banner: Omit<StageBanner, 'id'>; ms: number; rank: number } = bannerCandidate;
    showBanner(chosen.banner, chosen.ms);
  }
  if (!remaining) show(stats(s));
  conductor.play(
    events,
    (step: FxStep, caughtUp = false) => {
      const { event: e, kind, amount = 0, durationMs } = step;
      const playFxSfx = !caughtUp;
      function burst(type: BurstKind, point?: { x: number; y: number }, count?: number) {
        if (durationMs) emitBurst(type, point, count);
      }
      function popup(text: string, tone: string) {
        if (!durationMs) return;
        const id = ++timerId;
        show({ popups: [...store.getSnapshot().displayState.popups.slice(-2), { id, text, tone }] });
        later(
          () => show({ popups: store.getSnapshot().displayState.popups.filter((p) => p.id !== id) }),
          725,
        );
      }
      const signed = (amount > 0 ? '+' : '') + amount;
      switch (kind) {
        case 'hitstop':
          if (e.type === 'COMBAT_STARTED') {
            if (playFxSfx) strike(e.method);
            burst('sparks', combatCenter);
          }
          break;
        case 'trigger':
          if (e.type === 'TRIGGER_ACTIVATED') {
            if (e.stat === 'hp') show({ hp: e.after });
            if (e.sourceKind === 'relic' || e.sourceKind === 'keepsake') {
              if (playFxSfx) {
                if (combo < 6) sounds.playRelicTrigger(combo);
                else if (combo === 6) sounds.playCascadeChord();
              }
              combo++;
              if (durationMs) {
                const relicToken = ++activeRelicId;
                const calloutText = formatRelicCallout(e);
                if (calloutText) {
                  const cToken = ++calloutId;
                  show({
                    activeRelic: e.sourceId,
                    relicCallout: { id: cToken, relicId: e.sourceId, text: calloutText },
                  });
                  later(() => {
                    if (calloutId === cToken) show({ relicCallout: null });
                  }, Math.max(durationMs, scaledMs(700)));
                } else {
                  show({ activeRelic: e.sourceId });
                }
                later(() => {
                  if (activeRelicId === relicToken) show({ activeRelic: null });
                }, durationMs);
              }
            }
          }
          break;
        case 'deal':
          if (playFxSfx)
            e.type === 'CARD_REVEALED' || e.type === 'CARD_EXCHANGED'
              ? sounds.playCardFlip()
              : sounds.playCardDeal();
          break;
        case 'shake': {
          const shakeToken = ++shakeId;
          show({ shakeClass: 'is-shaking' });
          later(() => {
            if (shakeId === shakeToken) show({ shakeClass: '' });
          }, durationMs);
          break;
        }
        case 'guard':
          if (e.type === 'GUARD_CHANGED') show({ guard: e.after });
          if (playFxSfx && amount < 0) sounds.playGuardBlock();
          popup(signed + ' guard', 'guard');
          break;
        case 'damage':
          if (e.type === 'DAMAGE_APPLIED') show({ hp: e.hpAfter, guard: e.guardAfter });
          popup(signed + ' HP', 'danger');
          burst('sparks');
          break;
        case 'heal':
          if (e.type === 'POTION_RESOLVED' || e.type === 'PHOENIX_ASH_TRIGGERED') show({ hp: e.hpAfter });
          if (playFxSfx) {
            sounds.playPotionDrink();
            if (e.type === 'POTION_RESOLVED' && e.overheal) sounds.playOverhealShimmer();
          }
          popup(signed + ' HP', 'heal');
          burst('potion');
          break;
        case 'gold':
          if (e.type === 'GOLD_CHANGED') show({ gold: e.after });
          if (amount > 0) {
            if (playFxSfx) sounds.playGoldCascade(amount);
            burst('gold');
          }
          popup(signed + 'g', 'gold');
          break;
        case 'weapon-break': {
          show({ weapon: s.player.weapon });
          if (motionEnabled && !caughtUp) {
            const pulseToken = ++rackPulseId;
            show({ rackPulse: true });
            later(() => {
              if (rackPulseId === pulseToken) show({ rackPulse: false });
            }, scaledMs(320));
          }
          if (playFxSfx) sounds.playWeaponBreak();
          burst('ash');
          break;
        }
        case 'streak':
          show({ streak: s.streak });
          if (amount > 0) {
            if (playFxSfx) sounds.playStreakUp(s.streak.tier);
            burst('stars');
          }
          break;
        case 'boss-horn':
          if (playFxSfx) sounds.playBossWarning();
          break;
        case 'victory':
          if (playFxSfx) sounds.playVictory();
          break;
        case 'defeat':
          if (playFxSfx) sounds.playDefeat();
          break;
      }
      if (!--remaining) show(stats(s));
    },
    opts,
  );
}
export const presentationStore = {
  ...store,
  play,
  reset,
  catchUp,
  tapHaptic: () => haptic(8),
  onBurst(callback: (kind: BurstKind, origin?: { x: number; y: number }, count?: number) => void) {
    bursts.add(callback);
    return () => {
      bursts.delete(callback);
    };
  },
};
export const useDisplay = () => store.useStore().displayState;
