import { describe, expect, it } from 'vitest';
import { createAudioEngine } from '../../src/common/audio';
import { fakeFactory } from '../support/fake-audio';

describe('AudioContext 單例', () => {
  it('還沒出聲前不建立 AudioContext', () => {
    const { factory, contexts } = fakeFactory();
    const engine = createAudioEngine(factory);
    engine.channel('bingo');
    expect(contexts).toHaveLength(0);
  });

  it('多個 channel、多次出聲只建立一個 AudioContext', () => {
    const { factory, contexts } = fakeFactory();
    const engine = createAudioEngine(factory);
    engine.channel('bingo').playTone({ freq: 880, duration: 0.15 });
    engine.channel('echo').playTone({ freq: 440, duration: 0.1 });
    engine.channel('bingo').playTone({ freq: 660, duration: 0.1 });
    expect(contexts).toHaveLength(1);
    expect(contexts[0].oscillators).toHaveLength(3);
  });

  it('同一個 id 拿到同一個 channel', () => {
    const engine = createAudioEngine(fakeFactory().factory);
    expect(engine.channel('bingo')).toBe(engine.channel('bingo'));
  });

  it('AudioContext 建立失敗時靜默略過，之後不再重試', () => {
    let calls = 0;
    const engine = createAudioEngine(() => {
      calls++;
      throw new Error('no audio');
    });
    const ch = engine.channel('bingo');
    expect(() => ch.playTone({ freq: 440, duration: 0.1 })).not.toThrow();
    ch.playTone({ freq: 440, duration: 0.1 });
    expect(calls).toBe(1);
    expect(ch.connect()).toBeNull();
  });
});

describe('音色參數照遊戲傳入', () => {
  it('頻率、波形、音量、延遲與衰減都照參數排程', () => {
    const { factory, contexts } = fakeFactory();
    const engine = createAudioEngine(factory);
    engine.channel('bingo').playTone({ freq: 600, duration: 0.04, type: 'square', volume: 0.04, when: 0.5 });
    const ctx = contexts[0];
    ctx.currentTime = 0;
    const osc = ctx.oscillators[0];
    const toneGain = ctx.gains[ctx.gains.length - 1];
    expect(osc.type).toBe('square');
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(600, 0.5);
    expect(toneGain.gain.setValueAtTime).toHaveBeenCalledWith(0.04, 0.5);
    expect(toneGain.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.0001, 0.54);
    expect(osc.start).toHaveBeenCalledWith(0.5);
    expect(osc.stop).toHaveBeenCalledWith(0.54);
  });

  it('預設值為 sine、0.15、立即', () => {
    const { factory, contexts } = fakeFactory();
    createAudioEngine(factory).channel('x').playTone({ freq: 300, duration: 0.12 });
    const ctx = contexts[0];
    expect(ctx.oscillators[0].type).toBe('sine');
    expect(ctx.gains[ctx.gains.length - 1].gain.setValueAtTime).toHaveBeenCalledWith(0.15, 0);
    expect(ctx.oscillators[0].frequency.exponentialRampToValueAtTime).not.toHaveBeenCalled();
  });

  it('slide：播放期間頻率指數滑到 freq + slide', () => {
    const { factory, contexts } = fakeFactory();
    createAudioEngine(factory).channel('x').playTone({ freq: 520, duration: 0.09, slide: -200, when: 0.25 });
    const osc = contexts[0].oscillators[0];
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(520, 0.25);
    const [target, at] = osc.frequency.exponentialRampToValueAtTime.mock.calls[0];
    expect(target).toBe(320);
    expect(at).toBeCloseTo(0.34, 10);
  });

  it('slide 的目標頻率最低 40 Hz', () => {
    const { factory, contexts } = fakeFactory();
    createAudioEngine(factory).channel('x').playTone({ freq: 120, duration: 0.35, slide: -80 });
    expect(contexts[0].oscillators[0].frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(40, 0.35);
  });
});

describe('開關與音量', () => {
  it('主開關關閉時不出聲，也不建立 AudioContext', () => {
    const { factory, contexts } = fakeFactory();
    const engine = createAudioEngine(factory);
    engine.setEnabled(false);
    engine.channel('bingo').playTone({ freq: 440, duration: 0.1 });
    expect(contexts).toHaveLength(0);
    expect(engine.channel('bingo').connect()).toBeNull();
  });

  it('channel 開關互相獨立', () => {
    const { factory, contexts } = fakeFactory();
    const engine = createAudioEngine(factory);
    engine.channel('bingo').setEnabled(false);
    engine.channel('bingo').playTone({ freq: 440, duration: 0.1 });
    engine.channel('echo').playTone({ freq: 440, duration: 0.1 });
    expect(engine.channel('bingo').enabled).toBe(false);
    expect(engine.channel('echo').enabled).toBe(true);
    expect(contexts[0].oscillators).toHaveLength(1);
  });

  it('主開關關閉時主增益歸零，重開恢復音量', () => {
    const { factory, contexts } = fakeFactory();
    const engine = createAudioEngine(factory);
    engine.setVolume(0.6);
    engine.channel('bingo').playTone({ freq: 440, duration: 0.1 });
    const master = contexts[0].gains[0];
    expect(master.gain.value).toBe(0.6);
    engine.setEnabled(false);
    expect(master.gain.value).toBe(0);
    engine.setEnabled(true);
    expect(master.gain.value).toBe(0.6);
  });

  it('音量夾在 0–1', () => {
    const engine = createAudioEngine(fakeFactory().factory);
    engine.setVolume(3);
    expect(engine.volume).toBe(1);
    engine.setVolume(-1);
    expect(engine.volume).toBe(0);
    engine.setVolume(Number.NaN);
    expect(engine.volume).toBe(0);
  });

  it('channel 關閉時把已建立的輸出增益設為 0', () => {
    const { factory } = fakeFactory();
    const ch = createAudioEngine(factory).channel('neon-serpent');
    const link = ch.connect();
    expect(link).not.toBeNull();
    ch.setEnabled(false);
    expect((link?.output as unknown as { gain: { value: number } }).gain.value).toBe(0);
  });
});

describe('stopAll 與 suspend', () => {
  it('stopAll 停掉進行中的聲音並切斷輸出', () => {
    const { factory, contexts } = fakeFactory();
    const engine = createAudioEngine(factory);
    const ch = engine.channel('bingo');
    ch.playTone({ freq: 440, duration: 1 });
    ch.playTone({ freq: 660, duration: 1 });
    const [a, b] = contexts[0].oscillators;
    a.onended?.();
    ch.stopAll();
    expect(a.stop).toHaveBeenCalledTimes(1);
    expect(b.stop).toHaveBeenCalledTimes(2);
    const channelOut = contexts[0].gains[1];
    expect(channelOut.disconnect).toHaveBeenCalled();
  });

  it('stopAll 不影響其他 channel', () => {
    const { factory, contexts } = fakeFactory();
    const engine = createAudioEngine(factory);
    engine.channel('bingo').playTone({ freq: 440, duration: 1 });
    engine.channel('echo').playTone({ freq: 440, duration: 1 });
    engine.channel('bingo').stopAll();
    const [bingoOsc, echoOsc] = contexts[0].oscillators;
    expect(bingoOsc.stop).toHaveBeenCalledTimes(2);
    expect(echoOsc.stop).toHaveBeenCalledTimes(1);
  });

  it('stopAll 後再出聲會建立新的輸出，AudioContext 仍只有一個', () => {
    const { factory, contexts } = fakeFactory();
    const ch = createAudioEngine(factory).channel('bingo');
    ch.playTone({ freq: 440, duration: 1 });
    ch.stopAll();
    ch.playTone({ freq: 440, duration: 1 });
    expect(contexts).toHaveLength(1);
    expect(contexts[0].oscillators).toHaveLength(2);
  });

  it('suspend 暫停 AudioContext，下次出聲自動 resume', async () => {
    const { factory, contexts } = fakeFactory();
    const engine = createAudioEngine(factory);
    engine.channel('bingo').playTone({ freq: 440, duration: 0.1 });
    await engine.suspend();
    expect(contexts[0].state).toBe('suspended');
    engine.channel('bingo').playTone({ freq: 440, duration: 0.1 });
    expect(contexts[0].resume).toHaveBeenCalled();
  });

  it('從未出聲時 suspend 不做事', async () => {
    const { factory, contexts } = fakeFactory();
    await createAudioEngine(factory).suspend();
    expect(contexts).toHaveLength(0);
  });
});
