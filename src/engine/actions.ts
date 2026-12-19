import type {
  CampfireChoiceId,
  CardIdentity,
  CombatMethod,
  ID,
  RelicId,
  ServiceId,
  ShrineOptionId,
} from './types';

export type GameAction =
  | {
      readonly type: 'RESOLVE_MONSTER';
      readonly expectedRevision: number;
      readonly cardId: ID;
      readonly method: CombatMethod;
    }
  | {
      readonly type: 'EQUIP_WEAPON';
      readonly expectedRevision: number;
      readonly cardId: ID;
    }
  | {
      readonly type: 'USE_POTION';
      readonly expectedRevision: number;
      readonly cardId: ID;
    }
  | {
      readonly type: 'AVOID_ROOM';
      readonly expectedRevision: number;
    }
  | {
      readonly type: 'USE_CONSUMABLE';
      readonly expectedRevision: number;
      readonly slot: 0 | 1;
      readonly targetCardId?: ID;
    }
  | {
      readonly type: 'USE_KEEPSAKE_EXCHANGE';
      readonly expectedRevision: number;
      readonly cardId: ID;
    }
  | {
      readonly type: 'USE_MASTER_KEY';
      readonly expectedRevision: number;
      readonly cardId: ID;
    }
  | {
      readonly type: 'SHOP_BUY_RELIC';
      readonly expectedRevision: number;
      readonly offerId: ID;
    }
  | {
      readonly type: 'SHOP_SELL_RELIC';
      readonly expectedRevision: number;
      readonly relicId: RelicId;
    }
  | {
      readonly type: 'SHOP_BUY_CONSUMABLE';
      readonly expectedRevision: number;
      readonly offerId: ID;
      readonly replaceSlot?: 0 | 1;
    }
  | {
      readonly type: 'SHOP_APPLY_SERVICE';
      readonly expectedRevision: number;
      readonly serviceId: ServiceId;
      readonly targetIdentity: CardIdentity;
    }
  | {
      readonly type: 'SHOP_REROLL';
      readonly expectedRevision: number;
    }
  | {
      readonly type: 'CHOOSE_CAMPFIRE';
      readonly expectedRevision: number;
      readonly choice: CampfireChoiceId;
    }
  | {
      readonly type: 'SCOUT_SWAP';
      readonly expectedRevision: number;
      readonly indexA: number;
      readonly indexB: number;
    }
  | {
      readonly type: 'SCOUT_CONFIRM';
      readonly expectedRevision: number;
    }
  | {
      readonly type: 'ADVANCE_FLOOR';
      readonly expectedRevision: number;
    }
  | {
      readonly type: 'ENTER_ENDLESS';
      readonly expectedRevision: number;
    }
  | {
      readonly type: 'USE_KEEPSAKE_REROLL_ROOM';
      readonly expectedRevision: number;
    }
  | {
      readonly type: 'CHOOSE_SHRINE';
      readonly expectedRevision: number;
      readonly option: ShrineOptionId;
    };

export type GameActionType = GameAction['type'];
