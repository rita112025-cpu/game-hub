import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME_ENTRIES } from '../../../src/app/registry';
import type { GameAdapter, GameContext } from '../../../src/app/types';
import { createAudioEngine } from '../../../src/common/audio';
import { createGameStorage, type StorageBackend } from '../../../src/common/storage';
import { createNeonSerpentAdapter } from '../../../src/games/neon-serpent/adapter';
import { FakeAudioContext, FakeGain, FakeNode, FakeParam } from '../../support/fake-audio';
import { installResidueProbe, type ResidueProbe } from '../../support/residue';

// React 18 的 act 環境旗標；讓 act() 同步清空 React 的更新與 effect。
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** neon 的音訊會用到 fake-audio 沒有的節點與方法，在這裡補上。 */
class NeonParam extends FakeParam {
  linearRampToValueAtTime = vi.fn();
  setTargetAtTime = vi.fn();
}
class NeonGain extends FakeGain {
  override gain = new NeonParam();
  context: NeonAudioContext;
  constructor(context: NeonAudioContext) {
    super();
    this.context = context;
  }
}
class NeonAudioContext extends FakeAudioContext {
  sampleRate = 8000;
  sources: FakeNode[] = [];
  override createGain(): NeonGain {
    const g = new NeonGain(this);
    this.gains.push(g);
    return g;
  }
  override createOscillator(): ReturnType<FakeAudioContext['createOscillator']> {
    const o = super.createOscillator();
    o.frequency = new NeonParam();
    return o;
  }
  createBuffer(_channels: number, length: number): { getChannelData(): Float32Array } {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
  createBufferSource(): FakeNode & { buffer: unknown; start: ReturnType<typeof vi.fn> } {
    const s = Object.assign(new FakeNode(), { buffer: null as unknown, start: vi.fn() });
    this.sources.push(s);
    return s;
  }
  createBiquadFilter(): FakeNode & { type: string; frequency: NeonParam; Q: NeonParam } {
    return Object.assign(new FakeNode(), { type: 'lowpass', frequency: new NeonParam(), Q: new NeonParam() });
  }
}

function memory(initial: Record<string, string> = {}): StorageBackend & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

interface Setup {
  adapter: GameAdapter;
  host: HTMLElement;
  ctx: GameContext;
  backend: ReturnType<typeof memory>;
  contexts: NeonAudioContext[];
}

function setup(initial: Record<string, string> = {}, audioOn = true): Setup {
  const backend = memory(initial);
  const storage = createGameStorage('neon-serpent', backend);
  const contexts: NeonAudioContext[] = [];
  const engine = createAudioEngine(() => {
    const c = new NeonAudioContext();
    contexts.push(c);
    return c as unknown as AudioContext;
  });
  const audio = engine.channel('neon-serpent');
  audio.setEnabled(audioOn);
  const adapter = createNeonSerpentAdapter({ storage });
  const host = document.createElement('div');
  document.body.append(host);
  const ctx: GameContext = { storage, audio, theme: { accent: adapter.accent }, onExit: () => undefined };
  return { adapter, host, ctx, backend, contexts };
}

let probe: ResidueProbe;
let baseline: number;

beforeEach(() => {
  probe = installResidueProbe();
  baseline = probe.listenerCount;
  // 蘋果與噪音用 Math.random；固定成 0 → 第 1 關蘋果在 (0,0)
  vi.spyOn(Math, 'random').mockReturnValue(0);
});

afterEach(() => {
  probe.restore();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const MEDIUM_TICK = 160;

async function mounted(s: Setup): Promise<void> {
  await act(async () => {
    await s.adapter.mount(s.host, s.ctx);
  });
}

function button(s: Setup, text: string): HTMLButtonElement {
  const found = [...s.host.querySelectorAll('button')].find((b) => b.textContent?.includes(text));
  if (!found) throw new Error(`找不到按鈕「${text}」`);
  return found;
}

const hasText = (s: Setup, text: string): boolean => (s.host.textContent ?? '').includes(text);

function click(el: HTMLElement): void {
  act(() => {
    el.click();
  });
}

function key(k: string): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: k, cancelable: true }));
  });
}

function ticks(n: number): void {
  act(() => {
    vi.advanceTimersByTime(n * MEDIUM_TICK);
  });
}

async function started(initial: Record<string, string> = {}, audioOn = true): Promise<Setup> {
  const s = setup(initial, audioOn);
  await mounted(s);
  click(button(s, '開始'));
  return s;
}

describe('neon-serpent adapter：基本資料', () => {
  it('id、名稱、強調色，並已註冊', () => {
    const { adapter } = setup();
    expect([adapter.id, adapter.title, adapter.accent]).toEqual(['neon-serpent', '貪吃蛇', '#34d399']);
    expect(GAME_ENTRIES.map((e) => e.id)).toContain('neon-serpent');
  });

  it('沒有存檔時 progress 為空', () => {
    expect(setup().adapter.progress()).toEqual({});
  });

  it('progress：已解鎖關卡（0 起算 → 第 N 關）與最高分', () => {
    const { adapter } = setup({ 'game-hub:neon-serpent:unlocked-level': '3', 'game-hub:neon-serpent:high-score': '420' });
    expect(adapter.progress()).toEqual({ levels: { reached: 4, total: 8 }, best: { value: 420, unit: '分' } });
  });

  it('progress：解鎖值超出範圍時夾在 1–8', () => {
    expect(setup({ 'game-hub:neon-serpent:unlocked-level': '99' }).adapter.progress().levels).toEqual({ reached: 8, total: 8 });
    expect(setup({ 'game-hub:neon-serpent:unlocked-level': '-4' }).adapter.progress().levels).toEqual({ reached: 1, total: 8 });
  });
});

describe('舊存檔遷移（6 個 key）', () => {
  const LEGACY = {
    'snake-high-score': '380',
    'neon-serpent-unlocked-level': '5',
    'neon-serpent-difficulty': 'hard',
    'neon-serpent-sound-enabled': '0',
    'neon-serpent-sound-volume': '0.4',
    'neon-serpent-music-enabled': '0',
  };

  it('progress 讀得到舊進度，並寫入新命名空間', () => {
    const { adapter, backend } = setup(LEGACY);
    expect(adapter.progress()).toEqual({ levels: { reached: 6, total: 8 }, best: { value: 380, unit: '分' } });
    expect(Object.fromEntries([...backend.data].filter(([k]) => k.startsWith('game-hub:') && !k.includes(':migrated:')))).toEqual({
      'game-hub:neon-serpent:high-score': '380',
      'game-hub:neon-serpent:unlocked-level': '5',
      'game-hub:neon-serpent:difficulty': 'hard',
      'game-hub:neon-serpent:sound-enabled': '0',
      'game-hub:neon-serpent:sound-volume': '0.4',
      'game-hub:neon-serpent:music-enabled': '0',
    });
  });

  it('已有新 key 時不被舊值覆蓋', () => {
    const { adapter } = setup({ ...LEGACY, 'game-hub:neon-serpent:high-score': '999' });
    expect(adapter.progress().best).toEqual({ value: 999, unit: '分' });
  });

  it('掛載後畫面套用舊設定：難度、最高分、解鎖關卡、音效關閉', async () => {
    const s = setup(LEGACY);
    await mounted(s);
    expect(button(s, '困難').className).not.toBe(button(s, '簡單').className);
    expect(hasText(s, '380')).toBe(true);
    const levelButtons = [...s.host.querySelectorAll('button[title]')].filter((b) => b.getAttribute('title') !== '切換音效' && b.getAttribute('title') !== '切換背景音樂');
    expect(levelButtons.filter((b) => b.getAttribute('title') === '尚未解鎖')).toHaveLength(2);
    click(button(s, '開始'));
    ticks(5);
    // 原碼的音效開關是關的 → 不建立 AudioContext
    expect(s.contexts).toHaveLength(0);
    act(() => s.adapter.unmount());
  });
});

describe('掛載與遊玩', () => {
  it('掛上 .neon-root 與 React 畫面', async () => {
    const s = setup();
    await mounted(s);
    const root = s.host.querySelector('.neon-root');
    expect(root).not.toBeNull();
    expect(hasText(s, '貪吃蛇')).toBe(true);
    expect(hasText(s, '開始')).toBe(true);
    act(() => s.adapter.unmount());
  });

  it('開始後蛇往右走，第 10 步撞出邊界失去一條命', async () => {
    const s = await started();
    expect(hasText(s, '暫停')).toBe(true);
    ticks(9);
    expect(hasText(s, '再試一次')).toBe(false);
    ticks(1);
    expect(hasText(s, '再試一次')).toBe(true);
    expect(hasText(s, '❤❤')).toBe(true);
    act(() => s.adapter.unmount());
  });

  it('方向鍵轉向：往上走要 11 步才撞牆', async () => {
    const s = await started();
    key('ArrowUp');
    ticks(10);
    expect(hasText(s, '再試一次')).toBe(false);
    ticks(1);
    expect(hasText(s, '再試一次')).toBe(true);
    act(() => s.adapter.unmount());
  });

  it('WASD 也能轉向', async () => {
    const s = await started();
    key('w');
    ticks(10);
    expect(hasText(s, '再試一次')).toBe(false);
    act(() => s.adapter.unmount());
  });

  it('Esc 暫停後計時停止，Space 繼續', async () => {
    const s = await started();
    key('Escape');
    expect(hasText(s, '繼續')).toBe(true);
    ticks(30);
    expect(hasText(s, '再試一次')).toBe(false);
    key(' ');
    ticks(10);
    expect(hasText(s, '再試一次')).toBe(true);
    act(() => s.adapter.unmount());
  });

  it('R 回到遊戲自己的關卡選單（不是 hub 選單）', async () => {
    const s = await started();
    key('r');
    expect(hasText(s, '開始')).toBe(true);
    expect(s.host.querySelector('.neon-root')).not.toBeNull();
    act(() => s.adapter.unmount());
  });

  it('遊戲結束時最高分寫入 hub 命名空間', async () => {
    const s = await started({ 'game-hub:neon-serpent:difficulty': 'hard' });
    // hard：2 條命、間隔 120 ms。往上 10 步到頂，再往左 10 步吃到 (0,0) 的蘋果，接著撞左牆
    key('ArrowUp');
    act(() => {
      vi.advanceTimersByTime(10 * 120);
    });
    key('ArrowLeft');
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(hasText(s, '再試一次')).toBe(true);
    // 原碼只在遊戲結束（或過關）時記錄最高分
    expect(s.backend.data.get('game-hub:neon-serpent:high-score')).toBeUndefined();
    click(button(s, '再試一次'));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(hasText(s, '從第 1 關重來')).toBe(true);
    expect(s.backend.data.get('game-hub:neon-serpent:high-score')).toBe('10');
    act(() => s.adapter.unmount());
  });

  it('音效接到 hub channel：開局有聲音、配樂排程', async () => {
    const s = await started();
    ticks(3);
    expect(s.contexts).toHaveLength(1);
    expect(s.contexts[0].oscillators.length).toBeGreaterThan(0);
    act(() => s.adapter.unmount());
  });

  it('hub 關閉本遊戲音效時不出聲', async () => {
    const s = await started({}, false);
    ticks(10);
    expect(s.contexts).toHaveLength(0);
    act(() => s.adapter.unmount());
  });
});

describe('卸載零殘留（紅線）', () => {
  it('遊玩中卸載：計時器、監聽、DOM 歸零，配樂節點切斷', async () => {
    const s = await started();
    ticks(4);
    expect(probe.pendingTimers).toBeGreaterThan(0);
    const ctx = s.contexts[0];
    act(() => s.adapter.unmount());
    expect(probe.pendingTimers).toBe(0);
    expect(probe.listenerCount).toBe(baseline);
    expect(s.host.innerHTML).toBe('');
    // 配樂 bus（增益 0.9）立即切斷，不等原碼的 400 ms 淡出計時器
    const buses = ctx.gains.filter((g) => g.gain.value === 0.9);
    expect(buses.length).toBeGreaterThan(0);
    buses.forEach((b) => expect(b.disconnect).toHaveBeenCalled());
    const ticksBefore = ctx.oscillators.length;
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(ctx.oscillators.length).toBe(ticksBefore);
  });

  it('暫停中與結束畫面卸載也歸零', async () => {
    const a = await started();
    key('p');
    act(() => a.adapter.unmount());
    expect(probe.pendingTimers).toBe(0);
    expect(probe.listenerCount).toBe(baseline);

    const b = await started();
    ticks(10);
    act(() => b.adapter.unmount());
    expect(probe.pendingTimers).toBe(0);
    expect(probe.listenerCount).toBe(baseline);
  });

  it('unmount 可重複呼叫', async () => {
    const s = await started();
    act(() => s.adapter.unmount());
    expect(() => s.adapter.unmount()).not.toThrow();
  });

  it('動態載入尚未完成就卸載：載入完成後不掛上', async () => {
    const s = setup();
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = s.adapter.mount(s.host, s.ctx);
    });
    s.adapter.unmount();
    await act(async () => {
      await pending;
    });
    expect(s.host.innerHTML).toBe('');
    expect(probe.listenerCount).toBe(baseline);
  });

  it('卸載後重新掛載可再玩，狀態從存檔重讀', async () => {
    const s = await started();
    ticks(10);
    act(() => s.adapter.unmount());
    await mounted(s);
    expect(hasText(s, '開始')).toBe(true);
    click(button(s, '開始'));
    ticks(9);
    expect(hasText(s, '再試一次')).toBe(false);
    act(() => s.adapter.unmount());
    expect(probe.pendingTimers).toBe(0);
  });
});
