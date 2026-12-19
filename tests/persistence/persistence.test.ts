import { expect, test } from 'vitest';
import {
  createRun,
  createDefaultProfile,
  computeRunChecksum,
  reduceGame,
  getLegalActions,
} from '../../src/engine';
import {
  createMemoryStorage,
  createSafeStorage,
  saveActiveRun,
  loadActiveRun,
  loadSettings,
  saveProfile,
  saveSettings,
  loadProfile,
  STORAGE_KEYS as keys,
  exportSave,
  importSave,
  createEnvelope,
  importRun,
  exportRun,
  clearActiveRun,
  defaultSettings,
} from '../../src/persistence';

const s = createRun({ mode: 'descent', classId: 'cutpurse', seed: 'persistence' });
const a = getLegalActions(s)[0],
  n = reduceGame(s, a).state;
test('roundtrip preserves checksum, RNG and continuation', () => {
  const db = createMemoryStorage();
  saveActiveRun(s, db);
  const loaded = loadActiveRun(db);
  expect(loaded.status).toBe('ok');
  expect(computeRunChecksum(loaded.state!)).toBe(computeRunChecksum(s));
  expect(reduceGame(loaded.state!, a).state).toEqual(n);
  expect(importRun(exportRun(n))).toEqual(n);
  clearActiveRun(db);
  expect(loadActiveRun(db).status).toBe('empty');
});
test('bad primary restores previous valid checkpoint and repairs primary', () => {
  const db = createMemoryStorage();
  saveActiveRun(s, db);
  saveActiveRun(n, db);
  db.setItem(keys.activeRun, '{truncated');
  const result = loadActiveRun(db);
  expect(result).toMatchObject({ status: 'recovered', state: s, recovered: true });
  expect(result.message).toContain('backup');
  expect(loadActiveRun(db).status).toBe('ok');
});
test('unsupported schema, tamper and duplicated card rejected even with valid envelope checksum', () => {
  const db = createMemoryStorage();
  for (const v of [
    { ...createEnvelope(s), schemaVersion: 9 },
    { ...createEnvelope(s), payload: n },
    createEnvelope({ ...s, drawPile: [...s.drawPile, s.drawPile[0]] }),
    createEnvelope({ ...s, player: null }),
  ]) {
    db.setItem(keys.activeRun, JSON.stringify(v));
    expect(loadActiveRun(db)).toMatchObject({ status: 'invalid', state: null });
  }
});
test.each(['blocked', 'quota'])('storage fallback survives %s', (kind) => {
  const db = createSafeStorage({
    getItem() {
      if (kind === 'blocked') throw Error(kind);
      return null;
    },
    setItem() {
      throw Error(kind);
    },
    removeItem() {
      throw Error(kind);
    },
  });
  saveActiveRun(s, db);
  saveActiveRun(n, db);
  expect(db.memoryOnly).toBe(true);
  expect(loadActiveRun(db).state).toEqual(n);
  clearActiveRun(db);
  expect(loadActiveRun(db).state).toBeNull();
});
test('whole-save export validates everything before writes', () => {
  const source = createMemoryStorage(),
    target = createMemoryStorage();
  saveActiveRun(n, source);
  saveProfile({ ...createDefaultProfile(), embers: 37 }, source);
  saveSettings({ ...defaultSettings, themeId: 'grid' }, source);
  const save = exportSave(source);
  expect(importSave(save, target).ok).toBe(true);
  expect(loadSettings(target).themeId).toBe('grid');
  expect(loadProfile(target).embers).toBe(37);
  expect(loadActiveRun(target).state).toEqual(n);
  expect(importSave(save.replace('"embers":37', '"embers":200'), target).ok).toBe(false);
  expect(loadProfile(target).embers).toBe(37);
});
test('importSave does not wipe prior durable run before writing on quota failure', () => {
  const backing = new Map<string, string>();
  const source = createMemoryStorage();
  saveActiveRun(s, source);
  const save = exportSave(source);

  const oldDb = createSafeStorage({
    getItem: (k) => backing.get(k) ?? null,
    setItem: (k, v) => {
      backing.set(k, v);
    },
    removeItem: (k) => {
      backing.delete(k);
    },
  });
  saveActiveRun(n, oldDb);
  const oldPrimary = backing.get(keys.activeRun);

  const flakyDb = createSafeStorage({
    getItem: (k) => backing.get(k) ?? null,
    setItem: (k, v) => {
      if (k === keys.activeRun) throw Error('quota');
      backing.set(k, v);
    },
    removeItem: (k) => {
      backing.delete(k);
    },
  });
  const result = importSave(save, flakyDb);
  expect(result).toMatchObject({ ok: true, memoryOnly: true });
  expect(result.message).toContain('memory only');
  expect(backing.get(keys.activeRun)).toBe(oldPrimary);
});
test('replaceRun initializes both slots so corrupting new run cannot resurrect previous run', () => {
  const db = createMemoryStorage();
  const other = createRun({ mode: 'classic', seed: 'other-run' });
  saveActiveRun(s, db);
  saveActiveRun(other, db, { replaceRun: true });
  db.setItem(keys.activeRun, '{broken');
  const recovered = loadActiveRun(db);
  expect(recovered.status).toBe('recovered');
  expect(recovered.state?.seed).toBe(other.seed);
  expect(recovered.state?.mode).toBe('classic');
});
test('validProfile rejects duplicate achievements and banish in discoveredEnchantments', () => {
  const db = createMemoryStorage();
  const dupAch = {
    ...createDefaultProfile(),
    achievements: ['first-blood', 'first-blood'] as const,
  };
  db.setItem(keys.profile, JSON.stringify(createEnvelope(dupAch)));
  expect(loadProfile(db).achievements).toEqual([]);

  const badEnch = {
    ...createDefaultProfile(),
    discoveredEnchantments: ['banish'] as unknown as ReturnType<typeof createDefaultProfile>['discoveredEnchantments'],
  };
  db.setItem(keys.profile, JSON.stringify(createEnvelope(badEnch)));
  expect(loadProfile(db).discoveredEnchantments).toEqual([]);

  const badDailyKey = {
    ...createDefaultProfile(),
    dailyClassicResults: {
      '2026-01-01': { score: 10, outcome: 'victory' as const, seed: '2026-01-02' },
    },
  };
  db.setItem(keys.profile, JSON.stringify(createEnvelope(badDailyKey)));
  expect(loadProfile(db).dailyClassicResults).toEqual({});
});
