import { beforeEach, describe, expect, it } from 'vitest';
import { createGameStorage, namespacedKey, type StorageBackend } from '../../src/common/storage';

function mapBackend(initial: Record<string, string> = {}): StorageBackend & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const throwingBackend: StorageBackend = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};

describe('命名空間', () => {
  it('鍵名格式為 game-hub:<game>:<key>', () => {
    expect(namespacedKey('bingo', 'progress')).toBe('game-hub:bingo:progress');
  });

  it('兩個遊戲同名鍵互不干擾', () => {
    const backend = mapBackend();
    const bingo = createGameStorage('bingo', backend);
    const echo = createGameStorage('echo', backend);
    bingo.setItem('best', '3');
    echo.setItem('best', '9');
    expect(bingo.getItem('best')).toBe('3');
    expect(echo.getItem('best')).toBe('9');
    expect([...backend.data.keys()].sort()).toEqual(['game-hub:bingo:best', 'game-hub:echo:best']);
  });

  it('拒絕不合法的遊戲 id', () => {
    expect(() => createGameStorage('Bad:Id', mapBackend())).toThrow();
  });

  it('removeItem 只移除自己的鍵', () => {
    const backend = mapBackend({ 'game-hub:echo:best': '1' });
    const bingo = createGameStorage('bingo', backend);
    bingo.setItem('best', '2');
    bingo.removeItem('best');
    expect(bingo.getItem('best')).toBeNull();
    expect(backend.data.get('game-hub:echo:best')).toBe('1');
  });
});

describe('JSON 讀寫', () => {
  it('來回一致', () => {
    const s = createGameStorage('bingo', mapBackend());
    s.setJSON('progress', { unlocked: 3, best: { 0: 2 } });
    expect(s.getJSON('progress', null)).toEqual({ unlocked: 3, best: { 0: 2 } });
  });

  it('壞 JSON 回傳 fallback，不丟例外', () => {
    const s = createGameStorage('bingo', mapBackend({ 'game-hub:bingo:progress': '{oops' }));
    expect(s.getJSON('progress', { unlocked: 1 })).toEqual({ unlocked: 1 });
  });

  it('不存在回傳 fallback', () => {
    expect(createGameStorage('bingo', mapBackend()).getJSON('nope', 7)).toBe(7);
  });

  it('無法序列化的值回傳 false', () => {
    const s = createGameStorage('bingo', mapBackend());
    const cyclic: { self?: unknown } = {};
    cyclic.self = cyclic;
    expect(s.setJSON('x', cyclic)).toBe(false);
  });
});

describe('storage 被封鎖時', () => {
  it('讀取回傳 null／fallback，寫入回傳 false，都不丟例外', () => {
    const s = createGameStorage('bingo', throwingBackend);
    expect(s.getItem('a')).toBeNull();
    expect(s.getJSON('a', 1)).toBe(1);
    expect(s.setItem('a', '1')).toBe(false);
    expect(() => s.removeItem('a')).not.toThrow();
    expect(s.migrate('old', 'new')).toBe(false);
  });
});

describe('migrate 一次性遷移', () => {
  let backend: ReturnType<typeof mapBackend>;
  beforeEach(() => {
    backend = mapBackend({ 'wam-best': '420' });
  });

  it('舊鍵搬到新命名空間，舊鍵保留', () => {
    const s = createGameStorage('whack-a-mole', backend);
    expect(s.migrate('wam-best', 'best')).toBe(true);
    expect(s.getItem('best')).toBe('420');
    expect(backend.data.get('wam-best')).toBe('420');
  });

  it('只發生一次：新鍵被清掉後也不會再搬回來', () => {
    const s = createGameStorage('whack-a-mole', backend);
    s.migrate('wam-best', 'best');
    s.removeItem('best');
    expect(s.migrate('wam-best', 'best')).toBe(false);
    expect(s.getItem('best')).toBeNull();
  });

  it('新鍵已有值時不覆蓋', () => {
    backend.data.set('game-hub:whack-a-mole:best', '999');
    const s = createGameStorage('whack-a-mole', backend);
    expect(s.migrate('wam-best', 'best')).toBe(false);
    expect(s.getItem('best')).toBe('999');
  });

  it('沒有舊鍵時回傳 false，之後舊鍵出現也不搬', () => {
    const s = createGameStorage('echo', backend);
    expect(s.migrate('echoMaze.v1', 'progress')).toBe(false);
    backend.data.set('echoMaze.v1', '{"unlocked":5}');
    expect(s.migrate('echoMaze.v1', 'progress')).toBe(false);
  });

  it('原樣搬移字串（非 JSON 的值也不改動）', () => {
    backend.data.set('neon-serpent-difficulty', 'hard');
    const s = createGameStorage('neon-serpent', backend);
    s.migrate('neon-serpent-difficulty', 'difficulty');
    expect(s.getItem('difficulty')).toBe('hard');
  });
});
