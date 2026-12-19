import type { CosmeticCardBackId } from '../engine/types';
import { useTheme, type ThemeId } from '../themes';
import { spokes, useSvgId, type SvgProps } from './shared';

const seals: Record<CosmeticCardBackId,string> = {
  default:'M-19-17H19L14 21H-14ZM-24-18L0-34 24-18M-22 28H22M0-10Q-18 9 0 14Q16 8 0-10Z',
  'ashen-seal':'M0-39L8-14Q37 3 12 28L0 35-15 28Q-37 8-21-15L-16 0ZM0-6Q-16 12 0 21Q14 13 0-6Z',
  'bone-orchard':'M-23-5C-40-48 40-48 23-5L14 2V13H-14V2ZM-17-13L-6-8-12-3ZM17-13L6-8 12-3ZM-29 34L29 15M-29 15L29 34M0 5V13',
  'moonlit-chapel':'M-24 30V-4L0-33 24-4V30ZM-9 30V10Q0-7 9 10V30M0-22V-8M-6-16H6M-36 30H36M-34 26V-10M34 26V-10',
  'raster-bloom':'M-8-36H8V-19H24V-9H36V9H24V19H8V36H-8V19H-24V9H-36V-9H-24V-19H-8ZM-9-9H9V9H-9Z',
  'neon-serpent':'M27-14Q8-44-18-24Q-36-6 1 0T17 26Q-4 39-29 16M30-13L15-10 9-24ZM27-9L34-3M-25 16L-20 25',
  afterimage:'M-36 0L-11-29 14 0-11 29ZM-12 0L13-29 38 0 13 29ZM0-34V34',
  cipherwheel:spokes(12,22,35)+'M-20 0L0-20 20 0 0 20ZM-7 0H7M0-7V7',
  'black-circuit':'M-34-24H-12V-12M34-24H12V-12M-34 24H-12V12M34 24H12V12M-14-14H14V14H-14ZM-5-5H5V5H-5ZM-34 0H-14M14 0H34',
  'ghost-signal':'M-35-16Q-46 0-35 16M35-16Q46 0 35 16M-21 30V-8C-21-36 21-36 21-8V30L10 20 0 30-10 20ZM-9-6V2M9-6V2',
  'imperial-rose':'M0-36Q25-32 21-19Q43-6 25 10Q30 31 8 26Q0 43-12 27Q-36 31-26 10Q-45-8-21-20Q-20-37 0-36ZM-15-8Q9-28 15-4T-10 12Q-22-2 1-5L5 4Z',
  'sovereign-crest':'M-28-16L-35-34-11-22 0-37 11-22 35-34 28-16ZM-27-8H27V10Q21 29 0 38Q-21 29-27 10ZM0-7V34M-26 6H26',
  'celestial-filigree':'M0-42L7-9 33-22 13 0 33 22 7 9 0 42-7 9-33 22-13 0-33-22-7-9ZM0-7L6 0 0 7-6 0Z',
};
export function CardBack({backId='default',themeId,uid,...props}:SvgProps & {
  backId?: CosmeticCardBackId; themeId?: ThemeId;
}) {
  const id = useSvgId(uid);
  const active = useTheme();
  const theme = themeId ?? active.id;
  const line = theme === 'grid' ? 'var(--weapon)' : theme === 'neon' ? 'var(--relic)' : 'var(--gold)';
  const pattern = backId === 'default' ? Math.max(0, ['crypt','neon','grid','velvet'].indexOf(theme)) :
    Math.max(0, Math.floor((Object.keys(seals).indexOf(backId)-1)/3));
  return <svg viewBox="0 0 200 280" width="100%" height="100%" aria-hidden="true" {...props}>
    <defs><pattern id={id} width="24" height="24" patternUnits="userSpaceOnUse">
      <path d={['M0 0L24 24M24 0L0 24M9 12L12 9 15 12 12 15Z','M0 4H24M0 10H24M0 16H24M0 22H24','M0 4H12V16H24M0 22H6V12M18 0V8H24','M0 12Q12 12 12 0Q12 12 24 12Q12 12 12 24Q12 12 0 12Z'][pattern]} stroke={line} fill="none"/>
    </pattern></defs>
    <rect x="1" y="1" width="198" height="278" rx={theme==='grid'?1:13} fill="var(--card-back)" stroke={line} strokeWidth="2"/>
    <rect x="8" y="8" width="184" height="264" rx="8" fill={'url(#'+id+')'} opacity=".24"/>
    <g stroke={line} fill="none" strokeLinejoin="round" transform="translate(100 140)">
      <rect x="-91" y="-131" width="182" height="262" rx="6" strokeWidth="2"/>
      <path d="M-86-96Q-51-96-51-126H51Q51-96 86-96V96Q51 96 51 126H-51Q-51 96-86 96Z"/>
      <path d="M0-118L78 0 0 118-78 0ZM0-103L72 0 0 103-72 0ZM-8-96L0-108 8-96 0-84ZM-8 96L0 108 8 96 0 84Z" strokeWidth="2"/>
      <circle r="62" fill="var(--card-back)" strokeWidth="3"/>
      <path d={spokes(48,51,58)} strokeWidth="2"/>
      <circle r="47"/><path d={seals[backId] ?? seals.default} strokeWidth="3.8" strokeLinecap="round"/>
      {[0,180].map(a=><path key={a} transform={'rotate('+a+')'} d="M-79-119L-66-113-79-107-85-113ZM79-119L66-113 79-107 85-113Z" fill={line}/>)}
    </g>
  </svg>;
}
