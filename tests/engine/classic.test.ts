import { expect, test } from 'vitest';
import {
  assertRunInvariants,
  computeCardPreview,
  computeRunChecksum,
  createRun,
  getLegalActions,
  reduceGame,
  replayRun,
  roomCount,
  terminalRoomSize,
  validateAction,
  type GameAction,
} from '../../src/engine';
import { act, arrange, avoid, drink, equip, fight } from './fixtures';

test.each(['classic', 'classic-strict', 'daily-classic'] as const)(
  '%s has 44 cards and isolated economy',
  (mode) => {
    const s = createRun({ mode, seed: '123', classId: 'warden', stake: 'blood-moon' });
    const cards = Object.values(s.cards);
    expect(cards).toHaveLength(44);
    expect(
      ['monster', 'weapon', 'potion'].map((k) =>
        cards.filter((c) => c.kind === k).reduce((a, c) => a + c.rank, 0),
      ),
    ).toEqual([208, 54, 54]);
    expect(s.player).toMatchObject({ hp: 20, weapon: null, gold: 0, guard: 0, classId: null });
    assertRunInvariants(s);
  },
);
test.each(['classic', 'classic-strict'] as const)('%s cap equality and binding replacement', (mode) => {
  let s = arrange(['diamonds-7', 'clubs-9', 'spades-9', 'diamonds-3'], mode);
  s = fight(equip(s, 'diamonds-7'), 'clubs-9');
  expect(s.player.hp).toBe(18);
  const action = {
    type: 'RESOLVE_MONSTER',
    cardId: 'spades-9',
    method: 'armed',
    expectedRevision: s.revision,
  } as const;
  expect(validateAction(s, action)).toBe(mode === 'classic' ? null : 'WEAPON_CAP_EXCEEDED');
  s = fight(s, 'spades-9', 'barehanded');
  expect(s.player.weapon?.cap).toBe(9);
  expect(s.player.weapon?.slainMonsters).toEqual(['clubs-9']);
  s = equip(s, 'diamonds-3');
  expect(s.discardPile).toEqual(['spades-9', 'diamonds-7', 'clubs-9']);
  expect(s.player.weapon?.cap).toBeNull();
  expect(s.score).toBe(9);
});
test('full-HP drink spends allowance and wasted final potion still scores 30', () => {
  let s = arrange(['hearts-2', 'hearts-10'], 'classic');
  s = drink(s, 'hearts-2');
  expect(s.room?.potionUsedInRoom).toBe(true);
  const preview = computeCardPreview(s, { type: 'USE_POTION', cardId: 'hearts-10', expectedRevision: 1 });
  expect(preview.warnings.some((w) => w.code === 'WASTED_POTION')).toBe(true);
  expect(drink(s, 'hearts-10')).toMatchObject({ score: 30, outcome: 'victory' });
});
test('lethal last monster resolves before zero-score defeat', () => {
  const s = arrange(['clubs-2'], 'classic');
  s.player.hp = 2;
  expect(fight(s, 'clubs-2', 'barehanded')).toMatchObject({
    score: 0,
    outcome: 'defeat',
    defeatRecap: { remainingMonsterThreat: 0, survivalAlternative: null },
  });
});
test('unresolved room and deck both score, an immediate alternative is real', () => {
  const s = arrange(['spades-10', 'clubs-4', 'clubs-8', 'hearts-3', 'clubs-11', 'spades-14'], 'classic');
  s.player.hp = 2;
  const r = fight(s, 'spades-10', 'barehanded');
  expect(r.score).toBe(-37);
  expect(r.defeatRecap).toMatchObject({
    remainingRoomThreat: 12,
    remainingDeckThreat: 25,
    incomingDamage: 10,
    hpBefore: 2,
  });
  expect(r.defeatRecap?.survivalAlternative).toContain('♥3');
});
test('Avoid sends four in slot order and forbids consecutive, committed and terminal skips', () => {
  let s = arrange(['clubs-2', 'clubs-3', 'hearts-4', 'clubs-5', 'spades-2'], 'classic');
  s = avoid(s);
  expect(s.room?.cardIds).toEqual(['spades-2', 'clubs-2', 'clubs-3', 'hearts-4']);
  expect(s.drawPile).toEqual(['clubs-5']);
  const reason = () => validateAction(s, { type: 'AVOID_ROOM', expectedRevision: s.revision });
  expect(reason()).toBe('AVOID_CONSECUTIVE');
  s = fight(s, 'clubs-2', 'barehanded');
  expect(reason()).toBe('AVOID_AFTER_COMMIT');
  s = drink(fight(s, 'clubs-3', 'barehanded'), 'hearts-4');
  expect(s.room?.requiredResolutions).toBe(2);
  expect(reason()).toBe('AVOID_TERMINAL_ROOM');
});
test.each([1, 2, 3, 4])('terminal size %i resolves exactly once', (n) => {
  let s = arrange(['hearts-2', 'hearts-3', 'hearts-4', 'hearts-5'].slice(0, n), 'classic');
  expect(terminalRoomSize(n)).toBe(n);
  expect(roomCount(n)).toBe(1);
  while (s.room) s = drink(s, s.room.cardIds[0]);
  expect(s.stats.roomsCleared).toBe(1);
  expect(s.outcome).toBe('victory');
});
test('tutorial plays through carry, avoid and natural finish', () => {
  let s = createRun({ mode: 'classic', seed: 'training', tutorial: true });
  s = fight(fight(equip(s, 'diamonds-7'), 'clubs-9'), 'spades-2', 'barehanded');
  expect(s.player.hp).toBe(16);
  expect(s.room?.cardIds).toEqual(['clubs-8', 'hearts-5', 'diamonds-4', 'spades-6']);
  s = avoid(fight(drink(fight(s, 'clubs-8'), 'hearts-5'), 'spades-6'));
  s = fight(drink(equip(s, 'diamonds-10'), 'hearts-8'), 'clubs-3', 'barehanded');
  s = equip(fight(fight(fight(s, 'clubs-11'), 'spades-10'), 'clubs-7'), 'diamonds-4');
  expect(s.outcome).toBe('victory');
  assertRunInvariants(s);
});
test('stale and illegal actions do not advance RNG and replay round-trips', () => {
  const config = { mode: 'classic', seed: 'replay' } as const;
  let s = createRun(config);
  const actions: GameAction[] = [];
  for (let i = 0; i < 8 && !s.outcome; i++) {
    const a = getLegalActions(s)[0];
    actions.push(a);
    s = act(s, a);
    const rejected = reduceGame(s, a);
    expect(rejected).toMatchObject({ accepted: false, reason: 'STALE_REVISION', events: [] });
    expect(rejected.state).toBe(s);
  }
  const replay = replayRun(config, actions);
  expect(replay).toEqual(s);
  expect(computeRunChecksum(s)).toBe(computeRunChecksum(replay));
});
