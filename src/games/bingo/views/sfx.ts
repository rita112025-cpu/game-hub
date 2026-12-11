// 音效。搬移自 bingo-game index.html L360–L383：beep 改走 hub 的 audio channel，
// 七種音色的頻率、長度、波形、音量、延遲逐字保留。
import type { HubAudio } from '../../../common/audio';

export interface BingoSfx {
  tick(): void;
  hit(): void;
  miss(): void;
  star(): void;
  line(): void;
  win(): void;
  lose(): void;
}

export function createBingoSfx(audio: HubAudio): BingoSfx {
  const beep = (freq: number, dur = 0.12, type: OscillatorType = 'sine', vol = 0.15, when = 0): void =>
    audio.playTone({ freq, duration: dur, type, volume: vol, when });

  return {
    tick() { beep(600, 0.04, 'square', 0.04); },
    hit() { beep(880, .15); beep(1320, .2, 'sine', .15, .08); },
    miss() { beep(300, .12, 'triangle', .1); },
    star() { [988, 1319, 1568].forEach((f, i) => beep(f, .15, 'sine', .12, i * .07)); },
    line() { [659, 784, 988].forEach((f, i) => beep(f, .18, 'triangle', .15, i * .09)); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => beep(f, .28, 'triangle', .18, i * .12)); },
    lose() { [392, 330, 262].forEach((f, i) => beep(f, .3, 'sawtooth', .07, i * .18)); },
  };
}
