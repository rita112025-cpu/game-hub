import { describe, expect, it } from 'vitest';
import { canMove, DIRS, genMaze, mulberry32, shortestPath, type Dir, type Maze } from '../../../src/games/echo/engine/maze';
import { levelSeed } from '../../../src/games/echo/engine/rules';

// 以下快照值由原 repo（faf7a7e）index.html 的 <CORE> 區段直接執行取得。
const LEVEL1_CELLS = [13, 3, 9, 5, 5, 3, 11, 12, 6, 9, 7, 10, 10, 9, 5, 4, 3, 10, 10, 10, 9, 3, 10, 10, 10, 12, 6, 10, 12, 6, 12, 5, 5, 4, 5, 7];
const SEED_12345_N8 = [
  11, 13, 5, 1, 7, 9, 1, 3, 12, 5, 3, 12, 3, 10, 10, 14, 9, 3, 10, 9, 6, 10, 12, 3, 10, 10, 10, 12, 1, 6, 11, 10,
  10, 14, 12, 3, 12, 5, 2, 10, 10, 9, 5, 6, 13, 1, 6, 10, 8, 6, 9, 5, 3, 12, 7, 10, 12, 5, 6, 13, 4, 5, 5, 6,
];

/** 走訪可達格數。 */
function reachable(m: Maze): number {
  const seen = new Set([0]);
  const q = [0];
  for (let h = 0; h < q.length; h++) {
    const c = q[h], x = c % m.n, y = (c / m.n) | 0;
    for (let i = 0; i < 4; i++) {
      if (!canMove(m, x, y, i as Dir)) continue;
      const nc = (y + DIRS[i].dy) * m.n + x + DIRS[i].dx;
      if (!seen.has(nc)) { seen.add(nc); q.push(nc); }
    }
  }
  return seen.size;
}

describe('genMaze 與原版一致', () => {
  it('第 1 關（6×6、種子 7936）逐格相同', () => {
    expect(Array.from(genMaze(6, levelSeed(1)).cells)).toEqual(LEVEL1_CELLS);
  });

  it('8×8、種子 12345 逐格相同', () => {
    expect(Array.from(genMaze(8, 12345).cells)).toEqual(SEED_12345_N8);
  });

  it('同種子同迷宮、不同種子不同迷宮', () => {
    expect(genMaze(10, 42).cells).toEqual(genMaze(10, 42).cells);
    expect(genMaze(10, 42).cells).not.toEqual(genMaze(10, 43).cells);
  });

  it.each([6, 9, 14])('%i×%i：每格都走得到（完美迷宮），牆兩側一致', (n) => {
    const m = genMaze(n, 999);
    expect(reachable(m)).toBe(n * n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n - 1; x++) {
        expect(Boolean(m.cells[y * n + x] & 2)).toBe(Boolean(m.cells[y * n + x + 1] & 8));
      }
  });
});

describe('移動判定', () => {
  it('邊界外不能走', () => {
    const m = genMaze(6, 1);
    expect(canMove(m, 0, 0, 0)).toBe(false);
    expect(canMove(m, 0, 0, 3)).toBe(false);
    expect(canMove(m, 5, 5, 1)).toBe(false);
    expect(canMove(m, 5, 5, 2)).toBe(false);
  });

  it('第 1 關起點只有往右是通的', () => {
    const m = genMaze(6, levelSeed(1));
    expect(([0, 1, 2, 3] as Dir[]).filter((d) => canMove(m, 0, 0, d))).toEqual([1]);
  });

  it('全封閉迷宮走不到出口回傳 -1', () => {
    expect(shortestPath({ n: 3, seed: 0, cells: new Uint8Array(9).fill(15) })).toBe(-1);
  });
});

describe('mulberry32', () => {
  it('同種子同序列，值在 [0,1)', () => {
    const a = mulberry32(5), b = mulberry32(5);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v >= 0 && v < 1).toBe(true);
    }
  });
});
