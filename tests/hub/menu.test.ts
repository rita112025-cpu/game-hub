import { describe, expect, it } from 'vitest';
import { formatProgress, NO_PROGRESS_TEXT, PROGRESS_ERROR_TEXT, renderMenu } from '../../src/app/menu';
import { createRegistry, GAME_ENTRIES, type GameEntry } from '../../src/app/registry';
import { createPlaceholderAdapter } from '../../src/games/placeholder/adapter';
import type { GameAdapter, GameProgress } from '../../src/app/types';
import { createGameStorage, type StorageBackend } from '../../src/common/storage';

function memory(): StorageBackend {
  const map = new Map<string, string>();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

function stubAdapter(id: string, progress: () => GameProgress, accent = '#ff0000'): GameAdapter {
  return { id, title: `遊戲 ${id}`, accent, mount: async () => undefined, unmount: () => undefined, progress };
}

describe('formatProgress', () => {
  it.each<[GameProgress, string]>([
    [{}, NO_PROGRESS_TEXT],
    [{ stars: { earned: 12, total: 72 } }, '★ 12 / 72'],
    [{ levels: { reached: 5, total: 24 } }, '第 5 / 24 關'],
    [{ stars: { earned: 6 }, levels: { reached: 6 } }, '★ 6 · 已到第 6 關'],
    [{ best: { value: 420, unit: '分' } }, '最佳 420 分'],
    [
      { stars: { earned: 3, total: 36 }, levels: { reached: 2, total: 12 }, best: { value: 1800, unit: '分' } },
      '★ 3 / 36 · 第 2 / 12 關 · 最佳 1800 分',
    ],
  ])('%j', (progress, text) => {
    expect(formatProgress(progress)).toBe(text);
  });
});

describe('renderMenu', () => {
  it('依註冊表產生卡片：連結、強調色、標題、進度', () => {
    const list = document.createElement('ul');
    renderMenu(list, [
      stubAdapter('bingo', () => ({ stars: { earned: 1, total: 72 } }), '#ffd76a'),
      stubAdapter('echo', () => ({})),
    ]);
    const cards = list.querySelectorAll<HTMLAnchorElement>('a.game-card');
    expect(cards).toHaveLength(2);
    expect(cards[0].getAttribute('href')).toBe('#/game/bingo');
    expect(cards[0].dataset.gameId).toBe('bingo');
    expect(cards[0].style.getPropertyValue('--card-accent')).toBe('#ffd76a');
    expect(cards[0].querySelector('.game-card-title')?.textContent).toBe('遊戲 bingo');
    expect(cards[0].querySelector('.game-card-meta')?.textContent).toBe('★ 1 / 72');
    expect(cards[1].querySelector('.game-card-meta')?.textContent).toBe(NO_PROGRESS_TEXT);
  });

  it('progress() 丟錯時該卡顯示讀取失敗，其他卡不受影響', () => {
    const list = document.createElement('ul');
    renderMenu(list, [
      stubAdapter('a', () => {
        throw new Error('broken save');
      }),
      stubAdapter('b', () => ({ best: { value: 3, unit: '分' } })),
    ]);
    const metas = [...list.querySelectorAll('.game-card-meta')].map((el) => el.textContent);
    expect(metas).toEqual([PROGRESS_ERROR_TEXT, '最佳 3 分']);
  });

  it('重新渲染會取代舊卡片，不會累加', () => {
    const list = document.createElement('ul');
    const games = [stubAdapter('a', () => ({}))];
    renderMenu(list, games);
    renderMenu(list, games);
    expect(list.children).toHaveLength(1);
  });
});

describe('createRegistry', () => {
  it('正式註冊表的遊戲 id 唯一且可建立', () => {
    const registry = createRegistry(GAME_ENTRIES, (id) => createGameStorage(id, memory()));
    expect(registry.games.map((g) => g.id)).toEqual(GAME_ENTRIES.map((e) => e.id));
  });

  it('同一個 storage 實例交給 adapter，get 依 id 取回', () => {
    const storages = new Map<string, ReturnType<typeof createGameStorage>>();
    const storageFor = (id: string) => {
      const s = createGameStorage(id, memory());
      storages.set(id, s);
      return s;
    };
    const registry = createRegistry([{ id: 'placeholder', create: createPlaceholderAdapter }], storageFor);
    expect(registry.games.map((g) => g.id)).toEqual(['placeholder']);
    expect(registry.get('placeholder')?.title).toBe('示範遊戲');
    expect(registry.get('nope')).toBeUndefined();
    storages.get('placeholder')?.setItem('best', '7');
    expect(registry.get('placeholder')?.progress()).toEqual({ best: { value: 7, unit: '分' } });
  });

  it('id 重複時丟錯', () => {
    const entry: GameEntry = { id: 'a', create: () => stubAdapter('a', () => ({})) };
    expect(() => createRegistry([entry, entry], (id) => createGameStorage(id, memory()))).toThrow(/重複/);
  });

  it('註冊 id 與 adapter id 不一致時丟錯', () => {
    const entry: GameEntry = { id: 'a', create: () => stubAdapter('b', () => ({})) };
    expect(() => createRegistry([entry], (id) => createGameStorage(id, memory()))).toThrow(/不一致/);
  });
});
