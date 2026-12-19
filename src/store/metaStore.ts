import { COSMETICS } from '../content';
import { applyCompletedRun, purchaseCosmetic, type MetaProfile, type RunState } from '../engine';
import { loadHistory, loadProfile, saveHistory, saveProfile, storage } from '../persistence';
import { externalStore } from './external';
import { settingsStore } from './settingsStore';

const load = () => ({
  profile: loadProfile(),
  history: loadHistory(),
  previousProfile: null as MetaProfile | null,
  storageWarning: !!storage.memoryOnly,
});
const { set, ...store } = externalStore(load());
function recordCompletedRun(run: RunState) {
  if (!run.outcome) return;
  const previousProfile = store.getSnapshot().profile;
  const profile = applyCompletedRun(previousProfile, run, new Date().toISOString());
  if (profile === previousProfile) {
    set({ previousProfile: profile, storageWarning: !!storage.memoryOnly });
    return;
  }
  const history = [...profile.recentRuns];
  saveProfile(profile);
  saveHistory(history);
  set({ profile, history, previousProfile, storageWarning: !!storage.memoryOnly });
}
function buyCosmetic(id: string) {
  const previous = store.getSnapshot().profile;
  const profile = purchaseCosmetic(previous, id);
  if (profile === previous) return false;
  saveProfile(profile);
  set({ profile, storageWarning: !!storage.memoryOnly });
  return true;
}
export const loadoutKeys = {
  'card-back': 'cardBackId',
  'lantern-frame': 'lanternFrameId',
  'table-trim': 'tableTrimId',
  'mastery-badge': 'masteryBadgeId',
} as const;
function equipCosmetic(id: string) {
  const item = COSMETICS.find((c) => c.id === id);
  if (!item || !store.getSnapshot().profile.unlockedCosmetics.includes(id)) return;
  const current = settingsStore.getSnapshot().cosmetics;
  const key = loadoutKeys[item.kind];
  const value = current[key] === id ? (item.kind === 'mastery-badge' ? null : 'default') : id;
  settingsStore.update({ cosmetics: { ...current, [key]: value } });
}
export const metaStore = {
  ...store,
  recordCompletedRun,
  buyCosmetic,
  equipCosmetic,
  resetStorageWarning: () => set({ storageWarning: false }),
  reload: () => set(load()),
};
export const useMeta = store.useStore;
