import type { CosmeticTableTrimId } from '../engine/types';
import type { SvgProps } from './shared';

const trim: Record<CosmeticTableTrimId,string> = {
  default:'M5 83V5H83M12 36V12H36M16 16L25 19 19 25Z',
  'iron-rivets':'M5 90V5H90M11 71V11H71M22 16A6 6 0 1 1 21.9 16M18 22H26M50 15A3 3 0 1 1 49.9 15M18 47A3 3 0 1 1 17.9 47',
  'gothic-arch':'M6 96V6H96M12 96Q12 28 36 12Q28 36 96 12M12 64Q31 24 64 12M16 16L23 13 16 23Z',
  laserline:'M4 92V32L32 4H92M11 66V36L36 11H66M12 20L20 12M73 11H90M11 73V90',
  'spectrum-rail':'M4 83V24L24 4H83M10 83V28L28 10H83M16 83V32L32 16H83M22 83V36L36 22H83',
  'copper-trace':'M6 91V20L20 6H91M13 62V26H26V13H62M17 14A3 3 0 1 1 16.9 14M10 62H16V68H10ZM62 10H68V16H62Z',
  'data-lattice':'M4 4H91M4 4V91M4 13H66M13 4V66M4 22H51M22 4V51M4 31H37M31 4V37M44 4V22M4 44H22',
  'brass-inlay':'M5 90V5H90M10 90V35Q35 35 35 10H90M11 11L29 14 14 29ZM15 15L21 17 17 21Z',
  'ivory-scrollwork':'M6 91Q6 3 34 10C65 20 24 40 26 19Q26 11 91 6M6 6Q34 7 16 45Q12 58 24 54Q33 50 24 43M11 77Q33 30 77 11',
};
export function TableTrimOverlay({trimId='default',uid:_uid,style,...props}:SvgProps & {trimId?: CosmeticTableTrimId}) {
  return <svg width="100%" height="100%" aria-hidden="true" {...props} style={{position:'absolute',inset:0,pointerEvents:'none',color:'var(--gold)',opacity:.46,...style}}>
    <rect x="0" y="0" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="3"/>
    {[0,1,2,3].map(i=><svg key={i} x={i%2?'100%':0} y={i>1?'100%':0} overflow="visible" width="1" height="1">
      <path transform={'scale('+(i%2?-1:1)+' '+(i>1?-1:1)+')'} d={trim[trimId]} strokeWidth="1.6" stroke="currentColor" fill="none"/>
    </svg>)}
  </svg>;
}
