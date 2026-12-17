import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameAdapter, GameContext } from '../../../src/app/types';
import { createAudioEngine } from '../../../src/common/audio';
import { createGameStorage, type StorageBackend } from '../../../src/common/storage';
import { createMarblesAdapter } from '../../../src/games/marbles/adapter';
import { installFakeCanvas, type FakeCanvas } from '../../support/fake-canvas';
import { fakeFactory, type FakeAudioContext } from '../../support/fake-audio';
import { installResidueProbe, type ResidueProbe } from '../../support/residue';

function memory(initial: Record<string, string> = {}): StorageBackend & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

interface Setup {
  adapter: GameAdapter;
  host: HTMLElement;
  ctx: GameContext;
  backend: ReturnType<typeof memory>;
  contexts: FakeAudioContext[];
  /** 下一批亂數；用完後一律 0.5（不是金珠、碰撞沒有偏移）。 */
  queue: number[];
  q(ref: string): HTMLElement;
}

function setup(initial: Record<string, string> = {}): Setup {
  const backend = memory(initial);
  const storage = createGameStorage('marbles', backend);
  const { factory, contexts } = fakeFactory();
  const audio = createAudioEngine(factory).channel('marbles');
  const queue: number[] = [];
  const adapter = createMarblesAdapter({ storage }, { random: () => queue.shift() ?? 0.5, now: () => clock });
  const host = document.createElement('div');
  document.body.append(host);
  const ctx: GameContext = { storage, audio, theme: { accent: adapter.accent }, onExit: () => undefined };
  return { adapter, host, ctx, backend, contexts, queue, q: (ref) => host.querySelector(`[data-ref="${ref}"]`) as HTMLElement };
}

let probe: ResidueProbe;
let canvas: FakeCanvas;
let clock = 0;

/** 推進 n 幀，每幀 33 ms（等於原碼的 dt 上限）。 */
function frames(n: number): void {
  for (let i = 0; i < n; i++) {
    clock += 33;
    probe.flushFrame(clock);
  }
}

const keyDown = (code: string, repeat = false): boolean =>
  window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code === 'Space' ? ' ' : code, repeat, cancelable: true }));
const keyUp = (code: string): boolean =>
  window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code === 'Space' ? ' ' : code, cancelable: true }));
const pointer = (el: EventTarget, type: string): boolean => {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'pointerId', { value: 1 });
  return el.dispatchEvent(e);
};

async function started(initial: Record<string, string> = {}): Promise<Setup> {
  const s = setup(initial);
  await s.adapter.mount(s.host, s.ctx);
  frames(1);
  (s.q('startBtn') as HTMLButtonElement).click();
  return s;
}

/**
 * 按住拉桿 holdFrames 幀後放開，再跑 afterFrames 幀（預設 10 秒）讓彈珠落定。
 * 原碼在彈珠離開發射道時就裝填下一顆，所以場上可能同時有好幾顆。
 */
function shoot(s: Setup, holdFrames: number, afterFrames = 300): void {
  pointer(s.q('pull'), 'pointerdown');
  frames(holdFrames);
  pointer(s.q('pull'), 'pointerup');
  for (let i = 0; i < afterFrames && s.q('overlay').hidden; i++) frames(1);
}

beforeEach(() => {
  clock = 0;
  probe = installResidueProbe();
  canvas = installFakeCanvas();
});

afterEach(() => {
  canvas.restore();
  probe.restore();
  document.body.innerHTML = '';
});

describe('掛載', () => {
  it('畫面文字照原版；開局前繪圖迴圈就在跑', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    expect(s.host.querySelector('h1')?.textContent).toBe('夜市彈珠台');
    expect(s.q('ovTitle').textContent).toBe('十顆彈珠，賭一晚手氣');
    expect([s.q('score').textContent, s.q('left').textContent, s.q('best').textContent]).toEqual(['0', '10', '0']);
    expect(probe.pendingFrames).toBe(1);
    frames(2);
    expect(canvas.calls.get('fillText')).toBeGreaterThan(0);
    expect(probe.pendingFrames).toBe(1);
    s.adapter.unmount();
  });
});

describe('一局', () => {
  it('開始：收起開始畫面，裝填第一顆（剩 9）', async () => {
    const s = await started();
    expect(s.q('overlay').hidden).toBe(true);
    expect(s.q('left').textContent).toBe('9');
    s.adapter.unmount();
  });

  it('按住拉桿蓄力：力道條變長、按鈕壓下；放開發射並出聲', async () => {
    const s = await started();
    pointer(s.q('pull'), 'pointerdown');
    expect(s.q('pull').classList.contains('held')).toBe(true);
    frames(10);
    expect(parseFloat(s.q('meter').style.width)).toBeCloseTo(0.033 * 10 * 0.9 * 100, 6);
    pointer(s.q('pull'), 'pointerup');
    expect(s.q('pull').classList.contains('held')).toBe(false);
    const osc = s.contexts[0].oscillators.at(-1);
    expect([osc?.type, osc?.frequency.setValueAtTime.mock.calls[0][0]]).toEqual(['sawtooth', 180]);
    frames(1);
    expect(s.q('meter').style.width).toBe('0%');
    s.adapter.unmount();
  });

  it('力道不夠：彈珠滑回原位，不少一顆，可以再拉', async () => {
    const s = await started();
    pointer(s.q('pull'), 'pointerdown');
    pointer(s.q('pull'), 'pointerup');
    frames(120);
    expect(s.q('left').textContent).toBe('9');
    pointer(s.q('pull'), 'pointerdown');
    expect(s.q('pull').classList.contains('held')).toBe(true);
    s.adapter.unmount();
  });

  it('畫面上按住也能蓄力', async () => {
    const s = await started();
    pointer(s.q('cv'), 'pointerdown');
    expect(s.q('pull').classList.contains('held')).toBe(true);
    pointer(s.q('cv'), 'pointerup');
    s.adapter.unmount();
  });

  it('全力發射：彈珠一離開發射道就裝填下一顆；落進格子得分', async () => {
    const s = await started();
    pointer(s.q('pull'), 'pointerdown');
    frames(40);
    pointer(s.q('pull'), 'pointerup');
    frames(30);
    expect(s.q('left').textContent).toBe('8');
    frames(300);
    expect(Number(s.q('score').textContent)).toBeGreaterThan(0);
    expect(s.q('left').textContent).toBe('8');
    s.adapter.unmount();
  });

  it('空白鍵按住蓄力、放開發射，自動重複不重新蓄力', async () => {
    const s = await started();
    expect(keyDown('Space')).toBe(false);
    expect(s.q('pull').classList.contains('held')).toBe(true);
    frames(10);
    const w = s.q('meter').style.width;
    keyDown('Space', true);
    frames(1);
    expect(parseFloat(s.q('meter').style.width)).toBeGreaterThan(parseFloat(w));
    expect(keyUp('Space')).toBe(false);
    expect(s.q('pull').classList.contains('held')).toBe(false);
    s.adapter.unmount();
  });

  it('開局前空白鍵或 Enter 都能開始', async () => {
    for (const code of ['Space', 'Enter']) {
      const s = setup();
      await s.adapter.mount(s.host, s.ctx);
      expect(keyDown(code)).toBe(false);
      expect(s.q('overlay').hidden).toBe(true);
      s.adapter.unmount();
    }
  });

  it('金珠出現時提示，700 ms 後收起', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    s.queue.push(0.05);
    (s.q('startBtn') as HTMLButtonElement).click();
    expect(s.q('toast').textContent).toBe('金珠出現！');
    expect(s.q('toast').classList.contains('show')).toBe(true);
    vi.advanceTimersByTime(699);
    expect(s.q('toast').classList.contains('show')).toBe(true);
    vi.advanceTimersByTime(1);
    expect(s.q('toast').classList.contains('show')).toBe(false);
    s.adapter.unmount();
  });

  it('打完 10 顆：新紀錄畫面、排名、存最高分；Enter 再玩一局', async () => {
    const s = await started();
    for (let i = 0; i < 40 && s.q('overlay').hidden; i++) shoot(s, 40);
    expect(s.q('overlay').hidden).toBe(false);
    const score = Number(s.q('ovScore').textContent);
    expect(score).toBeGreaterThan(0);
    expect(s.q('ovTitle').textContent).toBe('新紀錄！');
    expect(s.q('ovText').textContent).toMatch(/^10 顆彈珠打完了。(夜市新手|手氣不錯|熟客等級|彈珠殺手|夜市彈珠之神)/);
    expect(s.q('ovText').querySelector('strong')).not.toBeNull();
    expect(s.q('startBtn').textContent).toBe('再玩一局');
    expect(s.backend.data.get('game-hub:marbles:best')).toBe(String(score));
    expect(s.q('best').textContent).toBe(String(score));
    keyDown('Enter');
    expect(s.q('overlay').hidden).toBe(true);
    expect([s.q('score').textContent, s.q('left').textContent]).toEqual(['0', '9']);
    s.adapter.unmount();
  });

  it('沒破紀錄：顯示「這局結束」', async () => {
    const s = await started({ 'game-hub:marbles:best': '999999' });
    for (let i = 0; i < 40 && s.q('overlay').hidden; i++) shoot(s, 40);
    expect(s.q('ovTitle').textContent).toBe('這局結束');
    expect(s.backend.data.get('game-hub:marbles:best')).toBe('999999');
    s.adapter.unmount();
  });
});

describe('卸載', () => {
  it('玩到一半離開：照原碼不存分', async () => {
    const s = await started();
    shoot(s, 40);
    expect(Number(s.q('score').textContent)).toBeGreaterThan(0);
    s.adapter.unmount();
    expect(s.backend.data.has('game-hub:marbles:best')).toBe(false);
    expect(s.host.children).toHaveLength(0);
  });

  it('殘留歸零：RAF、計時器、鍵盤、視窗監聽', async () => {
    const listeners = probe.listenerCount;
    const timers = probe.pendingTimers;
    const s = await started();
    shoot(s, 40);
    expect(probe.listenerCount).toBeGreaterThan(listeners);
    s.adapter.unmount();
    expect(probe.pendingFrames).toBe(0);
    expect(probe.listenerCount).toBe(listeners);
    expect(probe.pendingTimers).toBe(timers);
    expect(keyDown('Space')).toBe(true);
  });

  it('unmount 可重複呼叫', async () => {
    const s = await started();
    s.adapter.unmount();
    expect(() => s.adapter.unmount()).not.toThrow();
  });

  it('沒有 canvas 2D 時掛載失敗且不留殘留', async () => {
    canvas.restore();
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = (() => null) as typeof original;
    const listeners = probe.listenerCount;
    const s = setup();
    await expect(s.adapter.mount(s.host, s.ctx)).rejects.toThrow('canvas 2D');
    expect(s.host.children).toHaveLength(0);
    expect(probe.listenerCount).toBe(listeners);
    HTMLCanvasElement.prototype.getContext = original;
    canvas = installFakeCanvas();
  });
});

describe('存檔與選單進度', () => {
  it('沒有紀錄：選單顯示尚未遊玩', () => {
    expect(setup().adapter.progress()).toEqual({});
  });

  it('舊鍵 marble-best 遷移到新命名空間，舊鍵保留', async () => {
    const s = setup({ 'marble-best': '3200' });
    expect(s.adapter.progress()).toEqual({ best: { value: 3200, unit: '分' } });
    expect(s.backend.data.get('game-hub:marbles:best')).toBe('3200');
    expect(s.backend.data.get('marble-best')).toBe('3200');
    await s.adapter.mount(s.host, s.ctx);
    expect(s.q('best').textContent).toBe('3200');
    s.adapter.unmount();
  });
});
