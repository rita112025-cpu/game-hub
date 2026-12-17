// 音效。搬移自 night-market-marbles index.html beep（L242–L248）、fanfare（L253–L255）；改走 hub 的 audio channel，
// 頻率、長度、音量、波形逐字保留。fanfare 原碼用 setTimeout 每 90 ms 一個音，這裡改用音訊時鐘的 when 排程，間隔相同。
// 原碼的 unlockAudio 由 hub audio 在第一次出聲時建立／恢復 AudioContext 取代。
import type { HubAudio } from '../../../common/audio';

export interface MarblesSfx {
  beep(freq: number, dur: number, vol?: number, type?: OscillatorType): void;
  fanfare(): void;
}

export function createSfx(audio: HubAudio): MarblesSfx {
  const beep: MarblesSfx['beep'] = (freq, dur, vol = 0.04, type = 'triangle') =>
    audio.playTone({ freq, duration: dur, volume: vol, type });
  return {
    beep,
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => audio.playTone({ freq: f, duration: 0.18, volume: 0.07, type: 'square', when: i * 0.09 }));
    },
  };
}
