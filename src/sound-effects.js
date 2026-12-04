// Each voice is [waveform, start Hz, end Hz, seconds, level, delay].
const sounds = {
  command: { gap: .055, voices: [['square', 980, 730, .048, .045], ['triangle', 540, 540, .055, .09, .045]] },
  message: { priority: true, voices: [['triangle', 720, 720, .11, .21], ['square', 1060, 1060, .075, .065, .12], ['triangle', 880, 880, .18, .21, .23]] },
  stage: { priority: true, voices: [['triangle', 196, 196, .38, .24], ['triangle', 294, 294, .32, .19, .16], ['triangle', 392, 392, .38, .16, .32]] },
  perimeter: { priority: true, gap: .9, voices: [
    ['square', 650, 1000, .24, .24], ['triangle', 610, 385, .32, .33, .28],
    ['square', 650, 1050, .24, .23, .62], ['triangle', 610, 385, .35, .29, .9]
  ] },
  bugUrgency: { priority: true, gap: .8, voices: [
    ['triangle', 176, 104, .22, .27], ['square', 345, 490, .10, .105, .12], ['square', 345, 490, .11, .105, .29]
  ] },
  mechaAlert: { priority: true, gap: 1, voices: [
    ['sawtooth', 83, 57, .48, .25], ['triangle', 149, 82, .52, .26, .26], ['noise', 630, 175, .48, .17, .35]
  ] },
  bossAlert: { priority: true, gap: 1, voices: [
    ['sawtooth', 58, 43, .85, .31], ['triangle', 174, 116, .50, .29, .22], ['square', 220, 155, .23, .11, .52]
  ] },
  step: { gap: .13, voices: [['noise', 1100, 240, .14, .23], ['sine', 115, 41, .18, .34]] },
  heavyStep: { gap: .19, voices: [['noise', 1350, 200, .22, .31], ['triangle', 91, 32, .25, .40]] },
  plasma: { gap: .13, voices: [['sawtooth', 850, 180, .13, .11]] },
  rickPlasma: { gap: .14, voices: [['triangle', 1150, 215, .17, .26], ['noise', 1900, 500, .09, .10]] },
  slash: { gap: .22, voices: [['noise', 1450, 380, .18, .21]] },
  swing: { priority: true, gap: .18, voices: [['noise', 1300, 310, .22, .38], ['triangle', 150, 48, .30, .30]] },
  charge: { priority: true, voices: [['sawtooth', 72, 143, .43, .20], ['triangle', 113, 196, .34, .16, .09]] },
  missile: { priority: true, gap: .13, voices: [['noise', 520, 2600, .52, .43], ['triangle', 183, 65, .32, .32]] },
  missilePass: { priority: true, gap: .14, voices: [['noise', 2150, 470, .31, .35], ['triangle', 235, 94, .26, .25]] },
  missileImpact: { priority: true, gap: .13, voices: [['noise', 2250, 310, .41, .38], ['sine', 121, 33, .36, .48]] },
  hit: { gap: .18, voices: [['noise', 2900, 970, .10, .16], ['triangle', 390, 135, .14, .14]] },
  impact: { priority: true, gap: .24, voices: [['noise', 1700, 230, .44, .35], ['sine', 107, 29, .48, .49]] },
  emp: { priority: true, gap: .2, voices: [['square', 870, 590, .13, .14], ['sawtooth', 520, 58, .64, .38, .09], ['noise', 3900, 180, .53, .32, .07]] },
  arrival: { voices: [['sawtooth', 49, 67, .60, .14], ['triangle', 73, 96, .70, .27]] },
  landing: { gap: .20, voices: [['noise', 980, 280, .20, .17], ['sine', 102, 45, .24, .22]] },
  deploy: { gap: .14, voices: [['triangle', 260, 610, .18, .15], ['noise', 760, 260, .12, .10]] },
  build: { voices: [['square', 220, 146, .08, .08], ['triangle', 392, 587, .28, .22, .09]] },
  repair: { gap: .28, voices: [['noise', 2600, 750, .16, .12], ['triangle', 520, 690, .12, .11]] },
  delivery: { gap: .38, voices: [['triangle', 440, 600, .11, .13], ['triangle', 660, 660, .12, .12, .11]] },
  transform: { priority: true, voices: [['noise', 670, 2200, .65, .20], ['triangle', 61, 97, .80, .34]] },
  victory: { priority: true, voices: [['triangle', 262, 262, .27, .20], ['triangle', 392, 392, .30, .20, .15], ['triangle', 523, 523, .6, .20, .35]] },
  defeat: { priority: true, voices: [['triangle', 220, 185, .34, .24], ['triangle', 147, 73, .58, .26, .25]] }
};
let context, output, noise;
let active = 0;
const last = new Map();

export function unlockEffects() {
  const AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AudioContextClass) return;
  if (!context) {
    context = new AudioContextClass();
    output = context.createGain();
    const limiter = context.createDynamicsCompressor();
    output.connect(limiter).connect(context.destination);
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  return context.state === 'suspended' ? context.resume().catch(() => {}) : Promise.resolve();
}
export function setEffectsVolume(value) {
  if (output) output.gain.value = value;
}
export function emitEffect(name, level = 1, pan = 0) {
  if (context?.state !== 'running' || !output.gain.value || document.hidden || level <= .015) return false;
  const sound = sounds[name];
  const now = context.currentTime;
  if (!sound || active >= (sound.priority ? 14 : 9) || now - (last.get(name) ?? -Infinity) < (sound.gap ?? .28)) return false;
  last.set(name, now);
  active++;
  const panner = context.createStereoPanner();
  panner.pan.value = pan;
  panner.connect(output);
  let remaining = sound.voices.length;
  for (const [wave, from, to, duration, volume, delay = 0] of sound.voices) {
    const start = now + delay;
    const gain = context.createGain();
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002, level * volume), start + .01);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    gain.connect(panner);
    const source = wave === 'noise' ? context.createBufferSource() : context.createOscillator();
    if (wave === 'noise') {
      source.buffer = noise;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(from, start);
      filter.frequency.exponentialRampToValueAtTime(to, start + duration);
      source.connect(filter).connect(gain);
    } else {
      source.type = wave;
      source.frequency.setValueAtTime(from, start);
      source.frequency.exponentialRampToValueAtTime(to, start + duration);
      source.connect(gain);
    }
    source.onended = () => {
      if (--remaining === 0) { panner.disconnect(); active--; }
    };
    source.start(start);
    source.stop(start + duration);
  }
  return true;
}
