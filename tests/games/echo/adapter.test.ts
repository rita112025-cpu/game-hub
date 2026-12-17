import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameAdapter, GameContext } from '../../../src/app/types';
import { createAudioEngine } from '../../../src/common/audio';
import { createGameStorage, type StorageBackend } from '../../../src/common/storage';
import type { Dir } from '../../../src/games/echo/engine/maze';
import { createEchoAdapter } from '../../../src/games/echo/adapter';
import { installFakeCanvas, type FakeCanvas } from '../../support/fake-canvas';
import { fakeFactory } from '../../support/fake-audio';
import { installResidueProbe, type ResidueProbe } from '../../support/residue';

/** 第 1 關最短路徑（由原版算出）。 */
const LEVEL1_PATH: Dir[] = [1, 2, 1, 0, 1, 1, 1, 2, 2, 2, 2, 3, 0, 0, 3, 3, 3, 2, 2, 1, 0, 1, 2, 2, 1, 1];
const KEY_OF: Record<Dir, string> = { 0: 'ArrowUp', 1: 'ArrowRight', 2: 'ArrowDown', 3: 'ArrowLeft' };

function memory(initial: Record<string, string> = {}): StorageBackend & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

function setup(initial: Record<string, string> = {}) {
  const backend = memory(initial);
  const storage = createGameStorage('echo', backend);
  const audio = createAudioEngine(fakeFactory().factory).channel('echo');
  const adapter: GameAdapter = createEchoAdapter({ storage }, { rng: () => 0.5, now: () => 0 });
  const host = document.createElement('div');
  document.body.append(host);
  const ctx: GameContext = { storage, audio, theme: { accent: adapter.accent }, onExit: () => undefined };
  const q = <T extends HTMLElement = HTMLElement>(ref: string) => host.querySelector(`[data-ref="${ref}"]`) as T;
  return { adapter, host, ctx, backend, q };
}

const key = (k: string): boolean => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, cancelable: true }));

function pointer(target: EventTarget, type: string, x: number, y: number, pointerId = 1): void {
  const e = new Event(type, { bubbles: true });
  Object.defineProperties(e, { clientX: { value: x }, clientY: { value: y }, pointerId: { value: pointerId } });
  target.dispatchEvent(e);
}

let probe: ResidueProbe;
let canvas: FakeCanvas;

beforeEach(() => {
  probe = installResidueProbe();
  canvas = installFakeCanvas();
});

afterEach(() => {
  canvas.restore();
  probe.restore();
  document.body.innerHTML = '';
});

describe('掛載與操作', () => {
  it('新玩家從第 1 關開始，HUD 照原版', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    expect(s.q('lvl').textContent).toBe('第 1 關');
    expect(s.q('pulses').textContent).toBe('脈衝 17/17');
    expect(s.q('seed').textContent).toBe('種子 7936');
    expect(s.q<HTMLButtonElement>('prev').disabled).toBe(true);
    expect(s.q<HTMLButtonElement>('next').disabled).toBe(true);
    expect(s.q('hint').textContent).toContain('走到右下角出口過關');
    s.adapter.unmount();
  });

  it('繪圖迴圈每幀畫一次', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    expect(probe.pendingFrames).toBe(1);
    probe.flushFrame(16);
    probe.flushFrame(32);
    expect(canvas.calls.get('fillRect')).toBe(2);
    expect(probe.pendingFrames).toBe(1);
    s.adapter.unmount();
  });

  it('空白鍵與「脈衝」按鈕各扣一次脈衝；撞牆也扣', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    expect(key(' ')).toBe(false);
    expect(s.q('pulses').textContent).toBe('脈衝 16/17');
    s.q<HTMLButtonElement>('pulseBtn').click();
    expect(s.q('pulses').textContent).toBe('脈衝 15/17');
    key('ArrowUp');
    expect(s.q('pulses').textContent).toBe('脈衝 14/17');
    key('d');
    expect(s.q('pulses').textContent).toBe('脈衝 14/17');
    s.adapter.unmount();
  });

  it('滑動 24px 以上才移動；往上滑撞牆扣脈衝', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    const stage = s.q('stage');
    pointer(stage, 'pointerdown', 100, 100);
    pointer(stage, 'pointerup', 100, 80);
    expect(s.q('pulses').textContent).toBe('脈衝 17/17');
    pointer(stage, 'pointerdown', 100, 100);
    pointer(stage, 'pointerup', 100, 70);
    expect(s.q('pulses').textContent).toBe('脈衝 16/17');
    pointer(stage, 'pointerdown', 100, 100, 1);
    pointer(stage, 'pointerup', 100, 40, 2);
    expect(s.q('pulses').textContent).toBe('脈衝 16/17');
    s.adapter.unmount();
  });

  it('走到出口過關：3 星、寫存檔、Enter 進下一關', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    LEVEL1_PATH.forEach((d) => key(KEY_OF[d]));
    expect(s.q('overlay').classList.contains('show')).toBe(true);
    expect(s.q('ovTitle').textContent).toBe('過關！');
    expect(s.q('ovStars').textContent).toBe('★★★');
    expect(s.q('lvl').textContent).toBe('第 1 關 ★★★');
    expect(JSON.parse(s.backend.data.get('game-hub:echo:progress') ?? 'null')).toEqual({ unlocked: 2, best: { 1: 3 } });
    expect(key('Enter')).toBe(false);
    expect(s.q('overlay').classList.contains('show')).toBe(false);
    expect(s.q('lvl').textContent).toBe('第 2 關');
    expect(s.q('seed').textContent).toBe('種子 15855');
    expect(s.q<HTMLButtonElement>('prev').disabled).toBe(false);
    s.adapter.unmount();
  });

  it('脈衝用完 900 ms 後判定失敗；Enter 以同種子重試', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    for (let i = 0; i < 17; i++) key(' ');
    expect(s.q<HTMLButtonElement>('pulseBtn').disabled).toBe(true);
    await vi.advanceTimersByTimeAsync(899);
    expect(s.q('overlay').classList.contains('show')).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.q('ovTitle').textContent).toBe('脈衝用完了');
    expect(s.q('btnNext').style.display).toBe('none');
    expect(s.backend.data.has('game-hub:echo:progress')).toBe(false);
    expect(key('Enter')).toBe(false);
    expect(s.q('pulses').textContent).toBe('脈衝 17/17');
    expect(s.q('seed').textContent).toBe('種子 7936');
    s.adapter.unmount();
  });

  it('結算視窗沒開時 Enter 不攔截', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    expect(key('Enter')).toBe(true);
    s.adapter.unmount();
  });

  it('等待判定失敗時按重試，失敗計時取消', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    for (let i = 0; i < 17; i++) key(' ');
    s.q<HTMLButtonElement>('btnRetry').click();
    await vi.advanceTimersByTimeAsync(2000);
    expect(s.q('overlay').classList.contains('show')).toBe(false);
    expect(s.q('pulses').textContent).toBe('脈衝 17/17');
    s.adapter.unmount();
  });

  it('canvas 無法使用時掛載失敗且不留下畫面', async () => {
    canvas.restore();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const s = setup();
    await expect(s.adapter.mount(s.host, s.ctx)).rejects.toThrow('canvas');
    expect(s.host.childElementCount).toBe(0);
    expect(probe.pendingFrames).toBe(0);
  });
});

describe('unmount 殘留為零', () => {
  it('等待判定失敗中離開：DOM、RAF、鍵盤、resize、計時器全部歸零', async () => {
    const s = setup();
    const listeners = probe.listenerCount;
    const timers = probe.pendingTimers;
    await s.adapter.mount(s.host, s.ctx);
    for (let i = 0; i < 17; i++) key(' ');
    expect(probe.listenerCount).toBeGreaterThan(listeners);
    expect(probe.pendingTimers).toBeGreaterThan(timers);

    s.adapter.unmount();

    expect(s.host.childElementCount).toBe(0);
    expect(probe.pendingFrames).toBe(0);
    expect(probe.listenerCount).toBe(listeners);
    expect(probe.pendingTimers).toBe(timers);
  });

  it('ResizeObserver 會解除', async () => {
    const disconnect = vi.fn();
    const observe = vi.fn();
    vi.stubGlobal('ResizeObserver', class { observe = observe; disconnect = disconnect; unobserve = vi.fn(); });
    try {
      const s = setup();
      await s.adapter.mount(s.host, s.ctx);
      expect(observe).toHaveBeenCalledWith(s.q('stage'));
      s.adapter.unmount();
      expect(disconnect).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('unmount 可重複呼叫；離開後按鍵無作用', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    const pulses = s.q('pulses');
    s.adapter.unmount();
    expect(() => s.adapter.unmount()).not.toThrow();
    expect(key(' ')).toBe(true);
    expect(pulses.textContent).toBe('脈衝 17/17');
  });
});

describe('舊存檔遷移與進度', () => {
  const legacy = { 'echoMaze.v1': JSON.stringify({ unlocked: 6, best: { 1: 3, 2: 2, 5: 1 } }) };

  it('沒玩過時 progress 為空', () => {
    expect(setup().adapter.progress()).toEqual({});
  });

  it('舊 repo 存檔搬到新命名空間，舊鍵保留；選單進度沒有總數', () => {
    const s = setup(legacy);
    expect(s.adapter.progress()).toEqual({ stars: { earned: 6 }, levels: { reached: 6 } });
    expect(s.backend.data.get('game-hub:echo:progress')).toBe(legacy['echoMaze.v1']);
    expect(s.backend.data.has('echoMaze.v1')).toBe(true);
  });

  it('進入遊戲從已解鎖的最高關開始', async () => {
    const s = setup(legacy);
    await s.adapter.mount(s.host, s.ctx);
    expect(s.q('lvl').textContent).toBe('第 6 關');
    expect(s.q<HTMLButtonElement>('next').disabled).toBe(true);
    s.q<HTMLButtonElement>('prev').click();
    expect(s.q('lvl').textContent).toBe('第 5 關 ★☆☆');
    expect(s.q<HTMLButtonElement>('next').disabled).toBe(false);
    s.adapter.unmount();
  });

  it('壞掉的存檔視為新玩家', async () => {
    const s = setup({ 'game-hub:echo:progress': JSON.stringify({ unlocked: 'x' }) });
    await s.adapter.mount(s.host, s.ctx);
    expect(s.q('lvl').textContent).toBe('第 1 關');
    s.adapter.unmount();
  });
});

describe('繪圖迴圈的時間戳', () => {
  it('幀時間戳早於發出脈衝的時間時不拋錯，迴圈繼續', async () => {
    const backend = memory();
    const storage = createGameStorage('echo', backend);
    const audio = createAudioEngine(fakeFactory().factory).channel('echo');
    const adapter = createEchoAdapter({ storage }, { rng: () => 0.5, now: () => 1000 });
    const host = document.createElement('div');
    document.body.append(host);
    await adapter.mount(host, { storage, audio, theme: { accent: adapter.accent }, onExit: () => undefined });
    key(' ');
    expect(() => probe.flushFrame(990)).not.toThrow();
    expect(probe.pendingFrames).toBe(1);
    expect(() => probe.flushFrame(1400)).not.toThrow();
    expect(canvas.calls.get('arc')).toBeGreaterThan(0);
    adapter.unmount();
  });
});
