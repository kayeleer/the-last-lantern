import { isValidRunState } from '../engine/validation';
import { createDefaultProfile } from '../engine/meta';
import type { RunState } from '../engine/types';
import { defaultSettings, migrateV1History, migrateV1Profile, migrateV1RunState, parseEnvelope, validHistory, validProfile, validSettings } from './migrations';
import { STORAGE_KEYS as keys, storage } from './storage';

export interface LoadResult {
  state: RunState | null;
  status: 'ok' | 'empty' | 'recovered' | 'invalid';
  message: string;
  recovered: boolean;
}
export function loadActiveRun(db = storage): LoadResult {
  const raw = db.getItem(keys.activeRun),
    state = parseEnvelope(raw, isValidRunState) ?? migrateV1RunState(raw);
  if (state)
    return {
      state,
      status: 'ok',
      message: db.memoryOnly ? 'Storage unavailable. Progress is in memory only.' : 'Run loaded.',
      recovered: false,
    };
  const backup = db.getItem(keys.backup),
    restored = parseEnvelope(backup, isValidRunState) ?? migrateV1RunState(backup);
  if (restored) {
    db.setItem(keys.activeRun, backup!);
    return {
      state: restored,
      status: 'recovered',
      recovered: true,
      message: 'Recovered the last valid checkpoint from backup.',
    };
  }
  return raw !== null || backup !== null
    ? {
        state: null,
        status: 'invalid',
        message: 'No compatible checkpoint was found. Your profile is unchanged.',
        recovered: false,
      }
    : {
        state: null,
        status: 'empty',
        message: db.memoryOnly ? 'Storage unavailable. Progress is in memory only.' : 'No saved run.',
        recovered: false,
      };
}
export const loadProfile = (db = storage) => {
  const raw = db.getItem(keys.profile);
  return parseEnvelope(raw, validProfile) ?? migrateV1Profile(raw) ?? createDefaultProfile();
};
export const loadSettings = (db = storage) =>
  parseEnvelope(db.getItem(keys.settings), validSettings) ?? {
    ...defaultSettings,
    cosmetics: { ...defaultSettings.cosmetics },
  };
export const loadHistory = (db = storage) => {
  const raw = db.getItem(keys.history);
  return parseEnvelope(raw, validHistory) ?? migrateV1History(raw) ?? [];
};
