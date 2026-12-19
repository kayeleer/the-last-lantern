import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { useTheme } from '../../themes';
import { fitCanvas, canvasStyle } from './canvas';

export type BurstKind='sparks'|'ash'|'potion'|'gold'|'stars'|'pixels'|'gold-dust';
export interface ParticleCanvasHandle {
  spawnBurst(kind:BurstKind,x:number,y:number,count?:number):void;
  clear():void;
}
interface ParticleProps {
  ref?: Ref<ParticleCanvasHandle>;
  reducedMotion?:boolean; disableParticles?:boolean; className?:string;
}
interface Particle {
  x:number; y:number; vx:number; vy:number; life:number; age:number; radius:number;
  kind:BurstKind; color:string;
}

function drawParticle(ctx:CanvasRenderingContext2D,p:Particle) {
  const {x,y,radius:r,kind,age,life,color}=p;
  ctx.globalAlpha=Math.min(1,(1-age/life)*2);
  ctx.fillStyle=ctx.strokeStyle=color;
  ctx.beginPath();
  switch (kind) {
    case 'sparks':
      ctx.lineWidth=1.6;ctx.moveTo(x,y);ctx.lineTo(x-p.vx*.035,y-p.vy*.035);ctx.stroke();break;
    case 'gold':
      ctx.ellipse(x,y,r*(.18+Math.abs(Math.cos(age*13))),r*1.18,age*2,0,2*Math.PI);ctx.fill();break;
    case 'potion':
      ctx.lineWidth=1.75;ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();break;
    case 'stars':
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4+age*3;
        const length=j%2 ? r*.31 : r*1.7;
        ctx.lineTo(x+length*Math.cos(a),y+length*Math.sin(a));
      }
      ctx.fill();break;
    case 'pixels':ctx.fillRect(x,y,2*r,2*r);break;
    default:ctx.arc(x,y,r*.55,0,Math.PI*2);ctx.fill();
  }
}

export function ParticleCanvas({ref,reducedMotion,disableParticles,className}:ParticleProps) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const api=useRef<ParticleCanvasHandle | null>(null);
  const {tokens}=useTheme();
  useImperativeHandle(ref,()=>({
    spawnBurst:(...args)=>api.current?.spawnBurst(...args),
    clear:()=>api.current?.clear(),
  }),[]);
  useEffect(()=>{
    const el=canvas.current,ctx=el?.getContext('2d');
    if(!el || !ctx || reducedMotion || disableParticles) return;
    const particles:Particle[]=[];
    let size=fitCanvas(el,ctx);
    let live=0,last=0,frame=0;
    const render=(now:number)=>{
      const dt=Math.max(0,Math.min(.045,(now-last)/1000));
      last=now;
      ctx.clearRect(0,0,size.width,size.height);
      for(let i=live-1;i>=0;i--){
        const p=particles[i];
        p.age+=dt;
        if(p.age>=p.life) {
          particles[i]=particles[--live];particles[live]=p;continue;
        }
        p.x+=p.vx*dt;p.y+=p.vy*dt;
        p.vy+=(p.kind==='ash'||p.kind==='potion' ? -55 : 330)*dt;
        drawParticle(ctx,p);
      }
      frame=live ? requestAnimationFrame(render) : 0;
    };
    const clear=()=>{
      cancelAnimationFrame(frame);frame=0;live=0;
      ctx.clearRect(0,0,size.width,size.height);
    };
    const resize=()=>{size=fitCanvas(el,ctx);};
    const colors={sparks:tokens.flameCore,ash:tokens.textMuted,potion:tokens.heal,
      gold:tokens.gold,pixels:tokens.guard,'gold-dust':tokens.gold,stars:tokens.relic};
    api.current={clear,spawnBurst(kind,x,y,count=16){
      if(document.hidden) return;
      const n=Math.min(240-live,Math.floor(count));
      for(let i=0;i<n;i++){
        const angle=Math.random()*2*Math.PI;
        const speed=35+Math.random()*(kind==='ash' ? 36 : 145);
        const p=particles[live] ??= {} as Particle;
        live++;
        p.x=x;p.y=y;p.kind=kind;p.age=0;
        p.vx=Math.cos(angle)*speed;p.vy=Math.sin(angle)*speed-80;
        p.life=.34+Math.random()*.55;p.radius=1.5+Math.random()*(kind==='gold'?5:2.5);
        p.color=kind==='stars' ? [tokens.relic,tokens.heal,tokens.guard][i%3] : colors[kind];
      }
      if(!frame && live) {last=performance.now();frame=requestAnimationFrame(render);}
    }};
    window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',clear);
    return ()=>{
      clear();api.current=null;
      window.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',clear);
    };
  },[tokens,reducedMotion,disableParticles]);
  return <canvas ref={canvas} className={className ?? 'particle-canvas'} aria-hidden="true" style={{...canvasStyle,zIndex:30}}/>;
}
