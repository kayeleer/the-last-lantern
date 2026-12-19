import type { UserSettings } from '../engine/types';
import { getTheme, type ThemeDefinition, type ThemeId } from '../themes';
import { MusicScheduler, type MusicScene } from './music';
import { impulseResponse } from './noise';
import { createRecipes, type Recipes } from './recipes';
import { Synth } from './synth';
import { VoicePool } from './VoicePool';

type Settings = Pick<UserSettings,'masterVolume'|'musicVolume'|'effectsVolume'|'muted'|'heartbeatEnabled'>;
const level = (value: number) =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value > 1 ? value / 100 : value)) : 0;

function createGraph(ctx: AudioContext) {
  const master=ctx.createGain(), effects=ctx.createGain(), music=ctx.createGain();
  const wet=ctx.createGain(), reverb=ctx.createConvolver();
  const limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-2;
  limiter.knee.value=0;
  limiter.ratio.value=20;
  limiter.attack.value=.002;
  limiter.release.value=.1;
  master.gain.value=0;
  wet.gain.value=.19;
  effects.connect(master);
  music.connect(master);
  effects.connect(reverb);
  music.connect(reverb);
  reverb.connect(wet).connect(master);
  master.connect(limiter).connect(ctx.destination);
  return { ctx, master, effects, music, reverb };
}

export interface AudioEngine extends Recipes {}
export class AudioEngine {
  private graph?: ReturnType<typeof createGraph>;
  private synth?: Synth;
  private bed?: GainNode;
  private fadingBeds = new Set<{ node: GainNode; timer: ReturnType<typeof setTimeout> }>();
  private scheduler?: MusicScheduler;
  private pool = new VoicePool();
  private unlockPromise?: Promise<boolean>;
  private documentHidden = false;
  private readonly onStateChange = () => this.scheduler?.syncPaused();
  private theme = getTheme();
  private scene: MusicScene = 'table';
  private settings: Settings = {masterVolume:.7,musicVolume:.32,effectsVolume:.8,muted:false,heartbeatEnabled:true};
  readonly sfx: Recipes;

  constructor() {
    const recipes = createRecipes(() => this.graph?.ctx.state === 'running' && !this.settings.muted ? this.synth : undefined);
    this.sfx = {...recipes,playHeartbeat:()=>{ if(this.settings.heartbeatEnabled) recipes.playHeartbeat(); }};
    Object.assign(this,this.sfx);
  }
  get activeVoices() { return this.pool.size; }
  async unlock(): Promise<boolean> {
    if (this.graph?.ctx.state === 'running') return true;
    if (this.unlockPromise) return this.unlockPromise;
    const AudioCtx =
      globalThis.AudioContext ??
      (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (typeof AudioCtx === 'undefined') return false;
    let run: Promise<boolean> | undefined;
    run = (async () => {
      try {
        if (!this.graph) {
          const ctx = new AudioCtx();
          try {
            ctx.addEventListener('statechange', this.onStateChange);
            this.graph = createGraph(ctx);
            this.graph.effects.gain.value = level(this.settings.effectsVolume);
            this.graph.music.gain.value = level(this.settings.musicVolume);
            this.updateVolumes();
            this.installPalette(false);
          } catch (error) {
            ctx.removeEventListener('statechange', this.onStateChange);
            this.graph = undefined;
            void ctx.close().catch(()=>{});
            throw error;
          }
        }
        const {ctx} = this.graph;
        if (ctx.state !== 'running') {
          try {
            const primer = ctx.createBufferSource();
            primer.buffer = ctx.createBuffer(1, 1, 22050);
            primer.connect(ctx.destination);
            primer.onended = () => {
              try {
                primer.disconnect();
              } catch {
                /* already disconnected */
              }
            };
            primer.start(0);
          } catch {
            /* ignore priming failures on restricted hosts */
          }
          await ctx.resume();
        }
        return ctx.state === 'running' && this.graph?.ctx === ctx;
      } catch {
        return false;
      } finally {
        if (this.unlockPromise === run) this.unlockPromise = undefined;
        this.scheduler?.syncPaused();
      }
    })();
    this.unlockPromise = run;
    return run;
  }
  resumeIfSuspended(): void {
    const g = this.graph;
    if (!g || this.settings.muted || this.documentHidden || (typeof document !== 'undefined' && document.hidden))
      return;
    if (g.ctx.state !== 'running') {
      void g.ctx
        .resume()
        .then(() => this.scheduler?.syncPaused())
        .catch(() => {});
    } else {
      this.scheduler?.syncPaused();
    }
  }
  setDocumentHidden(hidden: boolean): void {
    this.documentHidden = hidden;
    this.scheduler?.syncPaused();
  }

  setSettings(settings: Partial<UserSettings>) {
    this.settings = {...this.settings,...settings};
    this.updateVolumes();
    if (settings.muted === false) this.resumeIfSuspended();
    this.scheduler?.syncPaused();
    if (settings.themeId) this.setTheme(settings.themeId);
  }
  private updateVolumes() {
    const g=this.graph;
    if (!g) return;
    const now=g.ctx.currentTime;
    const s=this.settings;
    g.master.gain.setTargetAtTime(s.muted ? 0 : level(s.masterVolume),now,.015);
    g.effects.gain.setTargetAtTime(level(s.effectsVolume),now,.015);
    g.music.gain.setTargetAtTime(level(s.musicVolume),now,.04);
  }
  setTheme(theme: ThemeDefinition | ThemeId) {
    const next = typeof theme === 'string' ? getTheme(theme) : theme;
    if (this.theme === next) return;
    this.theme=next;
    this.installPalette(true);
  }
  private installPalette(fade: boolean) {
    const g=this.graph;
    if (!g) return;
    const now=g.ctx.currentTime;
    const palette=this.theme.synth;
    g.reverb.buffer=impulseResponse(g.ctx,palette.reverbSeconds);
    this.synth = new Synth(g.ctx,g.effects,this.pool,palette);
    // Keep fading notes on their old bus so a new attack cannot bring them back.
    this.scheduler?.stop();
    if (this.bed) {
      const oldNode = this.bed;
      const old = oldNode.gain;
      old.cancelScheduledValues(now);
      old.setValueAtTime(Math.max(0, old.value), now);
      old.linearRampToValueAtTime(0, now + .25);
      const entry = {
        node: oldNode,
        timer: setTimeout(() => {
          this.fadingBeds.delete(entry);
          try {
            oldNode.disconnect();
          } catch {
            /* already disconnected */
          }
        }, 320),
      };
      this.fadingBeds.add(entry);
    }
    this.bed=g.ctx.createGain();
    this.bed.connect(g.music);
    const start=now+(fade ? .06 : 0);
    this.bed.gain.setValueAtTime(0,now);
    this.bed.gain.setValueAtTime(0,start);
    this.bed.gain.linearRampToValueAtTime(1,start+.22);
    this.scheduler=new MusicScheduler(
      this.bed,
      () => this.settings.muted || this.documentHidden || (typeof document !== 'undefined' && document.hidden),
    );
    this.scheduler.scene=this.scene;
    this.scheduler.start(this.synth,fade ? .06 : 0);
  }
  setMusicScene(scene: MusicScene) {
    this.scene=scene;
    if (this.scheduler) this.scheduler.scene=scene;
  }
  cancelPending() {
    this.pool.clear(1);
  }
  dispose() {
    const g=this.graph;
    if (!g) return;
    this.scheduler?.stop();
    this.scheduler=undefined;
    for (const entry of this.fadingBeds) {
      clearTimeout(entry.timer);
      try {
        entry.node.disconnect();
      } catch {
        /* already disconnected */
      }
    }
    this.fadingBeds.clear();
    if (this.bed) {
      try {
        this.bed.disconnect();
      } catch {
        /* already disconnected */
      }
      this.bed=undefined;
    }
    this.pool.clear(0);
    g.ctx.removeEventListener('statechange', this.onStateChange);
    this.synth=undefined;
    this.graph=undefined;
    void g.ctx.close().catch(()=>{});
  }
}
export const audioEngine = new AudioEngine();
