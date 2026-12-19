import type { LanternStreakTier } from '../engine/types';
import { comboFrequency, type Synth } from './synth';

// All delays use the audio clock. Cancelling the pool also cancels unplayed notes.
export function createRecipes(getSynth: () => Synth | undefined) {
  function withSynth(play: (s:Synth) => void) {
    const s = getSynth();
    if (s) play(s);
  }
  function run(s: Synth, degrees: number[], spacing: number, volume=.11, duration=.46) {
    const p = s.palette;
    degrees.forEach((n,i) => {
      const hz = comboFrequency(p.rootHz,p.scale,n);
      s.tone(hz,duration,volume,i*spacing,p.secondaryWave,hz,1);
    });
  }
  return {
    playCardDeal: () => withSynth(s => { s.noise(.14,.32); s.tone(228,.08,.09,.05,'triangle',124); }),
    playCardHover: () => withSynth(s => s.noise(.07,.055,2400,0,true,1)),
    playCardSnap: () => withSynth(s => { s.noise(.055,.26,s.palette.snapHighpassHz,0,true); s.tone(280,.09,.1,0,'sine',118); }),
    playCardFlip: () => withSynth(s => { s.noise(.11,.2,1800); s.noise(.08,.12,3300,.07,true); }),
    playWeaponEquip: () => withSynth(s => { s.noise(.12,.21,5100,0,true); s.tone(610,.38,.14,0,undefined,835); s.tone(1630,.36,.06,.06,'sine'); }),
    playSwordSlash: () => withSynth(s => { s.noise(.23,.5,6800); s.tone(1140,.19,.12,0,s.palette.secondaryWave,160); s.noise(.09,.32,1600,.085); }),
    playBarehandedThud: () => withSynth(s => { s.tone(143,.24,.48,0,'sine',39); s.noise(.11,.47,860); }),
    playGuardBlock: () => withSynth(s => { s.noise(.14,.34,3500); s.tone(320,.19,.15); s.tone(777,.43,.12,0,'sine',735); }),
    playPotionDrink: () => withSynth(s => { [230,350,490].forEach((hz,i) => s.tone(hz,.14,.16,i*.077,'sine',hz*1.7)); s.noise(.28,.08,700); }),
    playOverhealShimmer: () => withSynth(s => run(s,[7,9,11,12,14],.049,.07,.68)),
    playGoldCascade: (count = 1) => withSynth(s => {
      for (let i=0; i<Math.min(6,Math.floor(count)); i++) {
        const hz = 1020 + 135*(i%3);
        s.tone(hz,.19,.11,.052*i,'sine',hz*.97,1);
        s.tone(hz*1.63,.13,.045,.052*i+.009,'triangle',hz*1.63,1);
      }
    }),
    playRelicTrigger: (comboIndex = 0) => withSynth(s => run(s,[Math.min(comboIndex,5)+4],0,.14,.56)),
    playCascadeChord: () => withSynth(s => run(s,[0,2,3,5,7,9],.03,.09,.94)),
    playAvoidSweep: () => withSynth(s => { s.noise(.4,.32,2900); s.tone(460,.4,.08,0,undefined,85); }),
    playBossWarning: () => withSynth(s => {
      const hz=s.palette.rootHz*.5;
      s.tone(hz,1.25,.3,0,undefined,hz*.92); s.tone(hz*1.5,1.15,.22,.16,'sawtooth',hz*1.38);
    }),
    playWeaponBreak: () => withSynth(s => { s.noise(.21,.36,4700,0,true); [1111,750,410].forEach((hz,i)=>s.tone(hz,.27,.11,.055*i,'triangle',hz*.39)); }),
    playStreakUp: (tier: LanternStreakTier) => withSynth(s => {
      const n = ['none','spark','kindle','blaze','inferno','radiant'].indexOf(tier);
      if (n>0) run(s,[n,n+2,n+5],.068);
    }),
    playHeartbeat: () => withSynth(s => { s.tone(81,.24,.27,0,'sine',42,1); s.tone(77,.2,.19,.21,'sine',45,1); }),
    playVictory: () => withSynth(s => { run(s,[0,2,3,5,7,8,10],.119,.15,1.3); s.tone(s.palette.rootHz*.5,1.8,.18); }),
    playDefeat: () => withSynth(s => { run(s,[5,3,1,0],.24,.17,1.1); s.tone(s.palette.rootHz,1.95,.19,0,undefined,38); }),
    playUiClick: () => withSynth(s => s.tone(685,.067,.068,0,undefined,540,1)),
    playErrorBuzz: () => withSynth(s => { s.tone(129,.17,.115,0,'square',100); s.tone(104,.16,.105,.105,'square',84); }),
    playShopBuy: () => withSynth(s => run(s,[5,8,10],.088,.14,.37)),
  };
}
export type Recipes = ReturnType<typeof createRecipes>;
