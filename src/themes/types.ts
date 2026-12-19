export type ThemeId = 'crypt' | 'neon' | 'grid' | 'velvet';

export interface ThemeTokens {
  readonly table: string;
  readonly tableDeep: string;
  readonly tableRaised: string;
  readonly panel: string;
  readonly panelBorder: string;
  readonly cardStock: string;
  readonly cardStockAlt: string;
  readonly cardBack: string;
  readonly cardBorder: string;
  readonly ink: string;
  readonly inkMuted: string;
  readonly text: string;
  readonly textMuted: string;
  readonly monster: string;
  readonly monsterBg: string;
  readonly weapon: string;
  readonly weaponBg: string;
  readonly potion: string;
  readonly potionBg: string;
  readonly danger: string;
  readonly heal: string;
  readonly guard: string;
  readonly gold: string;
  readonly relic: string;
  readonly focus: string;
  readonly flameCore: string;
  readonly flameOuter: string;
  readonly displayFont: string;
  readonly bodyFont: string;
  readonly numberFont: string;
  readonly cardRadius: string;
  readonly panelRadius: string;
  readonly cardShadow: string;
  readonly activeGlow: string;
}

export interface VocabularyPack {
  readonly monster: string;
  readonly weapon: string;
  readonly potion: string;
  readonly relic: string;
  readonly consumable: string;
  readonly room: string;
  readonly floor: string;
  readonly avoid: string;
  readonly armed: string;
  readonly barehanded: string;
  readonly guard: string;
  readonly gold: string;
  readonly merchant: string;
  readonly campfire: string;
  readonly monsterNamesClubs: Readonly<Record<number, string>>;
  readonly monsterNamesSpades: Readonly<Record<number, string>>;
  readonly weaponNames: Readonly<Record<number, string>>;
  readonly potionNames: Readonly<Record<number, string>>;
}

export interface SynthPalette {
  readonly rootHz: number;
  readonly scale: readonly number[];
  readonly primaryWave: OscillatorType;
  readonly secondaryWave: OscillatorType;
  readonly detuneCents: number;
  readonly slideLowpassHz: number;
  readonly snapHighpassHz: number;
  readonly reverbSeconds: number;
  readonly ambientTempo: number;
  readonly ambientChords: readonly (readonly number[])[];
}

export interface AmbientDefinition {
  readonly kind: 'embers' | 'plasma' | 'grid-rain' | 'velvet-shimmer';
  readonly particleColors: readonly string[];
  readonly glowColor: string;
  readonly secondaryGlowColor: string;
  readonly density: number;
}

export interface ThemeOverlays {
  readonly scanlines: boolean;
  readonly vignette: number;
  readonly grain: number;
  readonly bloom: number;
  readonly chamfered: boolean;
}

export interface ThemeDefinition {
  readonly id: ThemeId;
  readonly name: string;
  readonly subtitle: string;
  readonly description: string;
  readonly tokens: ThemeTokens;
  readonly vocabulary: VocabularyPack;
  readonly synth: SynthPalette;
  readonly ambient: AmbientDefinition;
  readonly overlays: ThemeOverlays;
  readonly motionScale: number;
}
