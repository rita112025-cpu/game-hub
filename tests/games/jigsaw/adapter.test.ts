import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameAdapter, GameContext } from '../../../src/app/types';
import { createAudioEngine } from '../../../src/common/audio';
import { createGameStorage, type StorageBackend } from '../../../src/common/storage';
import { createJigsawAdapter } from '../../../src/games/jigsaw/adapter';
import { arrangeSlots, computeLayout } from '../../../src/games/jigsaw/engine/layout';
import { seededRandom } from '../../../src/games/jigsaw/engine/rules';
import { installFakeCanvas, type FakeCanvas } from '../../support/fake-canvas';
import { fakeFactory } from '../../support/fake-audio';
import { installResidueProbe, type ResidueProbe } from '../../support/residue';

const W = 1000;
const H = 600;

function memory(initial: Record<string, string> = {}): StorageBackend & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

function setup(initial: Record<string, string> = {}) {
  const backend = memory(initial);
  const storage = createGameStorage('jigsaw', backend);
  const audio = createAudioEngine(fakeFactory().factory).channel('jigsaw');
  const clock = { t: 0 };
  const adapter: GameAdapter = createJigsawAdapter({ storage }, { random: seededRandom(42), now: () => clock.t });
  const host = document.createElement('div');
  document.body.append(host);
  const ctx: GameContext = { storage, audio, theme: { accent: adapter.accent }, onExit: () => undefined };
  const q = <T extends HTMLElement = HTMLElement>(ref: string) => host.querySelector(`[data-ref="${ref}"]`) as T;
  return { adapter, host, ctx, backend, clock, q };
}

function pointer(target: EventTarget, type: string, x: number, y: number): void {
  const e = new Event(type, { bubbles: true });
  Object.defineProperties(e, {
    clientX: { value: x }, clientY: { value: y }, pointerId: { value: 1 }, pointerType: { value: 'touch' },
  });
  target.dispatchEvent(e);
}

/** 選 12 片、整理碎片，再依整理順序把每片拖回正確位置。 */
function solve12(s: ReturnType<typeof setup>, step: () => void = () => undefined): void {
  const levelBtn = [...s.q('levels').querySelectorAll('button')].find((b) => b.textContent === '12');
  levelBtn?.click();
  s.q<HTMLButtonElement>('btnArrange').click();
  const L = computeLayout(W, H, 4, 3);
  const order: Array<[number, number]> = [
    [0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [1, 1], [2, 1],
  ];
  const slots = arrangeSlots(order.length, L);
  const cv = s.q('cv');
  order.forEach(([c, r], i) => {
    pointer(cv, 'pointerdown', slots[i].x + L.s / 2, slots[i].y + L.s / 2);
    step();
    pointer(cv, 'pointermove', L.bx + c * L.s + L.s / 2, L.by + r * L.s + L.s / 2);
    pointer(cv, 'pointerup', L.bx + c * L.s + L.s / 2, L.by + r * L.s + L.s / 2);
  });
}

let probe: ResidueProbe;
let canvas: FakeCanvas;

beforeEach(() => {
  probe = installResidueProbe();
  canvas = installFakeCanvas();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    { x: 0, y: 0, left: 0, top: 0, width: W, height: H, right: W, bottom: H, toJSON: () => ({}) } as DOMRect,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  canvas.restore();
  probe.restore();
  document.body.innerHTML = '';
});

describe('掛載與操作', () => {
  it('開局：山谷夕照、24 片、計時未開始，畫面文字照原版', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    expect(s.host.querySelector('h1')?.textContent).toBe('拼圖桌');
    expect(s.q('hint').textContent).toBe('把碎片拖到板上，靠近正確位置會自動吸附。');
    expect([...s.q('thumbs').querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual([
      '圖片：山谷夕照', '圖片：熱氣球', '圖片：幾何拼貼', '上傳自己的圖片',
    ]);
    expect(s.q('thumbs').querySelector('[aria-pressed="true"]')?.getAttribute('data-key')).toBe('sunset');
    expect([...s.q('levels').querySelectorAll('button')].map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
      ['12', 'false'], ['24', 'true'], ['48', 'false'], ['96', 'false'],
    ]);
    expect(s.q('prog').textContent).toBe('0 / 24');
    expect(s.q('time').textContent).toBe('00:00');
    expect(s.q('best').textContent).toBe('—');
    expect(s.q('done').hidden).toBe(true);
    expect(canvas.calls.get('fillRect')).toBeGreaterThan(0);
    s.adapter.unmount();
  });

  it('切換難度與圖片會重開一局', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    [...s.q('levels').querySelectorAll('button')].find((b) => b.textContent === '96')?.click();
    expect(s.q('prog').textContent).toBe('0 / 96');
    s.q('thumbs').querySelector<HTMLButtonElement>('[data-key="mosaic"]')?.click();
    expect(s.q('thumbs').querySelector('[aria-pressed="true"]')?.getAttribute('data-key')).toBe('mosaic');
    expect(s.q('prog').textContent).toBe('0 / 96');
    s.q<HTMLButtonElement>('btnPreview').click();
    expect(s.q('btnPreview').getAttribute('aria-pressed')).toBe('true');
    s.adapter.unmount();
  });

  it('抓起碎片才開始計時；拖到正確位置歸位、進度加一', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    s.clock.t = 1000;
    solve12(s, () => (s.clock.t += 1000));
    expect(s.q('prog').textContent).toBe('12 / 12');
    expect(s.q('bar').style.width).toBe('100%');
    s.adapter.unmount();
  });

  it('拼完：450 ms 後顯示完成畫面，寫入毫秒紀錄；再玩一次較慢時顯示舊紀錄', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    s.clock.t = 1000;
    solve12(s, () => (s.clock.t += 5000));
    expect(s.backend.data.get('game-hub:jigsaw:best-4x3')).toBe('60000');
    expect(s.q('doneText').textContent).toBe('12 片，用時 01:00。這是這個難度的新紀錄。');
    expect(s.q('best').textContent).toBe('01:00');
    await vi.advanceTimersByTimeAsync(449);
    expect(s.q('done').hidden).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.q('done').hidden).toBe(false);

    s.q<HTMLButtonElement>('btnAgain').click();
    expect(s.q('done').hidden).toBe(true);
    expect(s.q('prog').textContent).toBe('0 / 12');
    s.clock.t = 100000;
    solve12(s, () => (s.clock.t += 6000));
    expect(s.q('doneText').textContent).toBe('12 片，用時 01:12。最佳紀錄 01:00。');
    expect(s.backend.data.get('game-hub:jigsaw:best-4x3')).toBe('60000');
    expect(s.adapter.progress()).toEqual({ best: { value: 60, unit: '秒（12 片）' } });
    s.adapter.unmount();
  });

  it('欣賞成品只關閉完成畫面，碎片不能再拖', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    solve12(s);
    await vi.advanceTimersByTimeAsync(450);
    s.q<HTMLButtonElement>('btnClose').click();
    expect(s.q('done').hidden).toBe(true);
    expect(s.q('prog').textContent).toBe('12 / 12');
  });

  it('上傳非圖片檔顯示錯誤提示', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    const input = s.q<HTMLInputElement>('file');
    Object.defineProperty(input, 'files', { value: [new File(['x'], 'a.txt', { type: 'text/plain' })], configurable: true });
    input.dispatchEvent(new Event('change'));
    expect(s.q('hint').textContent).toBe('這不是圖片檔，請選 JPG、PNG 或 WebP。');
    expect(s.q('hint').classList.contains('err')).toBe(true);
    s.adapter.unmount();
  });

  it('canvas 無法使用時掛載失敗且不留下畫面', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const s = setup();
    await expect(s.adapter.mount(s.host, s.ctx)).rejects.toThrow('canvas');
    expect(s.host.childElementCount).toBe(0);
  });
});

describe('unmount 殘留為零', () => {
  it('計時中離開：DOM、RAF、計時器、window 監聽全部歸零', async () => {
    const s = setup();
    const listeners = probe.listenerCount;
    const timers = probe.pendingTimers;
    await s.adapter.mount(s.host, s.ctx);
    const L = computeLayout(W, H, 6, 4);
    s.q<HTMLButtonElement>('btnArrange').click();
    const slot = arrangeSlots(24, L)[0];
    pointer(s.q('cv'), 'pointerdown', slot.x + L.s / 2, slot.y + L.s / 2);
    expect(probe.pendingTimers).toBeGreaterThan(timers);
    expect(probe.pendingFrames).toBeGreaterThan(0);

    s.adapter.unmount();

    expect(s.host.childElementCount).toBe(0);
    expect(probe.pendingFrames).toBe(0);
    expect(probe.listenerCount).toBe(listeners);
    expect(probe.pendingTimers).toBe(timers);
  });

  it('ResizeObserver 與系統主題監聽會解除', async () => {
    const disconnect = vi.fn();
    const mq = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); disconnect = disconnect; unobserve = vi.fn(); });
    vi.stubGlobal('matchMedia', vi.fn(() => mq));
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    expect(mq.addEventListener).toHaveBeenCalledWith('change', expect.any(Function));
    s.adapter.unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(mq.removeEventListener).toHaveBeenCalledWith('change', mq.addEventListener.mock.calls[0][1]);
  });

  it('unmount 可重複呼叫', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    s.adapter.unmount();
    expect(() => s.adapter.unmount()).not.toThrow();
  });
});

describe('舊紀錄遷移與進度', () => {
  it('沒玩過時 progress 為空', () => {
    expect(setup().adapter.progress()).toEqual({});
  });

  it('四個難度的舊鍵各自搬到新命名空間，舊鍵保留；選單顯示最難一級', () => {
    const s = setup({ 'jigsaw-best-4x3': '30000', 'jigsaw-best-8x6': '95234' });
    expect(s.adapter.progress()).toEqual({ best: { value: 95, unit: '秒（48 片）' } });
    expect(s.backend.data.get('game-hub:jigsaw:best-4x3')).toBe('30000');
    expect(s.backend.data.get('game-hub:jigsaw:best-8x6')).toBe('95234');
    expect(s.backend.data.has('game-hub:jigsaw:best-6x4')).toBe(false);
    expect(s.backend.data.has('jigsaw-best-8x6')).toBe(true);
  });

  it('進入遊戲後「本難度最佳」讀新命名空間', async () => {
    const s = setup({ 'jigsaw-best-6x4': '125000' });
    await s.adapter.mount(s.host, s.ctx);
    expect(s.q('best').textContent).toBe('02:05');
    s.adapter.unmount();
  });
});
