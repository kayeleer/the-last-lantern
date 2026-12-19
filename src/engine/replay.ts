import type { GameAction } from './actions';
import { createRun } from './createRun';
import { hashString } from './random/hashSeed';
import { reduceGame } from './reducer';
import type { RunConfig, RunState } from './types';

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      if (['themeId', 'settings', 'ui', 'cosmetics'].includes(key)) continue;
      out[key] = canonicalize((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

export function computeRunChecksum(state: RunState) {
  return hashString(JSON.stringify(canonicalize(state)))
    .toString(16)
    .padStart(8, '0');
}
export function replayRun(initial: RunState | RunConfig, actions: readonly GameAction[]) {
  let state = 'revision' in initial ? initial : createRun(initial);
  for (const a of actions) {
    const result = reduceGame(state, a);
    if (!result.accepted) throw Error('Invalid action at ' + state.revision + ' (' + result.reason + ')');
    state = result.state;
  }
  return state;
}
