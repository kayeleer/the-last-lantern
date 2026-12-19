import type { GameAction } from './actions';
import type { RunState } from './types';
import { transition } from './reducer';
import { projectPreview } from './projection';

export function computeCardPreview(state: RunState, action: GameAction) {
  const { result, tx } = transition(state, action, false);
  return projectPreview(state, action, result, tx);
}
