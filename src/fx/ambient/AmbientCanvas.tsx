import { useEffect, useRef } from 'react';
import { useTheme, getTheme, type ThemeDefinition, type ThemeId, type AmbientDefinition } from '../../themes';
import { fitCanvas, canvasStyle } from './canvas';

interface AmbientProps {
  theme?: ThemeDefinition; themeId?: ThemeId; reducedMotion?: boolean; disableParticles?: boolean; className?: string;
}
function paint(ctx: CanvasRenderingContext2D, a: AmbientDefinition, w:number, h:number, t:number, opacity:number, particles:boolean) {
  const {kind}=a;
  const plasma=kind==='plasma', rain=kind==='grid-rain', velvet=kind==='velvet-shimmer';
  const drift=Math.sin(t*.22);
  ctx.save();
  for (let i=0; i<2; i++) {
    const x=w*((i ? .85 : .15)+.08*drift);
    const y=h*(i ? .84 : .16);
    const radius=Math.max(w,h)*.67;
    const light=ctx.createRadialGradient(x,y,0,x,y,radius);
    light.addColorStop(0,i ? a.secondaryGlowColor : a.glowColor);
    light.addColorStop(1,'transparent');
    ctx.globalAlpha=opacity*(plasma ? .29 : .16);
    ctx.fillStyle=light;
    ctx.fillRect(0,0,w,h);
  }
  if (rain) {
    ctx.strokeStyle=a.glowColor;
    ctx.globalAlpha=.12*opacity;
    ctx.beginPath();
    for (let x=0;x<w;x+=42) {ctx.moveTo(x,0);ctx.lineTo(x,h);}
    for (let y=0;y<h;y+=42) {ctx.moveTo(0,y);ctx.lineTo(w,y);}
    ctx.stroke();
  }
  if (particles) {
    for(let i=0;i<a.density;i++) {
      const phase=i*2.39996;
      const y=((i*.618034*h+t*(rain?78:velvet?4:15)*(1+(i%7)*.12))%h);
      const x=rain ? Math.floor((i*.75487%1)*w/42)*42 : (i*.75487%1)*w + Math.sin(t*.48+phase)*16;
      const r=.65+(i%5)*.31;
      const color=a.particleColors[i%a.particleColors.length];
      ctx.fillStyle=color;
      ctx.globalAlpha=opacity*(.28+.23*Math.sin(phase+t*1.3));
      if (rain) {
        ctx.fillRect(x-1,y,2,5);
        ctx.globalAlpha*=.32;
        ctx.fillRect(x-1,y-17,2,13);
      } else if (plasma) {
        ctx.globalAlpha*=.6;
        ctx.fillRect(x-r*3,y,r*6,1.5);ctx.fillRect(x,y-r*3,1.5,r*6);
      } else {
        ctx.beginPath();ctx.arc(x,h-y,velvet?r*.65:r,0,Math.PI*2);ctx.fill();
        if (!velvet) {ctx.globalAlpha*=.18;ctx.beginPath();ctx.arc(x,h-y,r*2.6,0,Math.PI*2);ctx.fill();}
      }
    }
  }
  ctx.restore();
}
export function AmbientCanvas({theme,themeId,reducedMotion,disableParticles,className}:AmbientProps) {
  const current=useTheme();
  const ambient=(theme ?? (themeId ? getTheme(themeId) : current)).ambient;
  const canvas=useRef<HTMLCanvasElement>(null);
  const previous=useRef(ambient);
  const still=!!(reducedMotion || disableParticles);
  useEffect(()=>{
    const el=canvas.current, ctx=el?.getContext('2d');
    if (!el || !ctx) return;
    const from=previous.current;
    previous.current=ambient;
    let size=fitCanvas(el,ctx);
    let frame=0, last=-Infinity;
    const start=performance.now();
    function draw(now:number) {
      if (!ctx || document.hidden) return;
      if (now-last>=32 || still) {
        last=now;
        const {width:w,height:h}=size;
        const mix=still || ambient===from ? 1 : Math.min(1,(now-start)/450);
        ctx.clearRect(0,0,w,h);
        if (mix<1) paint(ctx,from,w,h,now/1000,1-mix,true);
        paint(ctx,ambient,w,h,still ? 0 : now/1000,mix,!still);
      }
      if (!still) frame=requestAnimationFrame(draw);
    }
    const refresh=()=>{
      cancelAnimationFrame(frame);
      last=-Infinity;
      if (!document.hidden) { size=fitCanvas(el,ctx);draw(performance.now()); }
    };
    draw(start);
    window.addEventListener('resize',refresh);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener('resize',refresh);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[ambient,still]);
  return <canvas className={className ?? 'ambient-canvas'} ref={canvas} style={canvasStyle} aria-hidden="true"/>;
}
