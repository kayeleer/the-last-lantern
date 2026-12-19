import type { CardInstance } from '../engine/types';
import { getTheme, useTheme, type ThemeId } from '../themes';
import { CardFrame } from './CardFrame';
import { MonsterEmblem } from './MonsterEmblem';
import { PotionEmblem } from './PotionEmblem';
import { WeaponEmblem } from './WeaponEmblem';
import { SuitGlyph } from './SuitGlyph';
import { spokes, type SvgProps } from './shared';

export interface CardFaceProps extends SvgProps {
  card: Pick<CardInstance,'id'|'kind'|'suit'|'rank'|'enchantment'> & Partial<Pick<CardInstance,'elite'>>;
  themeId?: ThemeId;
  effectivePower?: number;
  effectiveHeal?: number;
  effectiveValue?: number;
  name?: string;
  showName?: boolean;
  keyword?: string;
}
export function CardFace({ card, uid, themeId, effectivePower, effectiveHeal, effectiveValue, name,
  showName = true, keyword, ...props }: CardFaceProps) {
  const current = useTheme();
  const theme = themeId ? getTheme(themeId) : current;
  const v = theme.vocabulary;
  const { rank, suit, kind, enchantment, elite } = card;
  const label = name ?? ({clubs:v.monsterNamesClubs, spades:v.monsterNamesSpades,
    diamonds:v.weaponNames, hearts:v.potionNames})[suit][rank] ?? v[kind];
  const value = effectiveValue ?? (kind === 'weapon' ? effectivePower : effectiveHeal);
  const modified = value != null && value !== rank;
  const caption = (keyword ?? (elite ? '★ ' + elite : v[kind])).toUpperCase();
  const color = 'var(--'+kind+')';
  const scope = uid ?? card.id;
  const badge = <g fill={color} textAnchor="middle">
    <text className="card-numeral" x="34" y="48" fontFamily="var(--number-font)" fontWeight="800" fontSize="33"
      fill={'color-mix(in srgb, '+color+' 87%, var(--ink))'}>{rank}</text>
    <SuitGlyph suit={suit} x="23" y="53" width="22" height="22" color={color}/>
  </g>;
  const place = {x:28,y:56,width:144,height:144,rank};
  return <CardFrame themeId={theme.id} uid={scope} enchantment={enchantment}
    role="img" aria-label={[label, rank, suit, elite && 'elite '+elite, caption, enchantment, modified && 'effective '+value].filter(Boolean).join(', ')}
    data-kind={kind} data-elite={elite ?? undefined} {...props}>
    <g transform="translate(100 128)" stroke={color} fill="none">
      <circle r="66" fill={color} fillOpacity=".045" strokeOpacity=".35"/>
      <circle r="62" strokeDasharray="1 4" strokeOpacity=".6"/>
      <path d={spokes(32,68,72)} opacity=".4"/>
      <path d="M-40-59Q0-87 40-59M-40 59Q0 87 40 59M-7-72L0-80 7-72 0-64ZM-5 72L0 77 5 72 0 67Z" fill={color} fillOpacity=".18"/>
    </g>
    {badge}<g transform="rotate(180 100 140)">{badge}</g>
    {suit === 'clubs' || suit === 'spades' ? <MonsterEmblem suit={suit} {...place}/> :
      suit === 'diamonds' ? <WeaponEmblem {...place}/> : <PotionEmblem uid={scope} {...place}/>}
    <g textAnchor="middle" fill="var(--ink)">
      <text x="100" y="33" fontFamily="var(--body-font)" letterSpacing="1.25" fontWeight="700"
        fontSize={Math.min(11.5,112/Math.max(1,caption.length))}>{caption}</text>
      {showName && <text x="84" y="226" fontFamily="var(--display-font)" fontWeight="700"
        fontSize={Math.min(18,203/Math.max(1,label.length))}>{label}</text>}
      {enchantment && <text x="84" y="248" fontFamily="var(--body-font)" fontWeight="700" fontSize="12" letterSpacing="1.2">{enchantment.toUpperCase()}</text>}
      {!enchantment && <path d="M43 244H77L84 238 91 244H125M78 244L84 250 90 244" fill="none" stroke={color} strokeWidth="1.4"/>}
      {modified && <g transform="translate(100 184)">
        <rect x="-27" y="-12" width="54" height="26" rx="13" fill="var(--ink)" stroke="var(--card-stock)" strokeWidth="2"/>
        <text y="7" fontFamily="var(--number-font)" fontSize="17" fontWeight="bold" fill="var(--card-stock)">{value}</text>
      </g>}
    </g>
  </CardFrame>;
}
