export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly memoryOnly?: boolean;
}
export const STORAGE_KEYS = {
  settings: 'last-lantern:settings:v1',
  profile: 'last-lantern:profile:v1',
  activeRun: 'last-lantern:active-run:v1',
  backup: 'last-lantern:active-run-backup:v1',
  history: 'last-lantern:history:v1',
} as const;
function browserStorage(): StorageAdapter | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
// Mirror every successful read and write. After the first failure this session
// reads the mirror so a failed write can never resurrect stale disk state.
export function createSafeStorage(backend: StorageAdapter | null = browserStorage()): StorageAdapter {
  const cache = new Map<string, string>();
  let memoryOnly = !backend;
  return {
    get memoryOnly() {
      return memoryOnly;
    },
    getItem(key) {
      if (!memoryOnly)
        try {
          const value = backend!.getItem(key);
          if (value === null) cache.delete(key);
          else cache.set(key, value);
          return value;
        } catch {
          memoryOnly = true;
        }
      return cache.get(key) ?? null;
    },
    setItem(key, value) {
      cache.set(key, value);
      if (!memoryOnly)
        try {
          backend!.setItem(key, value);
        } catch {
          memoryOnly = true;
        }
    },
    removeItem(key) {
      cache.delete(key);
      if (!memoryOnly)
        try {
          backend!.removeItem(key);
        } catch {
          memoryOnly = true;
        }
    },
  };
}
export const createMemoryStorage = () => createSafeStorage(null);
export const storage = createSafeStorage();
