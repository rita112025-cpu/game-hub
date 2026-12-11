import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameAdapter, GameContext } from '../../../src/app/types';
import { createAudioEngine } from '../../../src/common/audio';
import { createGameStorage, type StorageBackend } from '../../../src/common/storage';
import { createBingoAdapter } from '../../../src/games/bingo/adapter';
import { fakeFactory, type FakeAudioContext } from '../../support/fake-audio';
import { installResidueProbe, type ResidueProbe } from '../../support/residue';
import { seededRng } from '../../support/rng';

/** 抽號滾動動畫總長：Σ(50 + 15i), i = 0..9 */
const ROLL_MS = 1175;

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
  q<T extends HTMLElement = HTMLElement>(ref: string): T;
}

function setup(initial: Record<string, string> = {}, seed = 1): Setup {
  const backend = memory(initial);
  const storage = createGameStorage('bingo', backend);
  const { factory, contexts } = fakeFactory();
  const audio = createAudioEngine(factory).channel('bingo');
  const adapter = createBingoAdapter({ storage }, { rng: seededRng(seed) });
  const host = document.createElement('div');
  document.body.append(host);
  const ctx: GameContext = { storage, audio, theme: { accent: adapter.accent }, onExit: () => undefined };
  return {
    adapter,
    host,
    ctx,
    backend,
    contexts,
    q: <T extends HTMLElement = HTMLElement>(ref: string) => host.querySelector(`[data-ref="${ref}"]`) as T,
  };
}

const space = (): boolean => window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true }));

let probe: ResidueProbe;

beforeEach(() => {
  probe = installResidueProbe();
});

afterEach(() => {
  probe.restore();
  document.body.innerHTML = '';
});

describe('掛載', () => {
  it('新玩家從第 1 關開始，畫面文字照原版', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    expect(s.host.querySelector('h1')?.textContent).toBe('🎉 賓果 BINGO');
    expect(s.q('lvName').textContent).toBe('第 1 關：暖身賽');
    expect(s.q('lvDesc').textContent).toBe('完成任意 1 條連線｜限 35 次抽號');
    expect(s.q('msg').textContent).toBe('🎯 準備好了嗎？金色球會送你萬用星 ⭐');
    expect(s.q('board').querySelectorAll('.cell[data-idx]')).toHaveLength(25);
    expect(s.q('levels').querySelectorAll('button:not(:disabled)')).toHaveLength(1);
    s.adapter.unmount();
  });

  it('核心動作：按空白鍵抽一號，滾動結束後已抽 1、剩 34', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    space();
    expect(s.q('msg').textContent).toBe('🎱 號碼滾動中…');
    expect(s.q<HTMLButtonElement>('drawBtn').disabled).toBe(true);
    await vi.advanceTimersByTimeAsync(ROLL_MS);
    expect(s.q('drawnCount').textContent).toBe('1');
    expect(s.q('leftCount').textContent).toBe('34');
    expect(s.q('history').children).toHaveLength(1);
    expect(s.q<HTMLButtonElement>('drawBtn').disabled).toBe(false);
    s.adapter.unmount();
  });

  it('滾動中重複按空白鍵不會多抽', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    space();
    space();
    s.q<HTMLButtonElement>('drawBtn').click();
    await vi.advanceTimersByTimeAsync(ROLL_MS * 3);
    expect(s.q('drawnCount').textContent).toBe('1');
    s.adapter.unmount();
  });

  it('音效按鈕切換本遊戲 channel', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    const btn = s.q<HTMLButtonElement>('soundBtn');
    expect(btn.textContent).toBe('🔊');
    btn.click();
    expect(s.ctx.audio.enabled).toBe(false);
    expect(btn.textContent).toBe('🔇');
    btn.click();
    expect(s.ctx.audio.enabled).toBe(true);
    s.adapter.unmount();
  });
});

describe('unmount 殘留為零', () => {
  it('抽號後離開：DOM、RAF、鍵盤、計時器、音訊全部歸零', async () => {
    const s = setup();
    const listeners = probe.listenerCount;
    const timers = probe.pendingTimers;
    await s.adapter.mount(s.host, s.ctx);
    space();
    await vi.advanceTimersByTimeAsync(ROLL_MS);
    space();
    await vi.advanceTimersByTimeAsync(200);
    expect(probe.listenerCount).toBeGreaterThan(listeners);
    expect(probe.pendingTimers).toBeGreaterThan(timers);

    s.adapter.unmount();
    s.ctx.audio.stopAll();

    expect(s.host.childElementCount).toBe(0);
    expect(probe.pendingFrames).toBe(0);
    expect(probe.listenerCount).toBe(listeners);
    expect(probe.pendingTimers).toBe(timers);
    expect(probe.liveOscillators(s.contexts)).toBe(0);
  });

  it('滾動中途離開：之後不再更新畫面、也不寫存檔', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    space();
    await vi.advanceTimersByTimeAsync(300);
    const drawn = s.q('drawnCount');
    s.adapter.unmount();
    await vi.advanceTimersByTimeAsync(ROLL_MS);
    expect(drawn.textContent).toBe('0');
    expect(s.backend.data.has('game-hub:bingo:progress')).toBe(false);
  });

  it('unmount 可重複呼叫', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    s.adapter.unmount();
    expect(() => s.adapter.unmount()).not.toThrow();
  });

  it('離開後空白鍵不再觸發抽號', async () => {
    const s = setup();
    await s.adapter.mount(s.host, s.ctx);
    const btn = s.q<HTMLButtonElement>('drawBtn');
    s.adapter.unmount();
    space();
    expect(btn.disabled).toBe(false);
  });
});

describe('舊存檔遷移與進度', () => {
  const legacy = { 'bingo-progress-v1': JSON.stringify({ v: 1, unlocked: 5, best: { 0: 3, 7: 2 } }) };

  it('沒玩過時選單顯示「尚未遊玩」（progress 為空）', () => {
    expect(setup().adapter.progress()).toEqual({});
  });

  it('舊 repo 存檔在首次讀取時搬到新命名空間，舊鍵保留', () => {
    const s = setup(legacy);
    expect(s.adapter.progress()).toEqual({ stars: { earned: 5, total: 72 }, levels: { reached: 5, total: 24 } });
    expect(s.backend.data.get('game-hub:bingo:progress')).toBe(legacy['bingo-progress-v1']);
    expect(s.backend.data.has('bingo-progress-v1')).toBe(true);
  });

  it('進入遊戲時套用 v1→v3 升級並寫回，從最新解鎖的第 5 關開始', async () => {
    const s = setup(legacy);
    await s.adapter.mount(s.host, s.ctx);
    expect(s.q('lvName').textContent).toBe('第 5 關：大十字');
    expect(JSON.parse(s.backend.data.get('game-hub:bingo:progress') ?? 'null')).toEqual({
      v: 3,
      unlocked: 5,
      best: { 0: 3, 23: 2 },
    });
    expect(s.q('levels').querySelectorAll('button:not(:disabled)')).toHaveLength(5);
    s.adapter.unmount();
  });

  it('新命名空間已有進度時不被舊存檔覆蓋', () => {
    const s = setup({ ...legacy, 'game-hub:bingo:progress': JSON.stringify({ v: 3, unlocked: 12, best: { 0: 1 } }) });
    expect(s.adapter.progress()).toEqual({ stars: { earned: 1, total: 72 }, levels: { reached: 12, total: 24 } });
  });
});

describe('打完一局', () => {
  it('抽到結算為止：結算視窗出現，過關時寫入星數並解鎖下一關', async () => {
    const s = setup({}, 11);
    await s.adapter.mount(s.host, s.ctx);
    const overlay = s.q('overlay');
    for (let i = 0; i < 40 && !overlay.classList.contains('show'); i++) {
      space();
      await vi.advanceTimersByTimeAsync(ROLL_MS);
    }
    expect(overlay.classList.contains('show')).toBe(true);
    const title = s.q('ovTitle').textContent ?? '';
    const saved = JSON.parse(s.backend.data.get('game-hub:bingo:progress') ?? 'null');
    if (title === '差一點點！😵') {
      expect(saved).toBeNull();
      expect(s.q('ovPrimary').textContent).toBe('再試一次 🔄');
    } else {
      expect(saved.unlocked).toBe(2);
      expect(saved.best[0]).toBeGreaterThanOrEqual(1);
      expect(s.q('ovPrimary').textContent).toBe('下一關 ▶');
    }
    // 結算視窗開著時空白鍵不抽號
    const drawn = s.q('drawnCount').textContent;
    space();
    await vi.advanceTimersByTimeAsync(ROLL_MS);
    expect(s.q('drawnCount').textContent).toBe(drawn);
    s.adapter.unmount();
  });
});
