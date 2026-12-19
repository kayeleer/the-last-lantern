import type { Synth } from './synth';

export type MusicScene = 'table' | 'tension' | 'boss' | 'shop';

export class MusicScheduler {
  private timer?: ReturnType<typeof setInterval>;
  private next = 0;
  private step = 0;
  private synth?: Synth;
  scene: MusicScene = 'table';
  constructor(
    private readonly bus: GainNode,
    private readonly isPaused: () => boolean = () => false,
  ) {}

  start(synth: Synth, delay=0) {
    this.stop();
    this.synth = synth;
    this.next = synth.ctx.currentTime + delay;
    this.step = 0;
    this.syncPaused(true);
  }
  syncPaused(preserveNext = false) {
    const s = this.synth;
    const paused = !s || s.ctx.state !== 'running' || this.isPaused();
    if (paused) {
      if (this.timer !== undefined) {
        clearInterval(this.timer);
        this.timer = undefined;
      }
      return;
    }
    if (this.timer === undefined) {
      if (!preserveNext || this.next < s.ctx.currentTime) this.next = s.ctx.currentTime + .05;
      this.tick();
      this.timer = setInterval(() => this.tick(), 65);
    }
  }
  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.synth = undefined;
  }
  private tick() {
    const s = this.synth;
    if (!s || s.ctx.state !== 'running' || this.isPaused()) {
      this.syncPaused();
      return;
    }
    const now = s.ctx.currentTime;
    const p = s.palette;
    const tense = this.scene === 'tension';
    const boss = this.scene === 'boss';
    const shop = this.scene === 'shop';
    const beat = 60 / (p.ambientTempo * (shop ? .86 : boss ? 1.23 : tense ? 1.12 : 1));
    // Skip missed beats after background throttling instead of playing a backlog.
    if (this.next < now) this.next = now;
    if (this.next > now + .15) return;
    const step = this.step++;
    const delay = this.next - now;
    const chord = p.ambientChords[Math.floor(step/8) % p.ambientChords.length];
    const note = (n:number) => p.rootHz * 2**(n/12);
    if (step%8 === 0) chord.forEach((n,i) => {
      const hz=note(n + (shop && i===2 ? 12 : 0));
      s.tone(hz,beat*(shop ? 4 : 3),.064,delay+i*.077,shop ? 'sine' : p.primaryWave,hz,0,this.bus,.032);
    });
    if (!shop && step%4===2) {
      const hz=note(chord[(step%8===2 ? 1 : 2)%chord.length]+12);
      s.tone(hz,beat*1.7,.035,delay,p.secondaryWave,hz,0,this.bus,.023);
    }
    if (boss || (tense && step%2===0) || (p.secondaryWave==='sawtooth' && !shop && step%4===0))
      s.tone(note(chord[0]-12),beat*.82,boss ? .17 : .11,delay,'sine',44,0,this.bus,.015);
    this.next += beat*.5*(p.primaryWave==='square' ? (step%2 ? .78 : 1.22) : 1);
  }
}
