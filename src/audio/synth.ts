import type { SynthPalette } from '../themes/types';
import type { Priority, VoicePool } from './VoicePool';
import { noiseBuffer } from './noise';

export function comboFrequency(root: number, scale: readonly number[], index: number) {
  const n = Math.max(0, Math.floor(index));
  const size = scale.length || 1;
  return Math.min(2190, root * 2**(Math.floor(n / size) + (scale[n % size] ?? 0)/12));
}

export class Synth {
  private readonly white: AudioBuffer;
  private readonly pink: AudioBuffer;
  constructor(readonly ctx: AudioContext, readonly bus: GainNode, readonly pool: VoicePool,
    readonly palette: SynthPalette) {
    this.white = noiseBuffer(ctx);
    this.pink = noiseBuffer(ctx, true);
  }

  private envelope(source: AudioScheduledSourceNode, filter: BiquadFilterNode, start: number,
    length: number, volume: number, attack: number, priority: Priority, bus: GainNode) {
    const amp = this.ctx.createGain();
    const end = start + length;
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(volume, start + Math.min(attack, length*.45));
    amp.gain.exponentialRampToValueAtTime(.00005, end);
    source.connect(filter).connect(amp).connect(bus);
    if (!this.pool.reserve(source, priority, () => {
      try {
        source.disconnect();
        filter.disconnect();
        amp.disconnect();
      } catch {
        /* already disconnected */
      }
    })) return;
    try {
      source.start(start);
      source.stop(end + .01);
    } catch {
      this.pool.release(source);
    }
  }

  tone(hz: number, duration: number, gain: number, delay = 0, wave = this.palette.primaryWave,
    to = hz, priority: Priority = 2, bus = this.bus, attack = .006) {
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + duration*.85);
    osc.detune.value = wave === this.palette.secondaryWave ? this.palette.detuneCents : 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.min(16000, Math.max(hz*1.3, this.palette.slideLowpassHz*(priority ? 2 : .55)));
    const level = wave === 'square' ? .46 : wave === 'sawtooth' ? .64 : 1;
    this.envelope(osc, filter, start, duration, gain*level, attack, priority, bus);
  }
  noise(duration: number, gain: number, hz = this.palette.slideLowpassHz, delay = 0,
    highpass = false, priority: Priority = 2) {
    const start = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = highpass ? this.white : this.pink;
    const filter = this.ctx.createBiquadFilter();
    filter.type = highpass ? 'highpass' : 'lowpass';
    filter.frequency.setValueAtTime(hz, start);
    filter.frequency.exponentialRampToValueAtTime(hz*(highpass ? 1.7 : .27), start+duration);
    this.envelope(source, filter, start, duration, gain, .003, priority, this.bus);
  }
}
