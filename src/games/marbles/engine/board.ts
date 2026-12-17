// 釘陣。搬移自 night-market-marbles index.html L207–L227，產生順序與篩選規則逐字保留。
import { BUMPERS, LEFT, POCKETS, R_BALL, SLOT_TOP, SLOT_VALUES, SLOT_W, type Circle } from './rules';

/** 底部格子之間的隔板 x 座標（6 條）。 */
export const DIVIDERS: readonly number[] = Array.from({ length: SLOT_VALUES.length - 1 }, (_, k) => LEFT + (k + 1) * SLOT_W);

export function buildPins(): Circle[] {
  const pins: Circle[] = [];
  for (let row = 0, y = 225; y <= 508; row++, y += 22) {
    // even rows start 10px from the wall so no free channel runs down either side
    for (let x = 22 + (row % 2) * 15; x <= 306; x += 30) {
      if (POCKETS.some((p) => Math.hypot(p.x - x, p.y - y) < 22)) continue;
      if (BUMPERS.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + 13)) continue;
      pins.push({ x, y, r: 3 });
    }
  }
  POCKETS.forEach((p) => {
    // funnel pins beside each cup
    pins.push({ x: p.x - 13, y: p.y - 4, r: 3 }, { x: p.x + 13, y: p.y - 4, r: 3 });
  });
  DIVIDERS.forEach((x) => pins.push({ x, y: SLOT_TOP, r: 2.5 }));

  // drop any pin that would leave a gap narrower than a marble (it could wedge there)
  for (let i = pins.length - 1; i >= 0; i--) {
    const a = pins[i];
    if (
      pins.some(
        (b, j) =>
          j < i && Math.hypot(a.x - b.x, a.y - b.y) < 2 * R_BALL + a.r + b.r + 1 && Math.hypot(a.x - b.x, a.y - b.y) > 0.1,
      )
    )
      pins.splice(i, 1);
  }
  return pins;
}
