import type { MetaProfile, RunHistoryRecord, RunState, UserSettings } from '../engine/types';
import { assertRunInvariants, isValidRunState } from '../engine/validation';
import { createEnvelope, parseEnvelope } from './migrations';
import { STORAGE_KEYS as keys, storage } from './storage';

export function saveActiveRun(
  s: RunState | null,
  db = storage,
  options?: { readonly replaceRun?: boolean },
) {
  if (!s) {
    clearActiveRun(db);
    return;
  }
  assertRunInvariants(s);
  const old = db.getItem(keys.activeRun),
    raw = JSON.stringify(createEnvelope(s));
  const prev = parseEnvelope(old, isValidRunState);
  const sameRun =
    !options?.replaceRun &&
    !!prev &&
    prev.seed === s.seed &&
    prev.mode === s.mode &&
    prev.challengeId === s.challengeId &&
    prev.isTutorial === s.isTutorial &&
    prev.stake === s.stake &&
    prev.player.classId === s.player.classId &&
    s.revision > prev.revision;
  if (sameRun) db.setItem(keys.backup, old!);
  else db.setItem(keys.backup, raw);
  db.setItem(keys.activeRun, raw);
}
export function clearActiveRun(db = storage) {
  db.removeItem(keys.backup);
  db.removeItem(keys.activeRun);
}
export const saveProfile = (p: MetaProfile, db = storage) =>
  db.setItem(keys.profile, JSON.stringify(createEnvelope(p)));
export const saveSettings = (p: UserSettings, db = storage) =>
  db.setItem(keys.settings, JSON.stringify(createEnvelope(p)));
export const saveHistory = (p: readonly RunHistoryRecord[], db = storage) =>
  db.setItem(keys.history, JSON.stringify(createEnvelope(p)));
