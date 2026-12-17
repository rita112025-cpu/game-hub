import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameAdapter, GameContext } from '../../../src/app/types';
import { createAudioEngine } from '../../../src/common/audio';
import { createGameStorage, type StorageBackend } from '../../../src/common/storage';
import { createWamAdapter } from '../../../src/games/whack-a-mole/adapter';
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
  /** 下一批亂數；用完後一律 0.99（最後一個空洞、普通地鼠）。 */
  queue: number[];
  q(ref: string): HTMLElement;
  hole(i: number): HTMLButtonElement;
  /** 同時推進注入的時鐘與假計時器。 */
  advance(ms: number): void;
}

function setup(initial: Record<string, string> = {}): Setup {
  const backend = memory(initial);
  const storage = createGameStorage('whack-a-mole', backend);
  const { factory, contexts } = fakeFactory();
  const audio = createAudioEngine(factory).channel('whack-a-mole');
  const queue: number[] = [];
  let clock = 0;
  const adapter = createWamAdapter({ storage }, { random: () => queue.shift() ?? 0.99, now: () => clock });
  const host = document.createElement('div');
  document.body.append(host);
  const ctx: GameContext = { storage, audio, theme: { accent: adapter.accent }, onExit: () => undefined };
  return {
    adapter,
    host,
    ctx,
    backend,
    contexts,
    queue,
    q: (ref) => host.querySelector(`[data-ref="${ref}"]`) as HTMLElement,
    hole: (i) => host.querySelectorAll<HTMLButtonElement>('.hole')[i],
    advance(ms) {
      for (let left = ms; left > 0; left -= 10) {
        const step = Math.min(10, left);
        clock += step;
        vi.advanceTimersByTime(step);
      }
    },
  };
}

const press = (key: string): boolean => window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
const tap = (el: HTMLElement): boolean => el.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));

async function started(initial: Record<string, string> = {}): Promise<Setup> {
  const s = setup(initial);
  await s.adapter.mount(s.host, s.ctx);
  (s.q('startBtn') as HTMLButtonElement).click();
  return s;
}

let probe: ResidueProbe;

beforeEach(() => {
  probe = installResidueProbe();
});

afterEach(() => {
  probe.restore();
  document.body.innerHTML = '';
  Reflect.deleteProperty(document, 'hidden');
});

describe('掛載', () => {
  it('畫面文字照原版，9 個洞，開局前有探頭畫面', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    expect(s.host.querySelector('h1')?.textContent).toBe('菜園打地鼠');
    expect(s.q('ovTitle').textContent).toBe('準備好了嗎？');
    expect(s.q('overlay').hidden).toBe(false);
    expect(s.q('best').textContent).toBe('0');
    expect(s.q('muteBtn').textContent).toBe('音效：開');
    const holes = s.host.querySelectorAll('.hole');
    expect(holes).toHaveLength(9);
    expect(holes[4].getAttribute('aria-label')).toBe('洞 5');
    const up = [...holes].map((h, i) => (h.classList.contains('up') ? i : -1)).filter((i) => i >= 0);
    expect(up).toEqual([1, 2, 3, 5, 6, 8]);
    expect(holes[3].classList.contains('gold')).toBe(true);
    expect(holes[1].classList.length).toBe(2);
    s.adapter.unmount();
  });
});

describe('一局', () => {
  it('開始：收起探頭、30 秒、400 ms 後冒出第一隻', async () => {
    const s = await started();
    expect(s.q('overlay').hidden).toBe(true);
    expect(s.q('time').textContent).toBe('30');
    expect(s.host.querySelectorAll('.hole.up')).toHaveLength(0);
    s.advance(399);
    expect(s.host.querySelectorAll('.hole.up')).toHaveLength(0);
    s.advance(1);
    expect(s.hole(8).className).toBe('hole up');
    s.adapter.unmount();
  });

  it('點擊打中：+10、彈字，180 ms 後洞空出來，650 ms 後彈字消失', async () => {
    const s = await started();
    s.advance(400);
    expect(tap(s.hole(8))).toBe(false);
    expect(s.q('score').textContent).toBe('10');
    expect(s.hole(8).querySelector('.pop')?.textContent).toBe('+10');
    expect(s.hole(8).classList.contains('hit')).toBe(true);
    s.advance(180);
    expect(s.hole(8).className).toBe('hole');
    s.advance(470);
    expect(s.hole(8).querySelector('.pop')).toBeNull();
    s.adapter.unmount();
  });

  it('數字鍵 1–9 照手機鍵盤對應洞，洞上的 Enter／空白鍵也能打', async () => {
    const s = await started();
    s.queue.push(0, 0.99, 0.99);
    s.advance(400);
    expect(s.hole(0).classList.contains('up')).toBe(true);
    press('1');
    expect(s.q('score').textContent).toBe('10');
    s.advance(1018);
    expect(s.hole(8).classList.contains('up')).toBe(true);
    s.hole(8).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(s.q('score').textContent).toBe('20');
    s.adapter.unmount();
  });

  it('沒打到的地鼠縮回去：連擊歸零', async () => {
    const s = await started();
    s.advance(400);
    tap(s.hole(8));
    s.advance(1018);
    tap(s.hole(8));
    s.advance(1018);
    expect(s.hole(8).classList.contains('up')).toBe(true);
    s.advance(1100);
    expect(s.hole(8).classList.contains('up')).toBe(false);
    s.advance(1018 - 1100 + 1018);
    tap(s.hole(8));
    expect(s.hole(8).querySelector('.pop:last-child')?.textContent).toBe('+10');
    s.adapter.unmount();
  });

  it('連擊 3 起加倍並顯示 ×連擊數', async () => {
    const s = await started();
    s.advance(400);
    const pops: string[] = [];
    for (let n = 0; n < 3; n++) {
      tap(s.hole(8));
      pops.push(s.hole(8).querySelector('.pop:last-child')?.textContent ?? '');
      s.advance(1018);
    }
    expect(pops).toEqual(['+10', '+10', '+20 ×3']);
    expect(s.q('score').textContent).toBe('40');
    s.adapter.unmount();
  });

  it('炸彈 −20（最低 0）並震動', async () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    const s = await started();
    s.queue.push(0.99, 0.3);
    s.advance(400);
    expect(s.hole(8).classList.contains('bomb')).toBe(true);
    tap(s.hole(8));
    expect(s.q('score').textContent).toBe('0');
    expect(s.hole(8).querySelector('.pop')?.className).toBe('pop neg');
    expect(s.hole(8).querySelector('.pop')?.textContent).toBe('−20');
    expect(vibrate).toHaveBeenCalledWith(80);
    s.adapter.unmount();
    Reflect.deleteProperty(navigator, 'vibrate');
  });

  it('頭盔第一下叮一聲並出現裂痕，第二下才計分', async () => {
    const s = await started();
    s.queue.push(0.99, 0.15);
    s.advance(400);
    tap(s.hole(8));
    expect(s.hole(8).classList.contains('cracked')).toBe(true);
    expect(s.hole(8).querySelector('.pop')?.textContent).toBe('叮！');
    expect(s.q('score').textContent).toBe('0');
    tap(s.hole(8));
    expect(s.q('score').textContent).toBe('25');
    s.adapter.unmount();
  });

  it('鬧鐘 +3 秒，剩 ≤5 秒變紅、加回超過 5 秒恢復', async () => {
    const s = await started();
    s.advance(25000);
    expect(s.q('time').textContent).toBe('5');
    expect(s.q('time').classList.contains('low')).toBe(true);
    // 進度已過 0.2：亂數 0.3 落在鬧鐘區間 [0.28, 0.33)
    for (let n = 0; n < 5; n++) s.queue.push(0.99, 0.3, 0.99);
    s.advance(1000);
    const clock = s.host.querySelector<HTMLElement>('.hole.clock.up');
    if (!clock) throw new Error('沒有冒出鬧鐘');
    tap(clock);
    expect(Number(s.q('time').textContent)).toBeGreaterThan(5);
    expect(s.q('time').classList.contains('low')).toBe(false);
    s.adapter.unmount();
  });

  it('30 秒到：新紀錄畫面並寫入新命名空間', async () => {
    const s = await started();
    s.advance(400);
    tap(s.hole(8));
    s.queue.push(...Array<number>(200).fill(0.4));
    s.advance(29600);
    expect(s.q('overlay').hidden).toBe(false);
    expect(s.q('ovTitle').textContent).toBe('新紀錄！');
    expect(s.q('ovScore').textContent).toBe('10');
    expect(s.q('ovText').textContent).toBe('這是你目前的最高分。');
    expect(s.q('startBtn').textContent).toBe('再玩一次');
    expect(s.q('best').textContent).toBe('10');
    expect(s.backend.data.get('game-hub:whack-a-mole:best')).toBe('10');
    expect(s.host.querySelectorAll('.hole.up')).toHaveLength(0);
    s.adapter.unmount();
  });

  it('沒破紀錄：時間到並顯示最高分', async () => {
    const s = await started({ 'game-hub:whack-a-mole:best': '80' });
    s.queue.push(...Array<number>(200).fill(0.4));
    s.advance(30000);
    expect(s.q('ovTitle').textContent).toBe('時間到');
    expect(s.q('ovText').textContent).toBe('最高分：80');
    s.adapter.unmount();
  });

  it('切到背景分頁：照原版直接結束這一局', async () => {
    const s = await started();
    s.advance(400);
    tap(s.hole(8));
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(s.q('ovTitle').textContent).toBe('新紀錄！');
    expect(s.backend.data.get('game-hub:whack-a-mole:best')).toBe('10');
    s.adapter.unmount();
  });
});

describe('音效', () => {
  it('打中地鼠的音色照原版（方波、滑音 −200）', async () => {
    const s = await started();
    s.advance(400);
    tap(s.hole(8));
    const osc = s.contexts[0].oscillators.at(-1);
    expect(osc?.type).toBe('square');
    expect(osc?.frequency.setValueAtTime.mock.calls[0][0]).toBe(560);
    expect(osc?.frequency.exponentialRampToValueAtTime.mock.calls[0][0]).toBe(360);
    s.adapter.unmount();
  });

  it('靜音按鈕：存檔並關掉這個遊戲的 channel；重新掛載沿用', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    s.q('muteBtn').click();
    expect(s.q('muteBtn').textContent).toBe('音效：關');
    expect(s.backend.data.get('game-hub:whack-a-mole:muted')).toBe('1');
    expect(s.ctx.audio.enabled).toBe(false);
    s.adapter.unmount();
    await s.adapter.mount(s.host, s.ctx);
    expect(s.q('muteBtn').textContent).toBe('音效：關');
    (s.q('startBtn') as HTMLButtonElement).click();
    expect(s.contexts).toHaveLength(0);
    s.adapter.unmount();
  });
});

describe('卸載', () => {
  it('玩到一半離開：安靜結束、存最高分、不出結算畫面', async () => {
    const s = await started();
    s.advance(400);
    tap(s.hole(8));
    const before = s.contexts[0].oscillators.length;
    s.adapter.unmount();
    expect(s.backend.data.get('game-hub:whack-a-mole:best')).toBe('10');
    expect(s.contexts[0].oscillators.length).toBe(before);
    expect(s.host.children).toHaveLength(0);
  });

  it('殘留歸零：計時器、鍵盤、visibilitychange 監聽', async () => {
    const listeners = probe.listenerCount;
    const timers = probe.pendingTimers;
    const s = await started();
    s.advance(400);
    tap(s.hole(8));
    expect(probe.listenerCount).toBeGreaterThan(listeners);
    expect(probe.pendingTimers).toBeGreaterThan(timers);
    s.adapter.unmount();
    expect(probe.listenerCount).toBe(listeners);
    expect(probe.pendingTimers).toBe(timers);
    expect(probe.pendingFrames).toBe(0);
    expect(press('5')).toBe(true);
  });

  it('unmount 可重複呼叫', async () => {
    const s = await started();
    s.adapter.unmount();
    expect(() => s.adapter.unmount()).not.toThrow();
  });
});

describe('存檔與選單進度', () => {
  it('沒有紀錄：選單顯示尚未遊玩', () => {
    expect(setup().adapter.progress()).toEqual({});
  });

  it('舊鍵 wam-best、wam-muted 遷移到新命名空間，舊鍵保留', async () => {
    const s = setup({ 'wam-best': '120', 'wam-muted': '1' });
    expect(s.adapter.progress()).toEqual({ best: { value: 120, unit: '分' } });
    expect(s.backend.data.get('game-hub:whack-a-mole:best')).toBe('120');
    expect(s.backend.data.get('game-hub:whack-a-mole:muted')).toBe('1');
    expect(s.backend.data.get('wam-best')).toBe('120');
    await s.adapter.mount(s.host, s.ctx);
    expect(s.q('best').textContent).toBe('120');
    expect(s.q('muteBtn').textContent).toBe('音效：關');
    s.adapter.unmount();
  });

  it('遷移只做一次：之後舊鍵變動不再覆蓋', () => {
    const s = setup({ 'wam-best': '120' });
    s.adapter.progress();
    s.backend.data.set('wam-best', '999');
    expect(s.adapter.progress()).toEqual({ best: { value: 120, unit: '分' } });
  });
});
