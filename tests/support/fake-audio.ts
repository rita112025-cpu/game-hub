import { vi } from 'vitest';

// jsdom 沒有 Web Audio；這個假物件只實作 common/audio 用到的部分，並記錄呼叫。

export class FakeParam {
  value = 1;
  setValueAtTime = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
}

export class FakeNode {
  connect = vi.fn();
  disconnect = vi.fn();
}

export class FakeGain extends FakeNode {
  gain = new FakeParam();
}

export class FakeOscillator extends FakeNode {
  type: OscillatorType = 'sine';
  frequency = new FakeParam();
  onended: (() => void) | null = null;
  /** 被不帶時間地 stop()（立即停止）過。 */
  stoppedNow = false;
  start = vi.fn();
  stop = vi.fn((when?: number) => {
    if (when === undefined) this.stoppedNow = true;
  });
}

export class FakeAudioContext {
  currentTime = 0;
  state: AudioContextState = 'running';
  destination = new FakeNode();
  gains: FakeGain[] = [];
  oscillators: FakeOscillator[] = [];

  createGain(): FakeGain {
    const g = new FakeGain();
    this.gains.push(g);
    return g;
  }

  createOscillator(): FakeOscillator {
    const o = new FakeOscillator();
    this.oscillators.push(o);
    return o;
  }

  resume = vi.fn(async () => {
    this.state = 'running';
  });

  suspend = vi.fn(async () => {
    this.state = 'suspended';
  });
}

export function fakeFactory(): { factory: () => AudioContext; contexts: FakeAudioContext[] } {
  const contexts: FakeAudioContext[] = [];
  return {
    contexts,
    factory: () => {
      const ctx = new FakeAudioContext();
      contexts.push(ctx);
      return ctx as unknown as AudioContext;
    },
  };
}
