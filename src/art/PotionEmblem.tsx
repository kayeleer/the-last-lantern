import { useSvgId, type SvgProps } from './shared';

const bodies = [
  'Q-27-23-27-7V47Q-27 58-15 58H15Q27 58 27 47V-7Q27-23 13-25',
  'L-35-8V47L-22 58H22L35 47V-8L13-25',
  'C-61-1-47 58 0 58C47 58 61-1 13-25',
  'L-47 39Q-53 58-33 58H33Q53 58 47 39L13-25',
  'L-46-4-40 39-20 58H20L40 39 46-4 13-25',
  'Q-55-18-48 13L-34 50-17 58H17L34 50 48 13Q55-18 13-25',
  'C-61-33-61 26-35 43L-25 58H25L35 43C61 26 61-33 13-25',
  'L-54-2-49 30-19 58H19L49 30 54-2 13-25',
  'C-28-36-68-17-49 17Q-47 49 0 62Q47 49 49 17C68-17 28-36 13-25',
];
export function PotionEmblem({rank, uid, ...props}: SvgProps & {rank:number}) {
  const id = useSvgId(uid);
  const level = Math.min(10,Math.max(2,rank));
  const top = 52 - level*6;
  const shape = 'M-13-54V-25'+bodies[level-2]+'V-54Z';
  return <svg viewBox="-80 -80 160 160" aria-hidden="true" color="var(--potion)" {...props}>
    <defs><clipPath id={id}><path d={shape}/></clipPath></defs>
    <g stroke="currentColor" strokeWidth="5" strokeLinejoin="round" fill="var(--card-stock)">
      <path d={shape}/>
      <path d="M-13-54L-15-68H15L13-54Z" fill="currentColor"/>
      <path d="M-19-54H19V-43H-19Z"/>
    </g>
    <g clipPath={'url(#'+id+')'}>
      <path d={shape} fill="currentColor" opacity=".1"/>
      <path d={'M-60 '+top+'q20-7 42 0t40 0t40 0V70H-60Z'} fill="currentColor"/>
      <path d={'M-57 '+(top+5)+'q20-7 40 0t40 0t40 0'} fill="none" stroke="var(--card-stock)" strokeWidth="2"/>
      <path d="M-8-38V-23Q-43-7-32 21M-19-11L-21 12" fill="none" stroke="var(--card-stock)" strokeWidth="5" strokeLinecap="round"/>
      <path d="M-19-7L-21 12M-6-39V-25" fill="none" stroke="currentColor" strokeWidth="3"/>
      {[[-9,44,4],[10,32,3],[-3,20,2],[17,48,2]].map(([x,y,r]) =>
        <circle key={y} cx={x} cy={y} r={r} fill={y < top ? 'currentColor':'var(--card-stock)'}/>)}
      {rank >= 8 && <path d="M-44 25L0 52 44 25M-40 16L0 44 40 16" fill="none" stroke="var(--card-stock)" strokeWidth="2"/>}
    </g>
    <path d="M-14-34Q14-26 32-31L42-13M-14-31L15-39" fill="none" stroke="currentColor" strokeWidth="3"/>
    <path d="M42-20L56-9 44 12 30 4 34-16Z" stroke="currentColor" strokeWidth="3" fill="var(--card-stock)"/>
    <path d="M43-10L47-4 42 3 38-4Z" fill="currentColor"/>
  </svg>;
}
