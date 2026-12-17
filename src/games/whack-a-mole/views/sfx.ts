// 音效。搬移自 garden-whack-a-mole index.html tone（L280–L290）；改走 hub 的 audio channel，
// 參數（頻率、長度、波形、音量、滑音）逐字保留。靜音由 channel 開關處理。
import type { HubAudio } from '../../../common/audio';

export type Tone = (freq: number, dur: number, type?: OscillatorType, vol?: number, slide?: number) => void;

export function createTone(audio: HubAudio): Tone {
  return (freq, dur, type = 'square', vol = 0.08, slide = 0) =>
    audio.playTone({ freq, duration: dur, type, volume: vol, slide });
}
