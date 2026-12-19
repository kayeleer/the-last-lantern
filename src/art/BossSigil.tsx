import type { BossId } from '../engine/types';
import type { SvgProps } from './shared';

const paths: Record<BossId, string> = {
  'gaoler': 'M4 26V10L16 3 28 10V26L16 30ZM8 9V24M13 6V27M19 6V27M24 9V24M4 14H28M4 21H28',
  'veiled-widow': 'M2 29L6 9 16 2 26 9 30 29 23 24 16 29 9 24ZM7 13L16 7 25 13 16 21ZM11 14L14 15M21 14L18 15M16 21V29',
  'rust-king': 'M7 12L3 3 12 8 16 1 20 8 29 3 25 12ZM7 12L5 20 12 29H20L27 20 25 12M10 17L14 19M22 17L18 19M13 29V24M19 29V24',
  'leech-saint': 'M16 2A14 14 0 1 1 15.9 2ZM16 6Q-1 23 16 27Q33 23 16 6ZM10 17L14 19M22 17L18 19M13 22L16 27 19 22',
  'twin-executioners': 'M4 29L26 5M28 29L6 5M6 3L14 9 7 18 2 10ZM26 3L18 9 25 18 30 10ZM10 22L16 19 22 22 16 30Z',
  'toll-collector': 'M5 27V12Q16-5 27 12V27L16 22ZM5 13H27M10 17L13 18M22 17L19 18M16 21A5 5 0 1 1 15.9 21ZM16 25V27',
  'mourning-bell': 'M3 25L7 18Q5 5 16 5Q27 5 25 18L29 25ZM13 26Q16 33 19 26M16 5V1M10 13L14 16M22 13L18 16M16 18L13 24',
  'hollow-king': 'M6 11L2 2 11 7 16 1 21 7 30 2 26 11ZM6 11L3 21 16 31 29 21 26 11M16 14L22 20 16 27 10 20ZM2 13L7 16M30 13L25 16',
};

export function BossSigil({ bossId, uid: _uid, ...props }: SvgProps & { bossId: BossId }) {
  return <svg viewBox="0 0 32 32" width="1em" height="1em" fill="none" stroke="currentColor"
    strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" {...props}>
    <path d={paths[bossId]}/>
  </svg>;
}
