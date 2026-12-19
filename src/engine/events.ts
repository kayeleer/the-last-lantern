import type {
  BossId,
  CampfireChoiceId,
  CardIdentity,
  CombatMethod,
  ConsumableId,
  EliteAffix,
  EnchantmentId,
  ID,
  LanternStreakTier,
  RelicId,
  RuleViolation,
  RunState,
  ServiceId,
  ShrineId,
  ShrineOptionId,
} from './types';

export type GameEventPayload =
  | {
      readonly type: 'ROOM_DEALT';
      readonly roomIndex: number;
      readonly committedRoomNumber: number;
      readonly cardIds: readonly ID[];
      readonly isTerminalRoom: boolean;
      readonly concealedCardId: ID | null;
    }
  | {
      readonly type: 'ROOM_COMMITTED';
      readonly committedRoomNumber: number;
    }
  | {
      readonly type: 'ROOM_AVOIDED';
      readonly cardIds: readonly ID[];
      readonly consecutiveAvoids: number;
    }
  | {
      readonly type: 'ROOM_CLEARED';
      readonly committedRoomNumber: number;
      readonly carriedCardId: ID | null;
    }
  | {
      readonly type: 'CARD_EXCHANGED';
      readonly sourceId: string;
      readonly outCardId: ID;
      readonly inCardId: ID;
    }
  | {
      readonly type: 'CARD_REVEALED';
      readonly cardId: ID;
      readonly reason: 'veiled-widow-lift' | 'oracles-eye';
    }
  | {
      readonly type: 'COMBAT_STARTED';
      readonly cardId: ID;
      readonly method: CombatMethod;
      readonly monsterRank: number;
      readonly usesQuicksilverHilt: boolean;
    }
  | {
      readonly type: 'TRIGGER_ACTIVATED';
      readonly sourceId: string;
      readonly sourceKind: 'boss' | 'class' | 'keepsake' | 'relic' | 'enchantment' | 'consumable' | 'campfire' | 'floor' | 'rule';
      readonly label: string;
      readonly stat: 'damage' | 'power' | 'cap' | 'guard' | 'hp' | 'heal' | 'gold' | 'score' | 'status';
      readonly delta: number;
      readonly before: number;
      readonly after: number;
    }
  | {
      readonly type: 'DAMAGE_APPLIED';
      readonly rawDamage: number;
      readonly guardAbsorbed: number;
      readonly hpLost: number;
      readonly hpBefore: number;
      readonly hpAfter: number;
      readonly guardBefore: number;
      readonly guardAfter: number;
      readonly heavy: boolean;
    }
  | {
      readonly type: 'PHOENIX_ASH_TRIGGERED';
      readonly hpBefore: number;
      readonly hpAfter: number;
    }
  | {
      readonly type: 'WEAPON_EQUIPPED';
      readonly cardId: ID;
      readonly basePower: number;
      readonly effectivePower: number;
      readonly replacedWeaponCardId: ID | null;
      readonly discardedSlainCount: number;
    }
  | {
      readonly type: 'WEAPON_CAP_CHANGED';
      readonly cardId: ID;
      readonly before: number | null;
      readonly after: number | null;
      readonly preserved: boolean;
    }
  | {
      readonly type: 'WEAPON_BROKEN';
      readonly cardId: ID;
      readonly reason: 'hollow-king';
    }
  | {
      readonly type: 'MONSTER_DEFEATED';
      readonly cardId: ID;
      readonly method: CombatMethod | 'execution-seal';
      readonly attachedToWeapon: boolean;
      readonly cleanKill: boolean;
    }
  | {
      readonly type: 'POTION_RESOLVED';
      readonly cardId: ID;
      readonly wasted: boolean;
      readonly usedSecondDraught: boolean;
      readonly effectiveHeal: number;
      readonly actualHeal: number;
      readonly overheal: number;
      readonly hpBefore: number;
      readonly hpAfter: number;
    }
  | {
      readonly type: 'GUARD_CHANGED';
      readonly before: number;
      readonly after: number;
      readonly reason: string;
    }
  | {
      readonly type: 'GOLD_CHANGED';
      readonly before: number;
      readonly after: number;
      readonly reason: string;
    }
  | {
      readonly type: 'STREAK_CHANGED';
      readonly before: number;
      readonly after: number;
      readonly tier: LanternStreakTier;
      readonly bonusScore: number;
    }
  | {
      readonly type: 'CONSUMABLE_USED';
      readonly slot: 0 | 1;
      readonly definitionId: ConsumableId;
      readonly targetCardId: ID | null;
    }
  | {
      readonly type: 'SHOP_RELIC_BOUGHT';
      readonly relicId: RelicId;
      readonly price: number;
    }
  | {
      readonly type: 'SHOP_RELIC_SOLD';
      readonly relicId: RelicId;
      readonly refund: number;
    }
  | {
      readonly type: 'SHOP_CONSUMABLE_BOUGHT';
      readonly definitionId: ConsumableId;
      readonly slot: 0 | 1;
      readonly price: number;
    }
  | {
      readonly type: 'SHOP_SERVICE_APPLIED';
      readonly serviceId: ServiceId;
      readonly targetIdentity: CardIdentity;
      readonly enchantment: EnchantmentId | null;
      readonly price: number;
    }
  | {
      readonly type: 'SHOP_REROLLED';
      readonly cost: number;
      readonly free: boolean;
    }
  | {
      readonly type: 'CAMPFIRE_CHOSEN';
      readonly choice: CampfireChoiceId;
    }
  | {
      readonly type: 'FLOOR_CLEARED';
      readonly floor: number;
      readonly bossId: BossId | null;
      readonly interestGold: number;
      readonly floorScore: number;
    }
  | {
      readonly type: 'FLOOR_STARTED';
      readonly floor: number;
      readonly bossId: BossId | null;
      readonly deckSize: number;
    }
  | {
      readonly type: 'RUN_ENDED';
      readonly outcome: 'victory' | 'defeat';
      readonly score: number;
    }
  | {
      readonly type: 'ROOM_REROLLED';
      readonly cardIds: readonly ID[];
    }
  | {
      readonly type: 'SHRINE_OPENED';
      readonly shrineId: ShrineId;
      readonly floor: number;
    }
  | {
      readonly type: 'SHRINE_RESOLVED';
      readonly shrineId: ShrineId;
      readonly option: ShrineOptionId;
    }
  | {
      readonly type: 'ELITE_BOUNTY';
      readonly cardId: ID;
      readonly affix: EliteAffix;
      readonly droppedConsumable: ConsumableId | null;
    };

export type GameEvent = GameEventPayload & {
  readonly txId: number;
  readonly seq: number;
};

export type TransitionResult =
  | {
      readonly accepted: true;
      readonly state: RunState;
      readonly events: readonly GameEvent[];
    }
  | {
      readonly accepted: false;
      readonly state: RunState;
      readonly reason: RuleViolation;
      readonly message: string;
      readonly events: readonly [];
    };
