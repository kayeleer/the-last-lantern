import { audioEngine } from '../audio';
import {
  computeCardPreview,
  computeRunChecksum,
  createRun,
  dailyDescentClass,
  normalizeSeed,
  reduceGame,
  validateAction,
  type CombatMethod,
  type GameAction,
  type GameEvent,
  type ID,
  type RunConfig,
  type RunState,
} from '../engine';
import { loadActiveRun, saveActiveRun, storage } from '../persistence';
import { externalStore } from './external';
import { settingsStore } from './settingsStore';
import { metaStore } from './metaStore';
import { presentationStore, type CardOrigin, type FxOriginContext } from './presentationStore';

export type OverlayId =
  | 'theme'
  | 'tracker'
  | 'rulebook'
  | 'settings'
  | 'compendium'
  | 'cosmetics'
  | 'boss'
  | 'trophies'
  | 'relics';
export type ExchangeMode = 'keepsake' | 'master-key' | 'transposition';
const DAILY_ATTEMPT_KEY = 'last-lantern:daily-attempt:v1';
const DAILY_DESCENT_ATTEMPT_KEY = 'last-lantern:daily-descent-attempt:v1';
function readReservations(key: string): string[] {
  const raw = storage.getItem(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    /* legacy single-string seed */
  }
  return [raw];
}
function isDailyReserved(seed: string) {
  const normalized = normalizeSeed(seed);
  return readReservations(DAILY_ATTEMPT_KEY).includes(normalized);
}
function reserveDailySeed(seed: string) {
  const normalized = normalizeSeed(seed);
  const next = [...new Set([...readReservations(DAILY_ATTEMPT_KEY), normalized])];
  storage.setItem(DAILY_ATTEMPT_KEY, JSON.stringify(next));
}
function isDailyDescentReserved(seed: string) {
  const normalized = normalizeSeed(seed);
  return readReservations(DAILY_DESCENT_ATTEMPT_KEY).includes(normalized);
}
function reserveDailyDescentSeed(seed: string) {
  const normalized = normalizeSeed(seed);
  const next = [...new Set([...readReservations(DAILY_DESCENT_ATTEMPT_KEY), normalized])];
  storage.setItem(DAILY_DESCENT_ATTEMPT_KEY, JSON.stringify(next));
}
const selection = {
  selectedCardId: null as ID | null,
  selectedMethod: null as CombatMethod | null,
  pendingLethalAction: null as GameAction | null,
  selectedBeltSlot: null as 0 | 1 | null,
  exchangeMode: null as ExchangeMode | null,
  altExpanded: false,
};
const initialize = () => {
  const loaded = loadActiveRun();
  if (loaded.state?.outcome) metaStore.recordCompletedRun(loaded.state);
  return {
    ...selection,
    committedState: loaded.state,
    atTitle: true,
    activeOverlay: null as OverlayId | null,
    recoveryNotice:
      loaded.recovered || loaded.status === 'invalid' ? loaded.message : (null as string | null),
    storageMemoryOnly: !!storage.memoryOnly,
    lastEvents: [] as readonly GameEvent[],
  };
};
const { set, ...store } = externalStore(initialize());
const read = store.getSnapshot;
const run = () => read().committedState;
function startRun(config: RunConfig) {
  let effectiveConfig = config;
  let shouldReserveClassic: string | null = null;
  let shouldReserveDescent: string | null = null;
  if (config.mode === 'daily-classic') {
    const normalized = normalizeSeed(config.seed);
    const alreadyDone = !!metaStore.getSnapshot().profile.dailyClassicResults[normalized];
    if (alreadyDone || isDailyReserved(normalized)) {
      effectiveConfig = { ...config, seed: normalized, mode: 'classic' };
    } else {
      effectiveConfig = { ...config, seed: normalized };
      shouldReserveClassic = normalized;
    }
  } else if (config.mode === 'daily-descent') {
    const normalized = normalizeSeed(config.seed);
    const alreadyDone = !!metaStore.getSnapshot().profile.dailyDescentResults[normalized];
    const dailyClass = dailyDescentClass(normalized);
    if (alreadyDone || isDailyDescentReserved(normalized)) {
      effectiveConfig = { ...config, seed: normalized, mode: 'descent', classId: dailyClass, stake: 'torchlight' };
    } else {
      effectiveConfig = { ...config, seed: normalized, classId: dailyClass, stake: 'torchlight' };
      shouldReserveDescent = normalized;
    }
  }
  const state = createRun(effectiveConfig);
  if (shouldReserveClassic) reserveDailySeed(shouldReserveClassic);
  if (shouldReserveDescent) reserveDailyDescentSeed(shouldReserveDescent);
  saveActiveRun(state, storage, { replaceRun: true });
  presentationStore.reset(state);
  set({
    ...selection,
    committedState: state,
    lastEvents: [],
    activeOverlay: null,
    atTitle: false,
    storageMemoryOnly: !!storage.memoryOnly,
  });
  audioEngine.sfx.playCardDeal();
}
function restartSameSeed() {
  const s = run();
  if (s)
    startRun({
      mode: s.mode,
      seed: s.seed,
      stake: s.stake,
      classId: s.player.classId ?? undefined,
      challengeId: s.challengeId ?? undefined,
      tutorial: s.isTutorial,
    });
}
function enterEndless() {
  const s = run();
  if (!s) return false;
  return dispatch({ type: 'ENTER_ENDLESS', expectedRevision: s.revision });
}
function captureFxOrigin(action: GameAction): FxOriginContext | undefined {
  if (typeof document === 'undefined') return undefined;
  const cardRects: Record<string, CardOrigin> = {};
  for (const el of document.querySelectorAll<HTMLElement>('[data-card-id]')) {
    const id = el.dataset.cardId;
    if (!id) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      cardRects[id] = { x: r.left, y: r.top, width: r.width, height: r.height };
    }
  }
  const targetCardId =
    'cardId' in action && typeof action.cardId === 'string'
      ? action.cardId
      : 'targetCardId' in action && typeof action.targetCardId === 'string'
        ? action.targetCardId
        : undefined;
  return { cardRects, targetCardId, actionType: action.type };
}
function dispatch(action: GameAction) {
  const before = run();
  if (!before || read().atTitle || validateAction(before, action)) return false;
  presentationStore.catchUp();
  const origin = captureFxOrigin(action);
  const result = reduceGame(before, action);
  if (!result.accepted) return false;
  const { state, events } = result;
  saveActiveRun(state);
  if (state.outcome && !before.outcome) metaStore.recordCompletedRun(state);
  set({ ...selection, committedState: state, lastEvents: events, storageMemoryOnly: !!storage.memoryOnly });
  presentationStore.play(state, events, origin);
  return true;
}
function request(action: GameAction) {
  const s = run();
  if (!s || validateAction(s, action)) return;
  if (settingsStore.getSnapshot().confirmLethal && action.type === 'RESOLVE_MONSTER') {
    const p = computeCardPreview(s, action);
    if (p.lethal && !p.savedByPhoenixAsh) {
      set({ pendingLethalAction: action, selectedMethod: action.method, altExpanded: false });
      return;
    }
  }
  dispatch(action);
}
export function cardAction(s: RunState, cardId: ID, method?: CombatMethod | null): GameAction | null {
  const expectedRevision = s.revision;
  if (cardId === s.room?.concealedCardId || !s.room?.cardIds.includes(cardId)) return null;
  switch (s.cards[cardId].kind) {
    case 'monster':
      return method ? { type: 'RESOLVE_MONSTER', method, cardId, expectedRevision } : null;
    case 'weapon':
      return { type: 'EQUIP_WEAPON', cardId, expectedRevision };
    case 'potion':
      return { type: 'USE_POTION', cardId, expectedRevision };
  }
}
export function targetAction(s: RunState, cardId?: ID): GameAction | null {
  const { selectedBeltSlot: slot, exchangeMode } = read();
  const expectedRevision = s.revision;
  if (slot !== null) return { type: 'USE_CONSUMABLE', slot, targetCardId: cardId, expectedRevision };
  if (!cardId || !exchangeMode) return null;
  return {
    type: exchangeMode === 'keepsake' ? 'USE_KEEPSAKE_EXCHANGE' : 'USE_MASTER_KEY',
    cardId,
    expectedRevision,
  };
}
function selectCard(id: ID, repeat = false) {
  const s = run();
  if (!s?.room?.cardIds.includes(id) || s.room.concealedCardId === id) return;
  presentationStore.catchUp();
  const { selectedCardId, exchangeMode, selectedBeltSlot } = read();
  if (exchangeMode || selectedBeltSlot !== null) {
    const action = targetAction(s, id);
    if (!action || validateAction(s, action)) return;
    if (repeat && id === selectedCardId) {
      request(action);
      return;
    }
    set({ selectedCardId: id, pendingLethalAction: null });
    return;
  }
  if (repeat && id === selectedCardId && s.cards[id].kind !== 'monster') {
    request(cardAction(s, id)!);
    return;
  }
  presentationStore.tapHaptic();
  set({ ...selection, selectedCardId: id });
}
function selectMethod(method: CombatMethod) {
  const s = run(),
    { selectedCardId: id, selectedBeltSlot, exchangeMode } = read();
  if (!s || !id || s.cards[id]?.kind !== 'monster' || selectedBeltSlot !== null || exchangeMode) return;
  if (
    validateAction(s, {
      type: 'RESOLVE_MONSTER',
      cardId: id,
      method,
      expectedRevision: s.revision,
    })
  ) {
    set({ selectedMethod: null, pendingLethalAction: null });
    audioEngine.sfx.playErrorBuzz();
    return;
  }
  set({ selectedMethod: method, pendingLethalAction: null });
}
function confirm() {
  const s = run(),
    { pendingLethalAction, selectedCardId: id, selectedMethod } = read();
  if (!s) return;
  if (pendingLethalAction) {
    dispatch(pendingLethalAction);
    return;
  }
  const a = targetAction(s, id ?? undefined) ?? (id ? cardAction(s, id, selectedMethod) : null);
  if (a) request(a);
}
function belt(slot: 0 | 1) {
  const item = run()?.belt[slot];
  if (!item) return;
  presentationStore.catchUp();
  if (read().selectedBeltSlot === slot) {
    set(selection);
    return;
  }
  set({
    ...selection,
    selectedBeltSlot: slot,
    exchangeMode: item.definitionId === 'transposition' ? 'transposition' : null,
  });
}
function overlay(id: OverlayId | null) {
  set({ activeOverlay: id, altExpanded: false });
}
function home() {
  presentationStore.reset();
  set({ ...selection, atTitle: true, activeOverlay: null });
}
function resume() {
  const s = run();
  if (!s || s.outcome) return;
  presentationStore.reset(s);
  set({ ...selection, atTitle: false, activeOverlay: null });
}
function getRunChecksum() {
  const s = run();
  return s ? computeRunChecksum(s) : null;
}
export const gameStore = {
  ...store,
  startRun,
  restartSameSeed,
  enterEndless,
  dispatch,
  request,
  selectCard,
  selectMethod,
  confirm,
  belt,
  overlay,
  home,
  resume,
  getRunChecksum,
  isDailyReserved,
  isDailyDescentReserved,
  cancel: () => set(selection),
  cancelLethal: () => set({ pendingLethalAction: null }),
  math: (altExpanded: boolean) => set({ altExpanded }),
  avoid: () => {
    const s = run();
    if (s) dispatch({ type: 'AVOID_ROOM', expectedRevision: s.revision });
  },
  exchange: (mode: ExchangeMode) =>
    set({ ...selection, exchangeMode: read().exchangeMode === mode ? null : mode }),
  dismiss: () => {
    metaStore.resetStorageWarning();
    set({ recoveryNotice: null });
  },
  reload: () => {
    settingsStore.reload();
    metaStore.reload();
    presentationStore.reset();
    set(initialize());
  },
  tutorial: () => startRun({ mode: 'classic', seed: 'TUTORIAL', tutorial: true }),
  skipTutorial: () => {
    if (!run()?.isTutorial) return;
    saveActiveRun(null);
    home();
    set({ committedState: null, lastEvents: [] });
  },
};
export const useGame = store.useStore;
const debug = Object.freeze({
  getStateChecksum: getRunChecksum,
  getRevision: () => run()?.revision ?? null,
  getPhase: () => run()?.phase ?? null,
  getMode: () => run()?.mode ?? null,
});
declare global {
  interface Window {
    readonly __LAST_LANTERN_DEBUG__: typeof debug;
  }
}
if (typeof window !== 'undefined' && !Object.hasOwn(window, '__LAST_LANTERN_DEBUG__'))
  Object.defineProperty(window, '__LAST_LANTERN_DEBUG__', {
    value: debug,
    writable: false,
    configurable: false,
  });
