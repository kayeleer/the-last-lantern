import { isValidRunState } from '../engine/validation';
import type { MetaProfile, RunHistoryRecord, RunState, UserSettings } from '../engine/types';
import { loadActiveRun, loadHistory, loadProfile, loadSettings } from './load';
import {
  createEnvelope,
  migrateV1RunState,
  parseEnvelope,
  upgradeV1HistoryPayload,
  upgradeV1ProfilePayload,
  upgradeV1RunPayload,
  validHistory,
  validProfile,
  validSettings,
} from './migrations';
import { clearActiveRun, saveActiveRun, saveHistory, saveProfile, saveSettings } from './save';
import { storage } from './storage';

interface Bundle {
  profile: MetaProfile;
  settings: UserSettings;
  history: RunHistoryRecord[];
  activeRun: RunState | null;
}
function normalizeBundle(value: unknown): Bundle | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const b = value as Record<string, unknown>;
  if (!validSettings(b.settings)) return null;
  const profile = validProfile(b.profile) ? b.profile : upgradeV1ProfilePayload(b.profile);
  const history = validHistory(b.history) ? b.history : upgradeV1HistoryPayload(b.history);
  const activeRun =
    b.activeRun === null
      ? null
      : isValidRunState(b.activeRun)
        ? b.activeRun
        : upgradeV1RunPayload(b.activeRun);
  if (!profile || !history || (b.activeRun !== null && !activeRun)) return null;
  return { profile, settings: b.settings, history, activeRun };
}
export function exportSave(db = storage) {
  return JSON.stringify(
    createEnvelope({
      settings: loadSettings(db),
      profile: loadProfile(db),
      history: loadHistory(db),
      activeRun: loadActiveRun(db).state,
    }),
  );
}
export function importSave(text: string, db = storage) {
  const rawBundle = parseEnvelope(text, (x): x is unknown => !!x && typeof x === 'object');
  const bundle = rawBundle ? normalizeBundle(rawBundle) : null;
  if (!bundle) return { ok: false, message: 'Invalid or incompatible save. Nothing changed.' };
  const wasMemoryOnly = !!db.memoryOnly;
  saveProfile(bundle.profile, db);
  saveSettings(bundle.settings, db);
  saveHistory(bundle.history, db);
  if (bundle.activeRun === null) clearActiveRun(db);
  else saveActiveRun(bundle.activeRun, db, { replaceRun: true });
  const nowMemoryOnly = !!db.memoryOnly;
  if (!wasMemoryOnly && nowMemoryOnly) {
    return {
      ok: true,
      memoryOnly: true,
      message: 'Storage quota reached. Imported in memory only for this session.',
    };
  }
  return {
    ok: true,
    memoryOnly: nowMemoryOnly,
    message: nowMemoryOnly ? 'Imported in memory only.' : 'Save imported.',
  };
}
export const exportRun = (state: RunState) => JSON.stringify(createEnvelope(state));
export const importRun = (text: string) =>
  parseEnvelope(text, isValidRunState) ?? migrateV1RunState(text);
