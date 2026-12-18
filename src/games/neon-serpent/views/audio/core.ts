// 音訊核心。搬移自 neon-serpent src/audio/core.ts，playTone／playNoise／audioSettings 照舊。
// hub 內的改動：
// - 不自建 AudioContext，改接 hub 這款遊戲的 audio channel（connect()）；hub 主開關關閉時不出聲。
//   原碼的音量 master gain 照舊保留，接在 channel 輸出之前。
// - 設定原碼在模組載入時讀取；改成 adapter 掛載時呼叫 initAudio 才讀（舊存檔遷移之後）。
// - disposeAudio 在卸載時切斷節點，channel 的 stopAll 由 hub 處理。
import type { HubAudio } from '../../../../common/audio';
import { readBoolean, readNumber, STORAGE_KEYS, writeBoolean, writeString } from '../storage';

const settings = {
  enabled: true,
  volume: 0.8,
  music: true,
};

let hub: HubAudio | null = null;
let context: AudioContext | null = null;
let master: GainNode | null = null;
let output: AudioNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

/** 掛載時呼叫：綁定 hub audio channel 並讀取音效設定。 */
export function initAudio(channel: HubAudio): void {
  hub = channel;
  settings.enabled = readBoolean(STORAGE_KEYS.soundEnabled, true);
  settings.volume = Math.min(1, Math.max(0, readNumber(STORAGE_KEYS.soundVolume, 0.8)));
  settings.music = readBoolean(STORAGE_KEYS.musicEnabled, true);
}

/** 卸載時呼叫：切斷本遊戲的節點並解除綁定。 */
export function disposeAudio(): void {
  master?.disconnect();
  hub = null;
  context = null;
  master = null;
  output = null;
  noiseBuffer = null;
}

export interface AudioGraph {
  ctx: AudioContext;
  master: GainNode;
}

/** Returns the shared audio graph, or null when sound is off or unsupported. */
export function getAudio(): AudioGraph | null {
  if (!settings.enabled || !hub) return null;
  const link = hub.connect();
  if (!link) return null;
  // channel 的輸出在 stopAll 後會換新，master 跟著重接
  if (!master || context !== link.ctx || output !== link.output) {
    master?.disconnect();
    if (context !== link.ctx) noiseBuffer = null;
    context = link.ctx;
    output = link.output;
    master = context.createGain();
    master.gain.value = settings.volume;
    master.connect(output);
  }
  if (context.state === 'suspended') {
    context.resume().catch(() => {
      // Resume needs a user gesture; the next interaction will retry.
    });
  }
  return { ctx: context, master };
}

export interface ToneOptions {
  type?: OscillatorType;
  volume?: number;
  slideTo?: number;
  destination?: AudioNode;
}

/** Plays a tone at an absolute AudioContext time. */
export function playTone(freq: number, startTime: number, duration: number, opts: ToneOptions = {}): void {
  const audio = getAudio();
  if (!audio) return;
  const { ctx } = audio;
  const { type = 'sine', volume = 0.1, slideTo, destination = audio.master } = opts;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), startTime + duration);
  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  osc.connect(gain);
  gain.connect(destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.05);
}

export interface NoiseOptions {
  volume?: number;
  filter?: BiquadFilterType;
  frequency?: number;
  destination?: AudioNode;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

/** Plays a filtered noise burst at an absolute AudioContext time. */
export function playNoise(startTime: number, duration: number, opts: NoiseOptions = {}): void {
  const audio = getAudio();
  if (!audio) return;
  const { ctx } = audio;
  const { volume = 0.05, filter = 'bandpass', frequency = 1200, destination = audio.master } = opts;

  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const biquad = ctx.createBiquadFilter();
  biquad.type = filter;
  biquad.frequency.value = frequency;
  biquad.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, startTime);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  src.connect(biquad);
  biquad.connect(gain);
  gain.connect(destination);
  src.start(startTime, Math.random() * 0.5, duration + 0.05);
}

export const audioSettings = {
  isEnabled: () => settings.enabled,
  isMusicEnabled: () => settings.music,
  getVolume: () => settings.volume,
  setEnabled(value: boolean) {
    settings.enabled = value;
    writeBoolean(STORAGE_KEYS.soundEnabled, value);
  },
  setMusicEnabled(value: boolean) {
    settings.music = value;
    writeBoolean(STORAGE_KEYS.musicEnabled, value);
  },
  setVolume(value: number) {
    settings.volume = Math.min(1, Math.max(0, value));
    writeString(STORAGE_KEYS.soundVolume, String(settings.volume));
    if (master && context) master.gain.setTargetAtTime(settings.volume, context.currentTime, 0.02);
  },
};
