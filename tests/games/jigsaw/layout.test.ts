import { describe, expect, it } from 'vitest';
import {
  arrange, arrangeOrder, arrangeSlots, clampAll, computeLayout, dragTo, scatter,
} from '../../../src/games/jigsaw/engine/layout';
import { createPieces } from '../../../src/games/jigsaw/engine/pieces';
import { seededRandom } from '../../../src/games/jigsaw/engine/rules';

const round = (v: number): number => +v.toFixed(4);

describe('排版與原版相同（由原碼算出）', () => {
  it.each([
    [1000, 600, 4, 3, 126, 61.8, 111, 504, 378, true, [628.8, 24, 347.2, 552]],
    [1000, 600, 12, 8, 46, 37.8, 116, 552, 368, true, [612.8, 24, 363.2, 552]],
    [390, 600, 6, 4, 54, 33, 31.8, 324, 216, false, [15.6, 274.8, 358.8, 309.6]],
    [360, 520, 8, 6, 38, 28, 25.8, 304, 228, false, [14.4, 272.8, 331.2, 232.8]],
    [800, 780, 6, 4, 84, 148, 56.4, 504, 336, false, [31.2, 434.4, 737.6, 314.4]],
    [200, 150, 12, 8, 12, 17.6, 27, 144, 96, true, [167.6, 14, 18.4, 122]],
  ] as const)('%i×%i 桌面、%i×%i 片', (W, H, c, r, s, bx, by, bw, bh, land, tray) => {
    const L = computeLayout(W, H, c, r);
    expect([L.s, round(L.bx), round(L.by), L.bw, L.bh, L.land]).toEqual([s, bx, by, bw, bh, land]);
    expect([L.tray.x, L.tray.y, L.tray.w, L.tray.h].map(round)).toEqual(tray);
  });

  it('散放位置（1000×600、4×3、種子 9 的前 3 片）', () => {
    const random = seededRandom(9);
    const pieces = createPieces(4, 3, random);
    scatter(pieces, computeLayout(1000, 600, 4, 3), random);
    expect(pieces.slice(0, 3).map((p) => [round(p.ux), round(p.uy)])).toEqual([
      [5.0364, 1.0733], [5.3709, -0.1826], [5.764, 1.5665],
    ]);
  });

  it('整理碎片：位置與堆疊順序（1000×600、4×3、種子 5，第一片已歸位）', () => {
    const random = seededRandom(5);
    const pieces = createPieces(4, 3, random);
    const L = computeLayout(1000, 600, 4, 3);
    scatter(pieces, L, random);
    pieces[0].placed = true;
    const order = arrange(pieces, L);
    expect(order?.map((p) => [p.c, p.r, p.placed, round(p.ux), round(p.uy)])).toEqual([
      [3, 2, true, 5.0837, -0.1654], [2, 1, false, 5.3778, 2.3778], [1, 1, false, 4.4593, 2.3778],
      [2, 2, false, 6.2963, 1.4593], [1, 2, false, 5.3778, 1.4593], [0, 2, false, 4.4593, 1.4593],
      [3, 1, false, 6.2963, 0.5407], [0, 1, false, 5.3778, 0.5407], [3, 0, false, 4.4593, 0.5407],
      [2, 0, false, 6.2963, -0.3778], [1, 0, false, 5.3778, -0.3778], [0, 0, false, 4.4593, -0.3778],
    ]);
  });
});

describe('散放與整理', () => {
  it.each([[1000, 600], [390, 600], [360, 740]])('%i×%i：散放後每片都在托盤內', (W, H) => {
    const random = seededRandom(W + H);
    const pieces = createPieces(8, 6, random);
    const L = computeLayout(W, H, 8, 6);
    scatter(pieces, L, random);
    for (const p of pieces) {
      const x = L.bx + p.ux * L.s, y = L.by + p.uy * L.s;
      expect(x).toBeGreaterThanOrEqual(L.tray.x);
      expect(y).toBeGreaterThanOrEqual(L.tray.y);
      expect(x + L.s).toBeLessThanOrEqual(L.tray.x + L.tray.w + 1e-9);
      expect(y + L.s).toBeLessThanOrEqual(L.tray.y + L.tray.h + 1e-9);
    }
  });

  it('整理順序：邊框片優先，再依列、欄；與亂數無關', () => {
    const order = arrangeOrder(createPieces(4, 3, seededRandom(77))).map((p) => [p.c, p.r]);
    expect(order).toEqual([
      [0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [1, 1], [2, 1],
    ]);
  });

  it('整理後排在最前面的在最上層（堆疊最後）', () => {
    const pieces = createPieces(4, 3, seededRandom(4));
    const order = arrange(pieces, computeLayout(1000, 600, 4, 3));
    expect(order?.[order.length - 1]).toMatchObject({ c: 0, r: 0 });
  });

  it('整理位置一列一列排、不超出托盤', () => {
    const L = computeLayout(1000, 600, 6, 4);
    const slots = arrangeSlots(24, L);
    expect(slots).toHaveLength(24);
    for (const p of slots) {
      expect(p.x).toBeGreaterThanOrEqual(L.tray.x - 1e-9);
      expect(p.y).toBeGreaterThanOrEqual(L.tray.y - 1e-9);
      expect(p.x + L.s).toBeLessThanOrEqual(L.tray.x + L.tray.w + 1e-9);
    }
  });

  it('全部歸位時不整理（回傳 null）', () => {
    const pieces = createPieces(4, 3, seededRandom(1));
    pieces.forEach((p) => (p.placed = true));
    expect(arrange(pieces, computeLayout(1000, 600, 4, 3))).toBeNull();
  });
});

describe('邊界限制', () => {
  const L = computeLayout(1000, 600, 4, 3);

  it('clampAll 把桌面外的未歸位片拉回，已歸位片不動', () => {
    const pieces = createPieces(4, 3, seededRandom(1));
    pieces[0].ux = -50;
    pieces[0].uy = 50;
    pieces[1].placed = true;
    pieces[1].ux = -50;
    clampAll(pieces, L);
    expect(L.bx + pieces[0].ux * L.s).toBeCloseTo(L.s * 0.2);
    expect(L.by + pieces[0].uy * L.s).toBeCloseTo(L.H - L.s - L.s * 0.2);
    expect(pieces[1].ux).toBe(-50);
  });

  it('拖曳最多露出半格在桌面外', () => {
    const p = createPieces(4, 3, seededRandom(1))[0];
    dragTo(p, -1000, 5000, L);
    expect(L.bx + p.ux * L.s).toBeCloseTo(-L.s * 0.5);
    expect(L.by + p.uy * L.s).toBeCloseTo(L.H - L.s * 0.5);
    dragTo(p, 300, 200, L);
    expect([L.bx + p.ux * L.s, L.by + p.uy * L.s].map((v) => +v.toFixed(6))).toEqual([300, 200]);
  });
});
