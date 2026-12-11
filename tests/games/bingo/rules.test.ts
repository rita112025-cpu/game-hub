import { describe, expect, it } from 'vitest';
import {
  GOLDEN_CHANCE,
  LETTER_OF,
  LINES,
  RANGES,
  range,
  shuffle,
  starsFor,
} from '../../../src/games/bingo/engine/rules';
import { seededRng } from '../../support/rng';

describe('連線判定', () => {
  it('共 12 條：5 橫、5 直、2 斜', () => {
    expect(LINES.map((l) => l.id)).toEqual(['r0', 'r1', 'r2', 'r3', 'r4', 'c0', 'c1', 'c2', 'c3', 'c4', 'd1', 'd2']);
  });

  it('每條 5 格，格位正確', () => {
    expect(LINES.every((l) => l.idx.length === 5)).toBe(true);
    expect(LINES.find((l) => l.id === 'r2')?.idx).toEqual([10, 11, 12, 13, 14]);
    expect(LINES.find((l) => l.id === 'c4')?.idx).toEqual([4, 9, 14, 19, 24]);
    expect(LINES.find((l) => l.id === 'd1')?.idx).toEqual([0, 6, 12, 18, 24]);
    expect(LINES.find((l) => l.id === 'd2')?.idx).toEqual([4, 8, 12, 16, 20]);
  });
});

describe('號碼與字母', () => {
  it('B/I/N/G/O 各 15 個號碼', () => {
    expect(RANGES).toEqual({ B: [1, 15], I: [16, 30], N: [31, 45], G: [46, 60], O: [61, 75] });
  });

  it.each([
    [1, 'B'], [15, 'B'], [16, 'I'], [30, 'I'], [31, 'N'], [45, 'N'], [46, 'G'], [60, 'G'], [61, 'O'], [75, 'O'],
  ] as const)('%i → %s', (n, letter) => {
    expect(LETTER_OF(n)).toBe(letter);
  });
});

describe('金球機率', () => {
  it('常數為 10%', () => {
    expect(GOLDEN_CHANCE).toBe(0.1);
  });
});

describe('星星門檻（剩 15 次以上 3 星、剩 7 次以上 2 星）', () => {
  it.each([
    [20, 35, 3], [21, 35, 2], [28, 35, 2], [29, 35, 1], [35, 35, 1],
    [51, 66, 3], [52, 66, 2], [59, 66, 2], [60, 66, 1],
  ] as const)('用 %i / %i 次 → %i 星', (used, limit, stars) => {
    expect(starsFor(used, limit)).toBe(stars);
  });
});

describe('工具', () => {
  it('range 含頭含尾', () => {
    expect(range(1, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('shuffle 是原陣列的排列，且就地修改', () => {
    const a = range(1, 75);
    const out = shuffle(a, seededRng(1));
    expect(out).toBe(a);
    expect([...out].sort((x, y) => x - y)).toEqual(range(1, 75));
  });

  it('shuffle 用 rng 決定結果：同種子同結果', () => {
    expect(shuffle(range(1, 20), seededRng(7))).toEqual(shuffle(range(1, 20), seededRng(7)));
  });
});
