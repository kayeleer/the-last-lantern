import type { ConsumableId } from '../engine/types';
import type { SvgProps } from './shared';

const paths: Record<ConsumableId, string> = {
  'stone-skin': 'M16 2L29 7 26 22 16 30 6 22 3 7ZM3 7L12 12 16 2M12 12L15 21 6 22M15 21L26 22M15 21L22 13 29 7',
  'healing-salve': 'M7 4H25V10H7ZM9 10L5 15V28H27V15L23 10M16 14V24M11 19H21',
  'reforge-scroll': 'M9 4H28V11H23M9 4Q4 4 6 12V24H2Q2 29 7 29H20Q24 29 23 24V9Q23 4 28 4M6 24H23M10 20L18 12M13 10L20 17',
  'smoke-bomb': 'M15 8A11 11 0 1 1 14.9 8ZM15 8Q16 1 23 5M25 3L27 1M26 7H30M7 20Q6 16 11 13',
  'oracles-eye': 'M2 16Q16-3 30 16Q16 35 2 16ZM16 10A6 6 0 1 1 15.9 10ZM16 14V18M16 2V5M16 27V30',
  'transposition': 'M3 10H28L21 3M28 10L21 17M29 22H4L11 15M4 22L11 29',
  'execution-seal': 'M16 3A13 13 0 1 1 15.9 3ZM9 9L23 23M23 9L9 23M10 6L6 10M22 6L26 10',
  'phoenix-ash': 'M16 30L9 19 3 16 1 5 12 14 16 2 20 14 31 5 29 16 23 19ZM10 25L5 27M22 25L27 27M16 16V22',
};

export function ConsumableIcon({ consumableId, uid: _uid, ...props }: SvgProps & { consumableId: ConsumableId }) {
  return <svg viewBox="0 0 32 32" width="1em" height="1em" fill="none" stroke="currentColor"
    strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" {...props}>
    <path d={paths[consumableId]}/>
  </svg>;
}
