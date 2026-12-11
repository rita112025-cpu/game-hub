import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRegistry, type GameEntry } from '../../src/app/registry';
import { createShell, MOUNT_ERROR_TEXT, type Shell, type ShellElements } from '../../src/app/shell';
import type { GameAdapter, GameContext } from '../../src/app/types';
import { createAudioEngine } from '../../src/common/audio';
import { createGameStorage, type GameStorage, type StorageBackend } from '../../src/common/storage';
import { createPlaceholderAdapter } from '../../src/games/placeholder/adapter';
import { fakeFactory, type FakeAudioContext } from '../support/fake-audio';
import { installResidueProbe, type ResidueProbe } from '../support/residue';

const PLACEHOLDER: readonly GameEntry[] = [{ id: 'placeholder', create: createPlaceholderAdapter }];

function memory(): StorageBackend {
  const map = new Map<string, string>();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

function setupDom(): ShellElements {
  document.body.innerHTML = `
    <section id="menu"><ul id="game-list"></ul></section>
    <section id="game-view" hidden>
      <button id="back-to-menu" type="button"></button>
      <h2 id="game-title"></h2>
      <div id="game-host"></div>
    </section>`;
  const get = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
  return {
    menu: get('menu'),
    list: get('game-list'),
    gameView: get('game-view'),
    gameTitle: get('game-title'),
    gameHost: get('game-host'),
    backButton: get<HTMLButtonElement>('back-to-menu'),
  };
}

function navigate(hash: string): void {
  history.replaceState(null, '', hash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/** 讓 mount 的 promise 與 then 都跑完。 */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

interface Harness {
  shell: Shell;
  elements: ShellElements;
  contexts: FakeAudioContext[];
  storageFor: (id: string) => GameStorage;
}

function startShell(entries: readonly GameEntry[]): Harness {
  const elements = setupDom();
  const { factory, contexts } = fakeFactory();
  const storages = new Map<string, GameStorage>();
  const storageFor = (id: string): GameStorage => {
    let s = storages.get(id);
    if (!s) {
      s = createGameStorage(id, memory());
      storages.set(id, s);
    }
    return s;
  };
  const shell = createShell({
    win: window,
    elements,
    registry: createRegistry(entries, storageFor),
    audio: createAudioEngine(factory as () => AudioContext),
    storageFor,
  });
  shell.start();
  return { shell, elements, contexts: contexts as unknown as FakeAudioContext[], storageFor };
}

type Log = string[];

function spyAdapter(id: string, log: Log, accent = '#123456'): GameAdapter {
  return {
    id,
    title: id,
    accent,
    async mount(host: HTMLElement) {
      log.push(`mount:${id}`);
      const el = document.createElement('p');
      el.textContent = id;
      host.append(el);
    },
    unmount() {
      log.push(`unmount:${id}`);
    },
    progress: () => ({}),
  };
}

let probe: ResidueProbe;
let harness: Harness | null = null;
let reported: unknown[];

beforeEach(() => {
  probe = installResidueProbe();
  reported = [];
  (window as { reportError?: (e: unknown) => void }).reportError = (e) => reported.push(e);
  history.replaceState(null, '', '#/');
});

afterEach(() => {
  harness?.shell.stop();
  harness = null;
  probe.restore();
  delete (window as { reportError?: unknown }).reportError;
  document.body.innerHTML = '';
});

describe('示範遊戲 mount → unmount 殘留為零', () => {
  it('DOM、RAF、鍵盤、計時器、音訊、主題四項以上全部歸零', async () => {
    harness = startShell(PLACEHOLDER);
    const { elements, contexts } = harness;
    await settle();
    const baselineListeners = probe.listenerCount;
    const baselineTimers = probe.pendingTimers;

    navigate('#/game/placeholder');
    await settle();
    probe.flushFrame(0);
    probe.flushFrame(16);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true }));

    // 遊戲進行中：資源確實有在用（否則下面的歸零檢查沒有意義）
    expect(elements.gameHost.querySelector('[data-testid="placeholder-game"]')).not.toBeNull();
    expect(elements.gameView.style.getPropertyValue('--accent')).toBe('#7cc8ff');
    expect(probe.pendingFrames).toBe(1);
    expect(probe.listenerCount).toBeGreaterThan(baselineListeners);
    expect(probe.pendingTimers).toBe(baselineTimers + 1);
    expect(probe.liveOscillators(contexts)).toBe(1);

    navigate('#/');
    await settle();

    expect(elements.gameHost.childElementCount).toBe(0);
    expect(probe.pendingFrames).toBe(0);
    expect(probe.listenerCount).toBe(baselineListeners);
    expect(probe.pendingTimers).toBe(baselineTimers);
    expect(probe.liveOscillators(contexts)).toBe(0);
    expect(contexts[0].state).toBe('suspended');
    expect(elements.gameView.style.getPropertyValue('--accent')).toBe('');
    expect(elements.menu.hidden).toBe(false);
    expect(elements.gameView.hidden).toBe(true);
  });

  it('離開後鍵盤不再影響遊戲，選單顯示新的最佳紀錄', async () => {
    harness = startShell(PLACEHOLDER);
    navigate('#/game/placeholder');
    await settle();
    const space = (): boolean =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true }));
    space();
    space();
    navigate('#/');
    await settle();
    space();
    expect(harness.storageFor('placeholder').getItem('best')).toBe('2');
    expect(harness.elements.list.querySelector('.game-card-meta')?.textContent).toBe('最佳 2 分');
  });

  it('Esc 觸發 onExit：從選單進來時退回上一頁', async () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    harness = startShell(PLACEHOLDER);
    navigate('#/game/placeholder');
    await settle();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(back).toHaveBeenCalledTimes(1);
    back.mockRestore();
  });
});

describe('切換與競態', () => {
  it('遊戲 A 直接切到 B：先 unmount A 再 mount B，主題換成 B', async () => {
    const log: Log = [];
    harness = startShell([
      { id: 'a', create: () => spyAdapter('a', log, '#aaaaaa') },
      { id: 'b', create: () => spyAdapter('b', log, '#bbbbbb') },
    ]);
    navigate('#/game/a');
    await settle();
    navigate('#/game/b');
    await settle();
    expect(log).toEqual(['mount:a', 'unmount:a', 'mount:b']);
    expect(harness.elements.gameHost.textContent).toBe('b');
    expect(harness.elements.gameView.style.getPropertyValue('--accent')).toBe('#bbbbbb');
  });

  it('mount 還沒完成就離開：完成後再 unmount 一次，晚到的 DOM 不出現在畫面', async () => {
    const log: Log = [];
    let finish: () => void = () => undefined;
    const slow: GameAdapter = {
      id: 'slow',
      title: 'slow',
      accent: '#000000',
      mount(host) {
        log.push('mount');
        return new Promise<void>((resolve) => {
          finish = () => {
            host.append(document.createElement('canvas'));
            resolve();
          };
        });
      },
      unmount: () => log.push('unmount'),
      progress: () => ({}),
    };
    harness = startShell([
      { id: 'slow', create: () => slow },
      { id: 'b', create: () => spyAdapter('b', log) },
    ]);
    navigate('#/game/slow');
    await settle();
    navigate('#/game/b');
    await settle();
    finish();
    await settle();
    expect(log).toEqual(['mount', 'unmount', 'mount:b', 'unmount']);
    expect(harness.elements.gameHost.querySelector('canvas')).toBeNull();
    expect(harness.elements.gameHost.textContent).toBe('b');
  });

  it('mount 失敗：顯示錯誤訊息、呼叫 unmount 清理、回報錯誤', async () => {
    const log: Log = [];
    const broken: GameAdapter = {
      ...spyAdapter('broken', log),
      mount: async () => {
        throw new Error('load failed');
      },
    };
    harness = startShell([{ id: 'broken', create: () => broken }]);
    navigate('#/game/broken');
    await settle();
    expect(harness.elements.gameHost.querySelector('[role="alert"]')?.textContent).toBe(MOUNT_ERROR_TEXT);
    expect(log).toEqual(['unmount:broken']);
    expect(reported).toHaveLength(1);
    navigate('#/');
    await settle();
    expect(harness.elements.gameHost.childElementCount).toBe(0);
  });

  it('unmount 丟錯時其餘清理照做，錯誤被回報', async () => {
    const log: Log = [];
    const faulty: GameAdapter = {
      ...spyAdapter('faulty', log, '#abcdef'),
      unmount: () => {
        throw new Error('unmount failed');
      },
    };
    harness = startShell([{ id: 'faulty', create: () => faulty }]);
    navigate('#/game/faulty');
    await settle();
    navigate('#/');
    await settle();
    expect(harness.elements.gameHost.childElementCount).toBe(0);
    expect(harness.elements.gameView.style.getPropertyValue('--accent')).toBe('');
    expect(reported).toHaveLength(1);
  });
});

describe('殼層停止', () => {
  it('stop 後移除自己的監聽並卸載目前遊戲', async () => {
    const before = probe.listenerCount;
    const log: Log = [];
    harness = startShell([{ id: 'a', create: () => spyAdapter('a', log) }]);
    navigate('#/game/a');
    await settle();
    harness.shell.stop();
    harness = null;
    expect(log).toEqual(['mount:a', 'unmount:a']);
    expect(probe.listenerCount).toBe(before);
  });
});

describe('GameContext', () => {
  it('ctx 帶入同一個 storage、該遊戲的 audio channel 與主題 token', async () => {
    let received: GameContext | null = null;
    const adapter: GameAdapter = {
      id: 'ctx',
      title: 'ctx',
      accent: '#0f0f0f',
      mount: async (_host, ctx) => {
        received = ctx;
      },
      unmount: () => undefined,
      progress: () => ({}),
    };
    harness = startShell([{ id: 'ctx', create: () => adapter }]);
    navigate('#/game/ctx');
    await settle();
    const ctx = received as GameContext | null;
    expect(ctx?.storage).toBe(harness.storageFor('ctx'));
    expect(ctx?.theme).toEqual({ accent: '#0f0f0f' });
    expect(ctx?.audio.enabled).toBe(true);
    expect(typeof ctx?.onExit).toBe('function');
  });
});
