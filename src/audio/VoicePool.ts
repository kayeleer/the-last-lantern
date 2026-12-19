export type Priority = 0 | 1 | 2; // Music, decoration, player feedback
interface Voice { source: AudioScheduledSourceNode; priority: Priority; end: () => void }

export class VoicePool {
  private readonly voices = new Set<Voice>();
  get size() { return this.voices.size; }

  reserve(source: AudioScheduledSourceNode, priority: Priority, cleanup: () => void) {
    if (this.size >= 32) {
      let oldest: Voice | undefined;
      for (const voice of this.voices)
        if (!oldest || voice.priority < oldest.priority) oldest = voice;
      if (!oldest || oldest.priority > priority) { cleanup(); return false; }
      this.stop(oldest);
    }
    const voice: Voice = { source, priority, end: () => {
      if (this.voices.delete(voice)) cleanup();
      source.onended = null;
    }};
    source.onended = voice.end;
    this.voices.add(voice);
    return true;
  }
  private stop(voice: Voice) {
    try {
      voice.source.stop();
    } catch {
      /* already stopped or context closed */
    }
    voice.end();
  }
  release(source: AudioScheduledSourceNode) {
    for (const voice of this.voices) {
      if (voice.source === source) {
        this.stop(voice);
        return;
      }
    }
  }
  clear(minPriority: Priority = 0) {
    for (const voice of [...this.voices]) {
      if (voice.priority >= minPriority) this.stop(voice);
    }
  }
}
