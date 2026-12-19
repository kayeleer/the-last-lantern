import { useSyncExternalStore } from 'react';

export function externalStore<T extends object>(initial: T) {
  let value: Readonly<T> = Object.freeze(initial);
  const listeners = new Set<() => void>();
  const getSnapshot = () => value;
  function subscribe(callback: () => void) {
    listeners.add(callback);
    return () => {
      listeners.delete(callback);
    };
  }
  function set(patch: Partial<T>) {
    value = Object.freeze({ ...value, ...patch });
    listeners.forEach((callback) => callback());
  }
  return { set, getSnapshot, subscribe, useStore: () => useSyncExternalStore(subscribe, getSnapshot) };
}
