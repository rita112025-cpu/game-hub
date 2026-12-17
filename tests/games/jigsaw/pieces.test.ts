import { describe, expect, it } from 'vitest';
import { allPlaced, createPieces, cropFor, trySnap, type Piece } from '../../../src/games/jigsaw/engine/pieces';
import { LEVELS, seededRandom } from '../../../src/games/jigsaw/engine/rules';

const at = (pieces: Piece[], c: number, r: number): Piece => {
  const p = pieces.find((x) => x.c === c && x.r === r);
  if (!p) throw new Error(`沒有 ${c},${r}`);
  return p;
};

describe('切片', () => {
  it('與原版相同：4×3、亂數種子 1 的凹凸邊與洗牌順序（由原碼算出）', () => {
    const pieces = createPieces(4, 3, seededRandom(1));
    expect(pieces.map((p) => [p.c, p.r, p.tabs])).toEqual([
      [1, 2, [-1, 1, 0, -1]], [2, 2, [1, 1, 0, -1]], [2, 1, [1, 1, -1, -1]], [3, 0, [0, 0, -1, -1]],
      [1, 1, [-1, 1, 1, -1]], [0, 2, [1, 1, 0, 0]], [3, 2, [1, 0, 0, -1]], [1, 0, [0, -1, 1, -1]],
      [2, 0, [0, 1, -1, 1]], [3, 1, [1, 0, -1, -1]], [0, 1, [1, 1, -1, 0]], [0, 0, [0, 1, -1, 0]],
    ]);
  });

  it.each(LEVELS.map(([c, r]) => [c, r]))('%i×%i：每格一片，相鄰邊一凸一凹、外框平邊', (cols, rows) => {
    const pieces = createPieces(cols, rows, seededRandom(cols * 100 + rows));
    expect(pieces).toHaveLength(cols * rows);
    expect(new Set(pieces.map((p) => `${p.c},${p.r}`)).size).toBe(cols * rows);
    for (const p of pieces) {
      const [top, right, bottom, left] = p.tabs;
      expect(top === 0).toBe(p.r === 0);
      expect(bottom === 0).toBe(p.r === rows - 1);
      expect(left === 0).toBe(p.c === 0);
      expect(right === 0).toBe(p.c === cols - 1);
      if (p.c < cols - 1) expect(at(pieces, p.c + 1, p.r).tabs[3]).toBe(-right);
      if (p.r < rows - 1) expect(at(pieces, p.c, p.r + 1).tabs[0]).toBe(-bottom);
      expect(p.edge).toBe(p.tabs.includes(0));
      expect(p).toMatchObject({ ux: 0, uy: 0, placed: false });
    }
  });

  it('邊框片數量 = 2(cols+rows)-4', () => {
    expect(createPieces(12, 8, seededRandom(3)).filter((p) => p.edge)).toHaveLength(36);
  });
});

describe('裁切', () => {
  it('寬圖：取中央、高度用滿', () => {
    const crop = cropFor(1200, 800, 4, 3);
    expect(crop.x).toBeCloseTo(66.6667, 3);
    expect(crop.w).toBeCloseTo(1066.6667, 3);
    expect([crop.y, crop.h]).toEqual([0, 800]);
  });

  it('高圖：取中央、寬度用滿', () => {
    expect(cropFor(600, 1000, 6, 4)).toEqual({ x: 0, y: 300, w: 600, h: 400 });
  });

  it('1200×800 內建圖配 12×8：剛好 3:2 全圖', () => {
    expect(cropFor(1200, 800, 12, 8)).toEqual({ x: 0, y: 0, w: 1200, h: 800 });
  });
});

// 正確格位取 (0, 0)，讓 0.3 的邊界可以精確表示（2.3 - 2 在浮點數下小於 0.3，原碼也會吸附）。
describe('歸位（容差 0.3 格，x、y 各自判定）', () => {
  const piece = (ux: number, uy: number): Piece => ({ c: 0, r: 0, tabs: [1, 1, 1, 1], ux, uy, placed: false, edge: false });

  it.each([[0.29, 0], [-0.29, 0], [0, 0.29], [0, -0.29], [0.29, -0.29]])('(%f, %f) 會吸附並對齊', (ux, uy) => {
    const p = piece(ux, uy);
    expect(trySnap(p)).toBe(true);
    expect(p).toMatchObject({ placed: true, ux: 0, uy: 0 });
  });

  it.each([[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [1, 0]])('(%f, %f) 不吸附、位置不變', (ux, uy) => {
    const p = piece(ux, uy);
    expect(trySnap(p)).toBe(false);
    expect(p).toMatchObject({ placed: false, ux, uy });
  });

  it('全部歸位才算完成', () => {
    const pieces = createPieces(4, 3, seededRandom(2));
    expect(allPlaced(pieces)).toBe(false);
    pieces.forEach((p) => (p.placed = true));
    expect(allPlaced(pieces)).toBe(true);
  });
});
