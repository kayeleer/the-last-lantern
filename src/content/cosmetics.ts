import type {
  ClassId,
  CosmeticCardBackId,
  CosmeticLanternFrameId,
  CosmeticTableTrimId,
} from '../engine/types';
const backs: CosmeticCardBackId[] = [
  'ashen-seal',
  'bone-orchard',
  'moonlit-chapel',
  'raster-bloom',
  'neon-serpent',
  'afterimage',
  'cipherwheel',
  'black-circuit',
  'ghost-signal',
  'imperial-rose',
  'sovereign-crest',
  'celestial-filigree',
];
const frames: CosmeticLanternFrameId[] = [
  'wrought-iron',
  'bone-cathedral',
  'plasma-cage',
  'prism-core',
  'signal-beacon',
  'quantum-coil',
  'gilded-laurel',
  'crown-jewel',
];
const trims: CosmeticTableTrimId[] = [
  'iron-rivets',
  'gothic-arch',
  'laserline',
  'spectrum-rail',
  'copper-trace',
  'data-lattice',
  'brass-inlay',
  'ivory-scrollwork',
];
const badges: ClassId[] = ['warden', 'pugilist', 'apothecary', 'cutpurse', 'hexblade', 'gambler'];
function items<T extends string>(
  kind: 'card-back' | 'lantern-frame' | 'table-trim' | 'mastery-badge',
  ids: T[],
  costs: number[],
) {
  return ids.map((id, i) => ({
    kind,
    id,
    name: id
      .split('-')
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(' '),
    cost: costs[i % costs.length],
  }));
}
export const COSMETICS = [
  ...items('card-back', backs, [15, 30, 60]),
  ...items('lantern-frame', frames, [35, 75]),
  ...items('table-trim', trims, [25, 50]),
  ...items('mastery-badge', badges, [0]),
];
