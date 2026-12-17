import { describe, expect, it } from 'vitest';
import { genMaze, shortestPath } from '../../../src/games/echo/engine/maze';
import {
  FADE_MS, FAIL_DELAY_MS, levelSeed, levelSize, pulseBudget, starsFor, WAVE_MS, WAVE_R,
} from '../../../src/games/echo/engine/rules';

describe('常數', () => {
  it('脈衝與淡出時間照舊', () => {
    expect([WAVE_MS, FADE_MS, WAVE_R, FAIL_DELAY_MS]).toEqual([800, 2000, 3.5, 900]);
  });
});

describe('關卡公式', () => {
  it.each([[1, 6], [3, 6], [4, 7], [6, 7], [7, 8], [22, 13], [25, 14], [26, 14], [100, 14]])('levelSize(%i) = %i', (l, n) => {
    expect(levelSize(l)).toBe(n);
  });

  it.each([[1, 7936], [2, 15855], [40, 316777]])('levelSeed(%i) = %i', (l, s) => {
    expect(levelSeed(l)).toBe(s);
  });

  it.each([[10, 9], [11, 10], [26, 17], [0, 4], [1, 5]])('pulseBudget(%i) = %i', (L, b) => {
    expect(pulseBudget(L)).toBe(b);
  });

  // 由原版程式碼算出：[關卡, 邊長, 種子, 最短路徑, 脈衝預算]
  it.each([
    [1, 6, 7936, 26, 17], [2, 6, 15855, 12, 10], [3, 6, 23774, 10, 9], [4, 7, 31693, 16, 12],
    [6, 7, 47531, 14, 11], [7, 8, 55450, 34, 21], [10, 9, 79207, 30, 19], [13, 10, 102964, 34, 21],
    [25, 14, 197992, 68, 38], [26, 14, 205911, 82, 45], [40, 14, 316777, 46, 27],
  ])('第 %i 關：%i×%i…與原版相同', (l, n, s, L, b) => {
    expect([levelSize(l), levelSeed(l)]).toEqual([n, s]);
    const len = shortestPath(genMaze(n, s));
    expect(len).toBe(L);
    expect(pulseBudget(len)).toBe(b);
  });
});

describe('星星門檻（剩餘比例 ≥0.5 三星、≥0.25 兩星）', () => {
  it.each([[17, 17, 3], [9, 17, 3], [8, 17, 2], [5, 17, 2], [4, 17, 1], [0, 17, 1], [5, 10, 3], [3, 12, 2], [2, 10, 1]])(
    '剩 %i / %i → %i 星',
    (rem, total, stars) => {
      expect(starsFor(rem, total)).toBe(stars);
    },
  );
});
