export const RULES_VERSION = '1.0.0' as const;
export const CONTENT_VERSION = '1.0.0' as const;
export const SCHEMA_VERSION = 1 as const;

export const MAX_HP = 20 as const;
export const MAX_GUARD = 10 as const;
export const MAX_WEAPON_POWER = 15 as const;
export const MAX_RELIC_SLOTS = 4 as const;
export const MAX_BELT_SLOTS = 2 as const;
export const MAX_BANISH_PER_RUN = 2 as const;
export const MAX_ENCHANTMENTS_PER_SHOP = 2 as const;
export const MAX_BANISH_PER_SHOP = 1 as const;
export const MAX_REROLLS_PER_SHOP = 3 as const;

export type ID = string;
export type Seed = string;

export type Suit = 'clubs' | 'spades' | 'diamonds' | 'hearts';
export type CardKind = 'monster' | 'weapon' | 'potion';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export type GameMode =
  | 'classic'
  | 'classic-strict'
  | 'daily-classic'
  | 'descent'
  | 'daily-descent'
  | 'challenge';
export type ChallengeId = 'dry-well' | 'cursed-vault' | 'glass-lantern' | 'iron-vow';
export const isDescentMode = (mode: GameMode): boolean =>
  mode === 'descent' || mode === 'daily-descent' || mode === 'challenge';
export type StakeId =
  | 'torchlight'
  | 'blood-moon'
  | 'hollow-purse'
  | 'cursed-crypt'
  | 'dying-flame';
export type RunPhase = 'playing' | 'shrine' | 'shop' | 'scout' | 'victory' | 'defeat';
export type CombatMethod = 'armed' | 'barehanded';

export type ClassId =
  | 'warden'
  | 'pugilist'
  | 'apothecary'
  | 'cutpurse'
  | 'hexblade'
  | 'gambler';
export type KeepsakeId =
  | 'iron-buckle'
  | 'wrapped-knuckles'
  | 'glass-reservoir'
  | 'skeleton-key'
  | 'runic-chisel'
  | 'loaded-die';
export type EliteAffix = 'armored' | 'hoarder' | 'frenzied';
export type ShrineId =
  | 'blood-altar'
  | 'wayfarer-anvil'
  | 'mender-fountain'
  | 'whispering-obelisk';
export type ShrineOptionId = 'offer-a' | 'offer-b' | 'leave';

export type RelicArchetype =
  | 'brawler'
  | 'chain-smith'
  | 'blood-alchemist'
  | 'shadow-scoundrel'
  | 'gilded-gambler';

export type RelicId =
  // Brawler
  | 'brass-knuckles'
  | 'pit-fighters-belt'
  | 'red-ledger'
  | 'broken-tooth'
  | 'heart-of-the-ox'
  // Chain-Smith
  | 'whetstone'
  | 'sword-knot'
  | 'forgemasters-tongs'
  | 'quicksilver-hilt'
  | 'the-unbroken-edge'
  // Blood Alchemist
  | 'distillers-coil'
  | 'blood-chalice'
  | 'copper-flask'
  | 'second-draught'
  | 'crimson-covenant'
  // Shadow Scoundrel
  | 'thiefs-lantern'
  | 'smoke-stained-cloak'
  | 'marked-coin'
  | 'crooked-compass'
  | 'master-key'
  // Gilded Gambler
  | 'merchants-ring'
  | 'golden-fang'
  | 'usurers-purse'
  | 'crown-of-avarice';

export type ConsumableId =
  | 'stone-skin'
  | 'healing-salve'
  | 'reforge-scroll'
  | 'smoke-bomb'
  | 'oracles-eye'
  | 'transposition'
  | 'execution-seal'
  | 'phoenix-ash';

export type EnchantmentId =
  | 'temper'
  | 'serrate'
  | 'ward'
  | 'brew'
  | 'cleanse'
  | 'echo'
  | 'gild'
  | 'vampiric'
  | 'weaken';

export type ServiceId = EnchantmentId | 'banish';

export type BossId =
  | 'gaoler'
  | 'veiled-widow'
  | 'rust-king'
  | 'leech-saint'
  | 'twin-executioners'
  | 'toll-collector'
  | 'mourning-bell'
  | 'hollow-king';

export type CampfireChoiceId = 'fortify' | 'sharpen' | 'scout';

export type LanternStreakTier =
  | 'none'
  | 'spark'
  | 'kindle'
  | 'blaze'
  | 'inferno'
  | 'radiant';

export type AchievementId =
  | 'first-blood'
  | 'against-all-odds'
  | 'a-perfect-draught'
  | 'no-steel'
  | 'untouched'
  | 'descending-order'
  | 'waste-nothing'
  | 'two-steps-ahead'
  | 'the-miser'
  | 'blood-money'
  | 'master-of-the-crypt'
  | 'last-light'
  | 'blood-moon-rising'
  | 'the-collector';

/**
 * Stable deck card identity (e.g., "clubs-2", "spades-14", "diamonds-5", "hearts-9").
 * Class starter weapons use "starter-warden", "starter-apothecary", "starter-cutpurse".
 */
export type CardIdentity = string;

export interface CardInstance {
  readonly id: ID;
  readonly identity: CardIdentity;
  readonly suit: Suit;
  readonly rank: Rank;
  readonly kind: CardKind;
  readonly isClassStarter: boolean;
  readonly enchantment: EnchantmentId | null;
  /** True when carried over from the previous completed room (used by Marked Coin). */
  readonly carriedFromPrevRoom: boolean;
  /** Optional Elite monster affix on Floors 3+ in Descent modes. */
  readonly elite: EliteAffix | null;
}

export interface EquippedWeaponState {
  readonly cardId: ID;
  readonly basePower: number;
  readonly isClassStarter: boolean;
  readonly enchantment: EnchantmentId | null;
  /** Last armed kill's printed monster rank; null means fresh (may attack any rank). */
  readonly cap: number | null;
  /** Ordered oldest -> newest slain monster card IDs attached to this weapon. */
  readonly slainMonsters: readonly ID[];
  /** Total armed kills with this weapon across all rooms (Sword Knot). */
  readonly lifetimeKills: number;
  /** Consecutive armed kills with this weapon (resets on barehanded attack; 3rd awards 1g once). */
  readonly consecutiveArmedKills: number;
  readonly armedStreakGoldAwarded: boolean;
  readonly tongsUsed: boolean;
  readonly unbrokenEdgeUsed: boolean;
  readonly serrateUsed: boolean;
  /** True if Campfire Sharpen (+3 power) applies to this weapon until replaced. */
  readonly sharpened: boolean;
}

export interface RelicInstance {
  readonly id: ID;
  readonly definitionId: RelicId;
  readonly purchasePrice: number;
  readonly floorCounters: Readonly<Record<string, number>>;
  readonly roomCounters: Readonly<Record<string, number>>;
}

export interface ConsumableInstance {
  readonly id: ID;
  readonly definitionId: ConsumableId;
}

export interface RoomState {
  /** 1-based committed room counter on the current floor (Avoid does not advance it). */
  readonly committedRoomNumber: number;
  /** Number of rooms presented on this floor (includes Avoids). */
  readonly presentedRoomIndex: number;
  /** Cards currently in the visible/concealed room slot order (length 0..4). */
  readonly cardIds: readonly ID[];
  /** True after the first card in this room is resolved or Execution Seal is used. */
  readonly committed: boolean;
  /** True when drawPile.length === 0 immediately after dealing/refilling this room. */
  readonly isTerminalRoom: boolean;
  /** Card ID concealed by The Veiled Widow until 1 card resolves (never in terminal room). */
  readonly concealedCardId: ID | null;
  /** Number of cards already resolved in this room. */
  readonly resolvedInRoom: number;
  /** Number of cards that must be resolved before this room completes (normally 3, or cardIds.length if terminal). */
  readonly requiredResolutions: number;
  /** True once the ordinary 1-potion-per-room allowance has been consumed. */
  readonly potionUsedInRoom: boolean;
  /** Number of clean combat kills achieved in this room (2 grants +1g once per room). */
  readonly cleanKillsInRoom: number;
  readonly cleanRoomBonusAwarded: boolean;
  /** True if the previous room was avoided (consecutive avoid gate). */
  readonly previousRoomAvoided: boolean;
  /** Number of consecutive avoids currently active (0, 1, or 2 with Crooked Compass / Smoke Bomb). */
  readonly consecutiveAvoids: number;
  /** Damage prevention armed by Crimson Covenant for next combat this room. */
  readonly crimsonCovenantArmed: boolean;
  /** True once Crimson Covenant has triggered this room. */
  readonly crimsonCovenantUsed: boolean;
  /** True once Quicksilver Hilt has been spent this room. */
  readonly quicksilverHiltUsed: boolean;
  /** True once Crown of Avarice has prevented damage this committed room. */
  readonly crownOfAvariceUsed: boolean;
  /** True once Pit Fighter's Belt triggered this room. */
  readonly pitFightersBeltUsed: boolean;
  /** True once Golden Fang triggered this room. */
  readonly goldenFangUsed: boolean;
  /** True once Master Key exchange was used in this committed room. */
  readonly masterKeyUsed: boolean;
  /** True once Hollow King broke the weapon this room. */
  readonly hollowKingBreakUsed: boolean;
  /** True once Mourning Bell triggered or was consumed in this room. */
  readonly mourningBellResolved: boolean;
  /** True while Oracle's Eye scouting overlay is active for this room. */
  readonly oraclesEyeActive: boolean;
  /** Carried card ID entering this room (if any). */
  readonly carriedCardId: ID | null;
}

export interface FloorCounters {
  readonly avoidedAnyRoom: boolean;
  readonly cutpurseAvoidBonusUsed: boolean;
  readonly skeletonKeyUsed: boolean;
  readonly crookedCompassUsed: boolean;
  readonly smokeBombAvoidUsedThisFloor: boolean;
  readonly redLedgerUsed: number;
  readonly copperFlaskUsed: number;
  readonly smokeCloakUsed: number;
  readonly markedCoinUsed: number;
  readonly secondDraughtUsed: boolean;
  readonly barehandedKills: number;
  readonly leechSaintUsed: number;
  readonly twinExecutionersUsed: number;
  readonly tollCollectorUsed: number;
  readonly armedAttacksOnFloor: number;
  readonly hpLostOnFloor: number;
  /** Healing stored by Echo potion enchantment, applied on next committed room entry. */
  readonly pendingEchoHeal: number;
  /** Armed by Phoenix Ash consumable for the current floor. */
  readonly phoenixAshArmed: boolean;
  /** True while Campfire Sharpen awaits the first Dungeon weapon equipped on this floor. */
  readonly sharpenPending: boolean;
  /** True while next room should force commit (after a 2nd consecutive avoid). */
  readonly forcedCommitAfterDoubleAvoid: boolean;
  readonly loadedDieUsed: boolean;
  readonly alchemistSetGoldUsed: boolean;
  readonly shadowSetGuardUsed: boolean;
  readonly gamblerSetGoldUsed: number;
  readonly shrineVisited: boolean;
}

export interface ShrineState {
  readonly shrineId: ShrineId;
  readonly floor: number;
  readonly rewardConsumableId: ConsumableId;
}

export interface LanternStreakState {
  readonly count: number;
  readonly tier: LanternStreakTier;
  readonly maxCountThisRun: number;
}

export interface PlayerState {
  readonly hp: number;
  readonly maxHp: number;
  readonly guard: number;
  readonly gold: number;
  readonly classId: ClassId | null;
  readonly keepsakeId: KeepsakeId | null;
  readonly weapon: EquippedWeaponState | null;
}

export interface ShopRelicOffer {
  readonly id: ID;
  readonly kind: 'relic';
  readonly definitionId: RelicId;
  readonly basePrice: number;
  readonly price: number;
  readonly sold: boolean;
}

export interface ShopConsumableOffer {
  readonly id: ID;
  readonly kind: 'consumable';
  readonly definitionId: ConsumableId;
  readonly price: number;
  readonly sold: boolean;
}

export interface ShopServiceOffer {
  readonly id: ID;
  readonly kind: 'service';
  readonly serviceId: ServiceId;
  readonly price: number;
  readonly eligibleTargetKind: CardKind;
}

export interface ShopState {
  readonly forNextFloor: number;
  readonly relicOffers: readonly ShopRelicOffer[];
  readonly consumableOffers: readonly ShopConsumableOffer[];
  readonly serviceOffers: readonly ShopServiceOffer[];
  readonly rerollCount: number;
  readonly freeRerollUsed: boolean;
  readonly enchantmentsBought: number;
  readonly banishesBought: number;
  readonly campfireChosen: CampfireChoiceId | null;
  readonly soldRelicIdsThisVisit: readonly RelicId[];
  readonly nextBossId: BossId | null;
  /** Prepared floor deck seed preview for Campfire Scout (top 8 card IDs created deterministically). */
  readonly preparedNextFloorSeedState: number;
}

export interface ScoutState {
  readonly targetFloor: number;
  readonly cardIds: readonly ID[];
  readonly cards: Readonly<Record<ID, CardInstance>>;
  readonly fullDeckOrder: readonly ID[];
  readonly swapUsed: boolean;
  readonly nextBossId: BossId | null;
}

export interface RandomStreams {
  readonly dungeon: number;
  readonly bosses: number;
  readonly shop: number;
  readonly rewards: number;
}

export interface ActionHistoryEntry {
  readonly revision: number;
  readonly floor: number;
  readonly roomNumber: number;
  readonly summary: string;
  readonly hpBefore: number;
  readonly hpAfter: number;
  readonly guardBefore: number;
  readonly guardAfter: number;
  readonly goldDelta: number;
  readonly cardId?: ID;
}

export interface RunStats {
  readonly monstersDefeated: number;
  readonly barehandedKills: number;
  readonly armedKills: number;
  readonly cleanKills: number;
  readonly roomsCleared: number;
  readonly roomsAvoided: number;
  readonly actualHpRestored: number;
  readonly overhealGuardGained: number;
  readonly goldEarned: number;
  readonly goldFromBarehanded: number;
  readonly goldSpent: number;
  readonly cardsExchanged: number;
  readonly peakGoldHeld: number;
  readonly maxWeaponKillChain: number;
  readonly bossesDefeated: readonly BossId[];
  readonly relicsDiscovered: readonly RelicId[];
  readonly floorScores: readonly number[];
  readonly totalScore: number;
  readonly lastResolvedCardKind: CardKind | null;
  readonly lastResolvedCardRank: Rank | null;
}

export interface DefeatRecap {
  readonly lethalCardId: ID | null;
  readonly lethalCardLabel: string;
  readonly lethalMethod: CombatMethod | null;
  readonly hpBefore: number;
  readonly incomingDamage: number;
  readonly guardBefore: number;
  readonly remainingMonsterThreat: number;
  readonly remainingRoomThreat: number;
  readonly remainingDeckThreat: number;
  readonly survivalAlternative: string | null;
  readonly lastActions: readonly ActionHistoryEntry[];
  readonly breakdown: readonly CalculationStep[];
}

export interface RunState {
  readonly schemaVersion: number;
  readonly rulesVersion: string;
  readonly contentVersion: string;
  readonly revision: number;
  readonly seed: Seed;
  readonly mode: GameMode;
  readonly challengeId: ChallengeId | null;
  readonly isEndless: boolean;
  readonly stake: StakeId;
  readonly isTutorial: boolean;
  readonly tutorialStep: number;
  readonly phase: RunPhase;
  readonly floor: number;
  readonly totalFloors: number;
  readonly player: PlayerState;
  readonly cards: Readonly<Record<ID, CardInstance>>;
  readonly drawPile: readonly ID[];
  readonly discardPile: readonly ID[];
  readonly room: RoomState | null;
  readonly floorCounters: FloorCounters;
  readonly relics: readonly RelicInstance[];
  readonly belt: readonly [ConsumableInstance | null, ConsumableInstance | null];
  readonly bossSchedule: readonly (BossId | null)[];
  readonly activeBossId: BossId | null;
  readonly persistentEnchantments: Readonly<Record<CardIdentity, EnchantmentId>>;
  readonly banishedIdentities: readonly CardIdentity[];
  readonly banishCount: number;
  readonly shop: ShopState | null;
  readonly scout: ScoutState | null;
  readonly shrine: ShrineState | null;
  readonly streak: LanternStreakState;
  readonly rng: RandomStreams;
  readonly actionCount: number;
  readonly nextInstanceId: number;
  readonly stats: RunStats;
  readonly history: readonly ActionHistoryEntry[];
  readonly defeatRecap: DefeatRecap | null;
  readonly score: number;
  readonly outcome: 'victory' | 'defeat' | null;
  readonly pendingNextFloorDeck: readonly ID[] | null;
}

export interface CalculationStep {
  readonly sourceId: string;
  readonly label: string;
  readonly stat: 'damage' | 'power' | 'cap' | 'guard' | 'hp' | 'heal' | 'overheal' | 'gold' | 'score' | 'rule';
  readonly delta: number;
  readonly before: number;
  readonly after: number;
  readonly note?: string;
}

export interface PreviewWarning {
  readonly code:
    | 'CAP_DROP'
    | 'WEAPON_BREAKS'
    | 'LETHAL'
    | 'PHOENIX_ASH_SAVES'
    | 'WASTED_POTION'
    | 'SECOND_DRAUGHT'
    | 'OVERHEAL'
    | 'REPLACE_WEAPON'
    | 'HILT_USED'
    | 'ARMED_ILLEGAL'
    | 'CONCEALED'
    | 'ECHO_PENDING'
    | 'MOURNING_BELL'
    | 'EXECUTIONERS'
    | 'BANISH_ROOM_CHANGE';
  readonly severity: 'info' | 'warning' | 'danger';
  readonly title: string;
  readonly detail: string;
}

export interface ActionPreview {
  readonly revision: number;
  readonly legal: boolean;
  readonly reason?: RuleViolation;
  readonly actionType: string;
  readonly cardId?: ID;
  readonly method?: CombatMethod;
  readonly hpBefore: number;
  readonly hpAfter: number;
  readonly hpDelta: number;
  readonly guardBefore: number;
  readonly guardAfter: number;
  readonly guardDelta: number;
  readonly goldDelta: number;
  readonly scoreDelta: number;
  readonly capBefore: number | null;
  readonly capAfter: number | null;
  readonly weaponPowerEffective: number | null;
  readonly weaponBreaks: boolean;
  readonly usesQuicksilverHilt: boolean;
  readonly lethal: boolean;
  readonly cleanKill: boolean;
  readonly savedByPhoenixAsh: boolean;
  readonly triggers: readonly CalculationStep[];
  readonly warnings: readonly PreviewWarning[];
  readonly summary: string;
  readonly capDropLostTargets: readonly string[];
  readonly capDropLostCardIds: readonly ID[];
  readonly replacesWeapon: boolean;
  readonly discardedSlainCount: number;
  readonly effectiveHeal: number;
  readonly actualHeal: number;
  readonly overheal: number;
}

export type RuleViolation =
  | 'INVALID_PHASE'
  | 'STALE_REVISION'
  | 'CARD_NOT_FOUND'
  | 'CARD_NOT_IN_ROOM'
  | 'CARD_CONCEALED'
  | 'WRONG_CARD_KIND'
  | 'NO_WEAPON_EQUIPPED'
  | 'WEAPON_CAP_EXCEEDED'
  | 'AVOID_NOT_ALLOWED'
  | 'AVOID_CONSECUTIVE'
  | 'AVOID_AFTER_COMMIT'
  | 'AVOID_TERMINAL_ROOM'
  | 'AVOID_BOSS_FORBIDDEN'
  | 'EMPTY_DRAW_PILE'
  | 'CONSUMABLE_MISSING'
  | 'CONSUMABLE_INVALID_TARGET'
  | 'CONSUMABLE_NOT_USEFUL'
  | 'EXCHANGE_ALREADY_USED'
  | 'EXCHANGE_REQUIRES_PRECOMMIT'
  | 'EXCHANGE_REQUIRES_COMMIT'
  | 'BELT_FULL'
  | 'RELIC_SLOTS_FULL'
  | 'DUPLICATE_RELIC'
  | 'OFFER_NOT_FOUND'
  | 'OFFER_SOLD'
  | 'INSUFFICIENT_GOLD'
  | 'REROLL_LIMIT'
  | 'SERVICE_LIMIT'
  | 'BANISH_LIMIT'
  | 'TARGET_NOT_ELIGIBLE'
  | 'CAMPFIRE_ALREADY_CHOSEN'
  | 'SCOUT_SWAP_USED'
  | 'ALREADY_TERMINAL';

export interface RunConfig {
  readonly seed: Seed;
  readonly mode: GameMode;
  readonly challengeId?: ChallengeId;
  readonly stake?: StakeId;
  readonly classId?: ClassId;
  readonly tutorial?: boolean;
}

export interface PublicDeckTracker {
  readonly drawPileCount: number;
  readonly discardCount: number;
  readonly totalFloorCards: number;
  readonly remainingMonstersByRank: Readonly<Record<number, number>>;
  readonly remainingWeaponsByRank: Readonly<Record<number, number>>;
  readonly remainingPotionsByRank: Readonly<Record<number, number>>;
  readonly remainingMonsterThreat: number;
  readonly remainingWeaponCount: number;
  readonly remainingPotionCount: number;
  readonly discardedCards: readonly CardInstance[];
  readonly activeBossId: BossId | null;
  readonly topRevealedDrawCards: readonly CardInstance[];
  readonly roomConcealedCount: number;
  readonly weaponHasNoPublicTargets: boolean;
}

export interface BanishImpactPreview {
  readonly cardIdentity: CardIdentity;
  readonly threatRemoved: number;
  readonly nextFloor: number;
  readonly currentCards: number;
  readonly nextCards: number;
  readonly currentRooms: number;
  readonly nextRooms: number;
  readonly currentTerminalSize: number;
  readonly nextTerminalSize: number;
  readonly mourningBellImpact: string | null;
}

export interface MetaProfile {
  readonly schemaVersion: number;
  readonly embers: number;
  readonly totalEmbersEarned: number;
  readonly totalRuns: number;
  readonly classicWins: number;
  readonly descentWins: number;
  readonly bloodMoonWins: number;
  readonly classicBestOfficial: number | null;
  readonly classicBestStrict: number | null;
  readonly classicStreak: number;
  readonly classicBestStreak: number;
  readonly descentBestScore: number | null;
  readonly endlessBestFloor: number;
  readonly endlessBestScore: number | null;
  readonly barehandedKillsLifetime: number;
  readonly hpRestoredLifetime: number;
  readonly roomsAvoidedLifetime: number;
  readonly unlockedClasses: readonly ClassId[];
  readonly unlockedCosmetics: readonly string[];
  readonly discoveredRelics: readonly RelicId[];
  readonly defeatedBosses: readonly BossId[];
  readonly discoveredEnchantments: readonly EnchantmentId[];
  readonly discoveredConsumables: readonly ConsumableId[];
  readonly achievements: readonly AchievementId[];
  readonly masteryBadges: readonly ClassId[];
  readonly completedChallenges: readonly ChallengeId[];
  readonly highestStakeByClass: Readonly<Partial<Record<ClassId, StakeId>>>;
  readonly bestScoreByClass: Readonly<Partial<Record<ClassId, number>>>;
  readonly bestScoreByChallenge: Readonly<Partial<Record<ChallengeId, number>>>;
  readonly tutorialCompleted: boolean;
  readonly dailyClassicResults: Readonly<Record<string, { readonly score: number; readonly outcome: 'victory' | 'defeat'; readonly seed: Seed }>>;
  readonly dailyDescentResults: Readonly<Record<string, { readonly score: number; readonly outcome: 'victory' | 'defeat'; readonly seed: Seed; readonly classId: ClassId; readonly floorReached: number }>>;
  readonly recentRuns: readonly RunHistoryRecord[];
}

export interface RunHistoryRecord {
  readonly id: string;
  readonly finishedAt: string;
  readonly mode: GameMode;
  readonly challengeId: ChallengeId | null;
  readonly isEndless: boolean;
  readonly stake: StakeId;
  readonly classId: ClassId | null;
  readonly seed: Seed;
  readonly floorReached: number;
  readonly outcome: 'victory' | 'defeat';
  readonly score: number;
  readonly relics: readonly RelicId[];
}

export interface SaveEnvelope<T> {
  readonly schemaVersion: number;
  readonly rulesVersion: string;
  readonly contentVersion: string;
  readonly savedAt: string;
  readonly checksum: string;
  readonly payload: T;
}

export type CosmeticCardBackId =
  | 'default'
  | 'ashen-seal'
  | 'bone-orchard'
  | 'moonlit-chapel'
  | 'raster-bloom'
  | 'neon-serpent'
  | 'afterimage'
  | 'cipherwheel'
  | 'black-circuit'
  | 'ghost-signal'
  | 'imperial-rose'
  | 'sovereign-crest'
  | 'celestial-filigree';

export type CosmeticLanternFrameId =
  | 'default'
  | 'wrought-iron'
  | 'bone-cathedral'
  | 'plasma-cage'
  | 'prism-core'
  | 'signal-beacon'
  | 'quantum-coil'
  | 'gilded-laurel'
  | 'crown-jewel';

export type CosmeticTableTrimId =
  | 'default'
  | 'iron-rivets'
  | 'gothic-arch'
  | 'laserline'
  | 'spectrum-rail'
  | 'copper-trace'
  | 'data-lattice'
  | 'brass-inlay'
  | 'ivory-scrollwork';

export interface CosmeticLoadout {
  readonly cardBackId: CosmeticCardBackId;
  readonly lanternFrameId: CosmeticLanternFrameId;
  readonly tableTrimId: CosmeticTableTrimId;
  readonly masteryBadgeId: ClassId | null;
}

export type AnimationSpeed = 'normal' | 'fast' | 'instant';

export interface UserSettings {
  readonly schemaVersion: number;
  readonly themeId: 'crypt' | 'neon' | 'grid' | 'velvet';
  readonly cosmetics: CosmeticLoadout;
  readonly masterVolume: number;
  readonly effectsVolume: number;
  readonly musicVolume: number;
  readonly muted: boolean;
  readonly heartbeatEnabled: boolean;
  readonly animationSpeed: AnimationSpeed;
  readonly reducedMotion: boolean;
  readonly disableShake: boolean;
  readonly disableParticles: boolean;
  readonly disableScanlines: boolean;
  readonly highContrast: boolean;
  readonly largerNumerals: boolean;
  readonly confirmLethal: boolean;
  readonly showHints: boolean;
}
