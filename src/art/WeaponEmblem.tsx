import { spokes, type SvgProps } from './shared';

const blades = [
  'M-8 20V-33L-5-29-3-46Q15-19 9 20Z',
  'M-9 20L-7-35 0-59 9-35 9 20Z',
  'M-8-53H8L39-65Q55-40 44-12L12-29H-17V-48Z',
  'M-12 20L-11-39 0-68 11-39 12 20Z',
  'M-12 20Q5-23-3-71Q35-53 12 20Z',
  'M-9-57L-43-69Q-66-38-43-8L-8-27H8L43-8Q66-38 43-69L9-57 0-73Z',
  'M-12 20L-17 8-12 2-13-49 0-77 13-49 12 2 17 8 12 20Z',
  'M-14 20L-21-4-13 0-15-39 0-79 15-39 13 0 21-4 14 20Z',
  'M-13 20L-23-8-14-3-17-24-11-21-15-44 0-81 15-44 11-21 17-24 14-3 23-8 13 20Z',
];
export function WeaponEmblem({rank, uid: _uid, ...props}: SvgProps & {rank:number}) {
  const axe = rank === 4 || rank === 7;
  const reach = 12 + 2.5*rank;
  return <svg viewBox="-84 -84 168 168" color="var(--weapon)" aria-hidden="true" {...props}>
    {rank === 10 && <path d={spokes(24,48,68)} fill="none" stroke="currentColor" strokeWidth="2"/>}
    <g transform="rotate(40)" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round">
      <path d={axe ? 'M-6 57L-4-48H5L7 57Z':'M-7 19H7V58H-7Z'}/>
      <path d={blades[Math.min(8, Math.max(0, rank-2))]}/>
      <path fill="var(--card-stock)" stroke="none" d={axe ? 'M34-60Q47-40 40-20L32-27Q40-39 34-60ZM-3-27H1L-1 21Z' :
        rank === 6 ? 'M-6 14Q7-30 2-61Q16-31 1 14Z' : 'M0 14L-1 '+(-30-rank*3.8)+' '+(rank*.7+1)+' 13Z'}/>
      {rank === 7 && <path fill="var(--card-stock)" stroke="none" d="M-38-61Q-54-40-41-19L-35-26Q-45-40-38-61Z"/>}
      {!axe && <path d={rank > 6 ? 'M-36 6L-25 15H25L36 6 33 22 13 27 0 33-13 27-33 22Z'
        : 'M-'+reach+' 15H'+reach+'V23H-'+reach+'Z'}/>}
      <path stroke="var(--card-stock)" strokeWidth="2" fill="none" d="M-6 34L6 30M-6 41L6 37M-6 48L6 44M-6 55L6 51"/>
      <path d={rank > 5 ? 'M-11 61L0 53 11 61 0 74Z':'M-8 57H8V65H-8Z'}/>
      {rank > 5 && <path d="M0 56L5 62 0 68-5 62ZM0 12L8 21 0 29-8 21Z" stroke="var(--card-stock)" strokeWidth="2"/>}
      {rank > 7 && <path d="M-8-26L0-35 8-26 0-17ZM-7-15L0-8 7-15" stroke="var(--card-stock)" strokeWidth="1.7" fill="none"/>}
    </g>
  </svg>;
}
