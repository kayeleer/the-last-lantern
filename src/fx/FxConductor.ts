import type { GameEvent } from '../engine/events';
import type { UserSettings } from '../engine/types';

export type FxOptions = Partial<Pick<UserSettings,'animationSpeed'|'disableShake'|'reducedMotion'>>;
export type FxKind = 'deal'|'hitstop'|'shake'|'trigger'|'damage'|'heal'|'guard'|'gold'|'weapon-break'|'streak'|'boss-horn'|'victory'|'defeat';
export interface FxStep {
  readonly kind: FxKind;
  readonly atMs: number;
  readonly durationMs: number;
  readonly event: GameEvent;
  readonly cardId?: string;
  readonly amount?: number;
}

export function buildFxSteps(events: readonly GameEvent[], options: FxOptions = {}): FxStep[] {
  const result: FxStep[] = [];
  const speed = options.animationSpeed;
  const scale = options.reducedMotion || speed==='instant' ? 0 : speed==='fast' ? .48 : 1;
  let cursor=0;
  for (const event of events) {
    const add = (kind: FxKind, length: number, gap: number, amount?: number, cardId?: string) => {
      result.push({kind, event, cardId, amount, atMs:Math.round(cursor*scale), durationMs:Math.round(length*scale)});
      cursor += gap;
    };
    switch (event.type) {
      case 'ROOM_DEALT':
        for (const id of event.cardIds) add('deal',265,54,undefined,id);
        break;
      case 'CARD_EXCHANGED': add('deal',210,96,undefined,event.inCardId); break;
      case 'CARD_REVEALED': add('deal',175,65,undefined,event.cardId); break;
      case 'COMBAT_STARTED':
        if (scale) add('hitstop',42,42,undefined,event.cardId);
        break;
      case 'TRIGGER_ACTIVATED': add('trigger',290,94,event.delta); break;
      case 'DAMAGE_APPLIED':
        // The engine also reports absorption as a GUARD_CHANGED in the same transaction.
        if (event.guardAbsorbed && !events.some(e=>e.txId===event.txId && e.type==='GUARD_CHANGED' && e.reason==='absorb'))
          add('guard',240,38,-event.guardAbsorbed);
        if (event.hpLost) {
          if (scale && !options.disableShake) add('shake',event.heavy ? 205 : 105,0,event.hpLost);
          add('damage',455,88,-event.hpLost);
        }
        break;
      case 'PHOENIX_ASH_TRIGGERED': add('heal',450,105,event.hpAfter-event.hpBefore); break;
      case 'POTION_RESOLVED': if (!event.wasted) add('heal',420,85,event.actualHeal,event.cardId); break;
      case 'GUARD_CHANGED': add('guard',340,52,event.after-event.before); break;
      case 'GOLD_CHANGED': add('gold',400,56,event.after-event.before); break;
      case 'WEAPON_BROKEN': add('weapon-break',350,143,undefined,event.cardId); break;
      case 'STREAK_CHANGED': add('streak',390,64,event.after-event.before); break;
      case 'FLOOR_STARTED': if (event.bossId) add('boss-horn',900,265); break;
      case 'RUN_ENDED': add(event.outcome,725,0); break;
    }
  }
  return result;
}

export type FxHandler = (step: FxStep, caughtUp?: boolean) => void;
export class FxConductor {
  private pending: FxStep[] = [];
  private timer?: ReturnType<typeof setTimeout>;
  private send?: FxHandler;
  private generation=0;
  constructor(private options: FxOptions = {}) {}
  plan(events: readonly GameEvent[], options = this.options) { return buildFxSteps(events,options); }
  play(events: readonly GameEvent[], send: FxHandler, options = this.options) {
    this.cancel();
    const generation=this.generation;
    this.pending=this.plan(events,options);
    this.send=send;
    const start=performance.now();
    const flush=()=>{
      while (this.generation===generation && this.pending.length) {
        const wait=this.pending[0].atMs - (performance.now()-start);
        if (wait>0) { this.timer=setTimeout(flush,wait); return; }
        send(this.pending.shift()!, false);
      }
      if (this.generation===generation) this.send=undefined;
    };
    flush();
    return () => { if (this.generation===generation) this.cancel(); };
  }
  cancel() {
    this.generation++;
    clearTimeout(this.timer);
    this.pending=[];
    this.send=undefined;
  }
  catchUp() {
    const send=this.send, pending=this.pending;
    this.cancel();
    const generation=this.generation;
    if (send) for (const step of pending) {
      if (this.generation!==generation) break;
      if (step.kind!=='hitstop' && step.kind!=='shake') send({...step,atMs:0,durationMs:0}, true);
    }
  }
}
export function computeCardTilt(rect: Pick<DOMRect,'left'|'top'|'width'|'height'>,clientX:number,clientY:number) {
  const angle=(v:number,span:number)=>span>0 ? Math.max(-5,Math.min(5,(v/span-.5)*10)) : 0;
  return {rotateX:-angle(clientY-rect.top,rect.height),rotateY:angle(clientX-rect.left,rect.width)};
}
