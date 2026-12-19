export function noiseBuffer(context: BaseAudioContext, pink = false) {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let low = 0, mid = 0, high = 0;
  for (let i = 0; i < samples.length; i++) {
    const white = Math.random()*2 - 1;
    low = .99765*low + white*.099046;
    mid = .963*mid + white*.2965164;
    high = .57*high + white*1.0526913;
    samples[i] = pink ? (low + mid + high + white*.1848)*.18 : white;
  }
  return buffer;
}
export function impulseResponse(context: BaseAudioContext, seconds: number) {
  const buffer = context.createBuffer(2, Math.max(1, Math.round(seconds*context.sampleRate)), context.sampleRate);
  for (let ch=0; ch<2; ch++) {
    const samples = buffer.getChannelData(ch);
    for (let i=0; i<samples.length; i++)
      samples[i] = (Math.random()*2 - 1) * (1 - i/samples.length)**2.8;
  }
  return buffer;
}
