import type { Suit, ClassId } from '../engine/types';
import type { SvgProps } from './shared';

const shapes: Record<Suit | ClassId, string> = {
  clubs: 'M14 20C3 28-4 10 10 11C2-3 30-3 22 11C36 10 29 28 18 20Q18 26 23 30H9Q14 26 14 20Z',
  spades: 'M16 1C12 7 1 11 2 19Q4 28 14 22Q13 27 9 30H23Q19 27 18 22Q28 28 30 19C31 11 20 7 16 1Z',
  diamonds: 'M16 0L28 16 16 32 4 16Z',
  hearts: 'M16 30C13 26 1 18 1 11C1 1 12 0 16 8C20 0 31 1 31 11C31 18 19 26 16 30Z',
  warden: 'M16 1L29 6V15Q28 24 16 31Q4 24 3 15V6ZM14 7V13H8V17H14V25H18V17H24V13H18V7Z',
  pugilist: 'M3 16V8H8V15H10V5H15V14H17V4H22V14H24V7H29V19L24 25V30H9V24ZM7 17L12 22H21V17Z',
  apothecary: 'M9 2H23V6H21V13L30 27L27 30H5L2 27L11 13V6H9ZM14 6V14L11 19H21L18 14V6ZM13 23H9V26H13Z',
  cutpurse: 'M2 29L9 17 5 13 8 10 12 14 30 1 23 17 16 19 20 23 17 26 13 22 5 31ZM16 15L21 14 25 8Z',
  hexblade: 'M16 1L22 10 19 23H24V26H18V31H14V26H8V23H13L10 10ZM16 7L14 14 16 20 18 14Z',
  gambler: 'M4 8A4 4 0 0 1 8 4H24A4 4 0 0 1 28 8V24A4 4 0 0 1 24 28H8A4 4 0 0 1 4 24ZM10 10A2 2 0 1 0 10.1 10ZM22 10A2 2 0 1 0 22.1 10ZM16 16A2 2 0 1 0 16.1 16ZM10 22A2 2 0 1 0 10.1 22ZM22 22A2 2 0 1 0 22.1 22Z',
};
export function SuitGlyph({ suit, uid: _uid, ...props }: SvgProps & { suit: Suit | ClassId }) {
  return <svg viewBox="0 0 32 32" width="1em" height="1em" aria-hidden="true" {...props}>
    <path d={shapes[suit]} fill="currentColor" fillRule="evenodd"/>
  </svg>;
}
export function ClassGlyph({ classId, ...props }: SvgProps & { classId: ClassId }) {
  return <SuitGlyph suit={classId} {...props}/>;
}
