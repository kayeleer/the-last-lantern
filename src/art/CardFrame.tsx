import type { EnchantmentId } from '../engine/types';
import { useTheme, type ThemeId } from '../themes';
import { useSvgId, type SvgProps } from './shared';

const corners: Record<ThemeId, string> = {
  crypt: 'M5 43V14L14 5H43L31 11H16L11 16V31ZM9 9L14 14M43 9L48 5 53 9 48 13ZM9 43L13 48 9 53 5 48Z',
  neon: 'M6 58V17L17 6H58L51 12H20L12 20V51ZM17 19L20 16H40L37 19ZM63 6H73L67 12H57Z',
  grid: 'M3 58V18L18 3H59L53 9H21L9 21V52ZM14 31V24L24 14H46M44 12H48V16H44ZM63 3H69L63 9H57Z',
  velvet: 'M6 63Q19 50 10 24Q8 8 24 10Q50 19 63 6Q48 10 28 6Q4 1 5 23Q10 48 6 63ZM11 11Q17 0 26 11Q20 17 11 11ZM11 11Q0 17 11 26Q17 20 11 11ZM59 11Q65 2 73 8Q68 14 59 11Z',
};
const symbols: Record<EnchantmentId,string> = {
  temper:'M-7 5L4-6M-3-6L4-9 9-4 6 3Z', serrate:'M-9 5L-6-5-2 2 2-6 5 1 9-6',
  ward:'M0-9L8-6V0Q7 6 0 9Q-7 6-8 0V-6Z', brew:'M-4-8H4M-2-8V-2L-8 7H8L2-2V-8M-5 3H5',
  cleanse:'M0-9V9M-9 0H9M-5-5L5 5M-5 5L5-5', echo:'M-7-7L0 0-7 7M1-7L8 0 1 7',
  gild:'M0-9L8 0 0 9-8 0ZM0-3V3', vampiric:'M0-9Q-14 7 0 8Q14 7 0-9ZM-3 2L-1 5',
  weaken:'M-7-6L0 0 7-6M-7 2L0 8 7 2',
};

export interface CardFrameProps extends SvgProps { themeId?: ThemeId; enchantment?: EnchantmentId | null }
export function CardFrame({ themeId, uid, enchantment, children, ...props }: CardFrameProps) {
  const active = useTheme();
  const theme = themeId ?? active.id;
  const id = useSvgId(uid);
  const shape = theme === 'grid' ? 'M17 1H183L199 17V263L183 279H17L1 263V17Z'
    : 'M15 1H185Q199 1 199 15V265Q199 279 185 279H15Q1 279 1 265V15Q1 1 15 1Z';
  return <svg viewBox="0 0 200 280" width="100%" height="100%" {...props}>
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2=".45" y2="1">
        <stop stopColor="var(--card-stock)"/><stop offset=".58" stopColor="var(--card-stock)"/>
        <stop offset="1" stopColor="var(--card-stock-alt)"/>
      </linearGradient>
      {enchantment && <clipPath id={id+'-clip'}><path d={shape}/></clipPath>}
    </defs>
    <path d={shape} fill={'url(#'+id+')'} stroke="var(--card-border)" strokeWidth="2"/>
    <g fill="var(--card-border)" stroke="var(--card-border)" strokeWidth=".9">
      <path d={shape} fill="none" transform="translate(8 8) scale(.92 .943)" opacity=".8"/>
      {['','translate(200 0) scale(-1 1)','translate(0 280) scale(1 -1)','translate(200 280) scale(-1 -1)'].map(t =>
        <path key={t} d={corners[theme]} transform={t}/>)}
    </g>
    {children}
    {enchantment && <>
      <g clipPath={'url(#'+id+'-clip)'} pointerEvents="none">
        <path className="foil-sheen" d="M-150 280L-30 0H22L-98 280Z" fill="white" opacity=".22"/>
      </g>
      <g transform="translate(164 36)" strokeLinejoin="round">
        <path d="M-14-14H14V10L0 18-14 10Z" fill="var(--table-deep)" stroke="var(--relic)" strokeWidth="2"/>
        <path d={symbols[enchantment]} fill="none" stroke="var(--relic)" strokeWidth="2.6" strokeLinecap="round"/>
      </g>
    </>}
  </svg>;
}
