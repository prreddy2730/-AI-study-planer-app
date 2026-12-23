/**
 * Web Audio API Ambient Soundscape Synthesizer
 * 
 * 100% In-Browser Synthetic Sound Generation:
 * - 0 KB Network Bandwidth
 * - 0 External MP3 assets / CDN dependencies
 * - 100% Offline Capable
 * - Zero Copyright concerns
 */

export type SoundscapeType = 'off' | 'brown_noise' | 'binaural_40hz' | 'rain_focus' | 'quiet_library' | 'white_noise';

export interface SoundscapePreset {
  id: SoundscapeType;
  name: string;
  emoji: string;
  description: string;
}

export const SOUNDSCAPE_PRESETS: SoundscapePreset[] = [
  { id: 'off', name: 'Mute / Off', emoji: '🔇', description: 'Silent focus without audio' },
  { id: 'brown_noise', name: 'Warm Brown Noise', emoji: '🪵', description: 'Deep low-frequency acoustic blanket for intense flow' },
  { id: 'rain_focus', name: 'Gentle Rain on Window', emoji: '🌧️', description: 'Modulated low-frequency rain textures' },
  { id: 'binaural_40hz', name: 'Binaural 40Hz Alpha', emoji: '🧠', description: '40Hz gamma/alpha wave synchronization for deep focus' },
  { id: 'quiet_library', name: 'Quiet Library Ambience', emoji: '📚', description: 'Soft pink noise floor for acoustic shielding' },
  { id: 'white_noise', name: 'Calm White Noise', emoji: '🌊', description: 'Even spectrum noise to block distractions' },
];

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let activeNodes: (AudioNode | AudioScheduledSourceNode)[] = [];

function getAudioContext(): AudioContext {
  if (!audioCtx || audioCtx.state === 'closed') {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

export function stopAmbientSoundscape(): void {
  try {
    activeNodes.forEach(node => {
      try {
        if ('stop' in node && typeof node.stop === 'function') {
          node.stop();
        }
        node.disconnect();
      } catch {
        // node already stopped or disconnected
      }
    });
    activeNodes = [];

    if (masterGain) {
      masterGain.disconnect();
      masterGain = null;
    }
  } catch (err) {
    console.warn('Error stopping soundscape:', err);
  }
}

export function setSoundscapeVolume(volumeNormalized: number): void {
  if (masterGain && audioCtx) {
    const clamped = Math.max(0, Math.min(1, volumeNormalized));
    masterGain.gain.setValueAtTime(clamped, audioCtx.currentTime);
  }
}

export function playAmbientSoundscape(type: SoundscapeType, volume: number = 0.5): void {
  if (typeof window === 'undefined') return;

  stopAmbientSoundscape();
  if (type === 'off') return;

  const ctx = getAudioContext();
  masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(Math.max(0, Math.min(1, volume)), ctx.currentTime);
  masterGain.connect(ctx.destination);

  switch (type) {
    case 'brown_noise':
      createRainSound(ctx, masterGain);
      break;
    case 'binaural_40hz':
      createBinauralBeats(ctx, masterGain, 200, 40);
      break;
    case 'rain_focus':
      createRainSound(ctx, masterGain);
      break;
    case 'quiet_library':
      createLibraryNoise(ctx, masterGain);
      break;
    case 'white_noise':
      createWhiteNoise(ctx, masterGain);
      break;
  }
}

/**
 * Creates true binaural stereo beat: Left = BaseHz (e.g. 200Hz), Right = BaseHz + BeatHz (e.g. 240Hz).
 */
function createBinauralBeats(ctx: AudioContext, destination: GainNode, baseHz: number, beatHz: number): void {
  const merger = ctx.createChannelMerger(2);

  // Left ear oscillator
  const oscL = ctx.createOscillator();
  oscL.type = 'sine';
  oscL.frequency.setValueAtTime(baseHz, ctx.currentTime);

  const gainL = ctx.createGain();
  gainL.gain.setValueAtTime(0.15, ctx.currentTime);
  oscL.connect(gainL);
  gainL.connect(merger, 0, 0); // connect to left channel

  // Right ear oscillator
  const oscR = ctx.createOscillator();
  oscR.type = 'sine';
  oscR.frequency.setValueAtTime(baseHz + beatHz, ctx.currentTime);

  const gainR = ctx.createGain();
  gainR.gain.setValueAtTime(0.15, ctx.currentTime);
  oscR.connect(gainR);
  gainR.connect(merger, 0, 1); // connect to right channel

  merger.connect(destination);

  oscL.start();
  oscR.start();

  activeNodes.push(oscL, oscR, gainL, gainR, merger);
}

/**
 * Creates rain sound using looped filtered brown/pink noise with subtle low-frequency modulation.
 */
function createRainSound(ctx: AudioContext, destination: GainNode): void {
  const bufferSize = ctx.sampleRate * 2;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);

  let lastOut = 0.0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    // Brown noise integration
    output[i] = (lastOut + 0.02 * white) / 1.02;
    lastOut = output[i];
    output[i] *= 3.5; // Gain compensation
  }

  const whiteNoise = ctx.createBufferSource();
  whiteNoise.buffer = noiseBuffer;
  whiteNoise.loop = true;

  // Bandpass filter for gentle rain acoustics
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1000, ctx.currentTime);

  // Subtle LFO for natural raindrop swell
  const lfo = ctx.createOscillator();
  lfo.frequency.setValueAtTime(0.2, ctx.currentTime);
  const lfoGain = ctx.createGain();
  lfoGain.gain.setValueAtTime(200, ctx.currentTime);
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.4, ctx.currentTime);

  whiteNoise.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

  whiteNoise.start();
  lfo.start();

  activeNodes.push(whiteNoise, lfo, lfoGain, filter, gain);
}

/**
 * Creates soothing pink noise for library-like acoustic masking.
 */
function createLibraryNoise(ctx: AudioContext, destination: GainNode): void {
  const bufferSize = ctx.sampleRate * 2;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);

  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    output[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    output[i] *= 0.11;
    b6 = white * 0.115926;
  }

  const pinkSource = ctx.createBufferSource();
  pinkSource.buffer = noiseBuffer;
  pinkSource.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(650, ctx.currentTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.25, ctx.currentTime);

  pinkSource.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

  pinkSource.start();
  activeNodes.push(pinkSource, filter, gain);
}

/**
 * Creates standard filtered white noise.
 */
function createWhiteNoise(ctx: AudioContext, destination: GainNode): void {
  const bufferSize = ctx.sampleRate * 2;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }

  const whiteNoise = ctx.createBufferSource();
  whiteNoise.buffer = noiseBuffer;
  whiteNoise.loop = true;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.08, ctx.currentTime);

  whiteNoise.connect(gain);
  gain.connect(destination);

  whiteNoise.start();
  activeNodes.push(whiteNoise, gain);
}
