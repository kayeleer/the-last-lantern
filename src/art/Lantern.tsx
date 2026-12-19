import type { CosmeticLanternFrameId, LanternStreakTier } from '../engine/types';
import { spokes, useSvgId, type SvgProps } from './shared';

const trims: Record<CosmeticLanternFrameId,string> = {
  default:'M27 50L33 118M93 50L87 118M42 39L60 30 78 39',
  'wrought-iron':'M34 50Q1 42 18 80T27 119Q44 124 34 110M86 50Q119 42 102 80T93 119Q76 124 86 110M42 34Q60 5 78 34',
  'bone-cathedral':'M20 115V35L31 51Q32 25 60 19Q88 25 89 51L100 35V115M29 105V64Q31 45 60 34Q89 45 91 64V105M41 126L48 141 55 126 62 141 69 126 76 141',
  'plasma-cage':'M27 57H16V108H28M93 57H104V108H92M39 50L31 84 39 116M81 50L89 84 81 116M16 68H26M16 94H26M94 68H104M94 94H104',
  'prism-core':'M60 19L104 70 60 142 16 70ZM26 47L60 63 94 47M34 117L60 103 86 117',
  'signal-beacon':'M28 64Q13 80 28 96M19 53Q-6 80 19 107M92 64Q107 80 92 96M101 53Q126 80 101 107M48 36H72',
  'quantum-coil':'M25 50C-28 69 143 69 95 88S-12 108 34 119M95 50C148 69-23 69 25 88S132 108 86 119',
  'gilded-laurel':'M35 122Q5 88 22 45M16 71L6 56Q4 69 16 71M18 92L6 78Q4 91 18 92M26 108L10 99Q12 111 26 108M85 122Q115 88 98 45M104 71L114 56Q116 69 104 71M102 92L114 78Q116 91 102 92M94 108L110 99Q108 111 94 108',
  'crown-jewel':'M31 44L16 16 43 30 60 9 77 30 104 16 89 44ZM60 21L68 32 60 42 52 32ZM35 120L60 142 85 120M19 75L29 60 37 75 29 90ZM101 75L91 60 83 75 91 90Z',
};

export interface LanternProps extends SvgProps {
  hp: number; maxHp?: number; tier?: LanternStreakTier; frameId?: CosmeticLanternFrameId;
}
export function Lantern({hp,maxHp=20,tier='none',frameId='default',uid,...props}:LanternProps) {
  const id=useSvgId(uid);
  const power=Math.min(1,Math.max(0,hp/Math.max(1,maxHp)));
  const aura=['none','spark','kindle','blaze','inferno','radiant'].indexOf(tier);
  return <svg viewBox="0 0 120 150" width="100%" height="100%" role="meter" aria-label={'Lantern · '+tier}
    aria-valuemin={0} aria-valuemax={maxHp} aria-valuenow={hp} data-ember={hp<=6} {...props}>
    <defs><radialGradient id={id}>
      <stop stopColor="var(--flame-core)"/><stop offset=".48" stopColor="var(--flame-outer)" stopOpacity=".6"/>
      <stop offset="1" stopColor="var(--flame-outer)" stopOpacity="0"/>
    </radialGradient></defs>
    {aura>0 && <g transform="translate(60 80)" opacity={.18+aura*.15}>
      <circle r="60" fill={'url(#'+id+')'}/><path d={spokes(8+4*aura,42,49+2*aura)} stroke="var(--flame-core)" strokeWidth="2.4"/>
    </g>}
    <g fill="var(--table-deep)" stroke="var(--gold)" strokeWidth="3.5" strokeLinejoin="round">
      <circle cx="60" cy="21" r="13" fill="none"/>
      <path d="M25 48H95L87 120H33Z"/>
      <path d="M20 49L39 33H81L100 49ZM30 116H90L97 130H23Z" fill="var(--panel)"/>
      <path d="M42 38H78M36 124H84M50 29H70" strokeWidth="2"/>
    </g>
    <ellipse cx="60" cy="87" rx="48" ry="60" opacity={power ? .18+.65*power : 0} fill={'url(#'+id+')'}/>
    {power>0 && <g transform={'translate(60 114) scale('+(.5+.5*power)+' '+(.15+.85*power)+')'}>
      <g className="lantern-flame">
        <path d="M0 0C-23-1-25-25-16-41Q-14-31-9-28Q5-43-3-67Q15-54 12-29L19-39Q30-5 0 0Z" fill="var(--flame-outer)"/>
        <path d="M0 0Q-19-4-8-27L-5-16Q4-23 3-41Q23-8 0 0Z" fill="var(--flame-core)"/>
        <path d="M0-2Q-7-4 1-19Q8-5 0-2" fill="#fffbe0"/>
      </g>
    </g>}
    <path d={trims[frameId]} stroke="var(--gold)" fill="none" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>
  </svg>;
}
