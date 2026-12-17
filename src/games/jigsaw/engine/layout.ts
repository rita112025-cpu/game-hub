// 桌面排版與碎片擺放。搬移自 jigsaw-puzzle index.html layout（L245–L256）、scatter（L257–L263）、
// arrange（L264–L273）、clampAll（L274–L279）與拖曳的範圍限制（L374–L375）。
// 原碼讀寫全域 S；這裡改成傳入版面與碎片，數值公式照舊。
import type { Piece } from './pieces';
import type { Random } from './rules';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BoardLayout {
  /** 桌面寬高（CSS px）。 */
  W: number;
  H: number;
  /** 一格邊長。 */
  s: number;
  /** 盤面左上角與寬高。 */
  bx: number;
  by: number;
  bw: number;
  bh: number;
  /** 散放碎片的托盤區。 */
  tray: Rect;
  /** 橫向（盤面在左、托盤在右）或直向（盤面在上、托盤在下）。 */
  land: boolean;
}

export function computeLayout(W: number, H: number, cols: number, rows: number): BoardLayout {
  const land = W >= H * 1.05,
    m = Math.max(14, Math.min(W, H) * 0.04);
  const maxW = land ? W * 0.58 : W - 2 * m,
    maxH = land ? H - 2 * m : H * 0.5;
  const s = Math.max(12, Math.floor(Math.min(maxW / (cols + 0.6), maxH / (rows + 0.6))));
  const bw = s * cols,
    bh = s * rows;
  let bx: number, by: number, tray: Rect;
  if (land) {
    bx = m + s * 0.3;
    by = (H - bh) / 2;
    const x = bx + bw + s * 0.5;
    tray = { x, y: m, w: W - x - m, h: H - 2 * m };
  } else {
    bx = (W - bw) / 2;
    by = m + s * 0.3;
    const y = by + bh + s * 0.5;
    tray = { x: m, y, w: W - 2 * m, h: H - y - m };
  }
  if (tray.w < s || tray.h < s) tray = { x: m, y: m, w: W - 2 * m, h: H - 2 * m };
  return { W, H, s, bx, by, bw, bh, tray, land };
}

/** 把碎片隨機散在托盤內。 */
export function scatter(list: readonly Piece[], L: BoardLayout, random: Random): void {
  const { s, tray: t } = L,
    p = s * 0.3;
  for (const pc of list) {
    const x = t.x + p + random() * Math.max(0, t.w - s - 2 * p),
      y = t.y + p + random() * Math.max(0, t.h - s - 2 * p);
    pc.ux = (x - L.bx) / s;
    pc.uy = (y - L.by) / s;
  }
}

/** 整理碎片的順序：邊框片優先，再依列、欄。 */
export function arrangeOrder(pieces: readonly Piece[]): Piece[] {
  return pieces
    .filter((p) => !p.placed)
    .sort((a, b) => Number(b.edge) - Number(a.edge) || a.r - b.r || a.c - b.c);
}

/** 第 i 個整理位置（左上角，桌面座標）。n 為未歸位片數。 */
export function arrangeSlots(n: number, L: BoardLayout): Array<{ x: number; y: number }> {
  const { s, tray: t } = L,
    k = Math.max(1, Math.ceil(Math.sqrt((n * t.w) / t.h)));
  const rowsN = Math.ceil(n / k),
    step = Math.min(t.w / k, t.h / rowsN, s * 1.45);
  const ox = t.x + (t.w - step * k) / 2 + (step - s) / 2,
    oy = t.y + (t.h - step * rowsN) / 2 + (step - s) / 2;
  return Array.from({ length: n }, (_, i) => ({ x: ox + (i % k) * step, y: oy + Math.floor(i / k) * step }));
}

/**
 * 整理碎片：未歸位的依 arrangeOrder 排進托盤格子。
 * 回傳新的堆疊順序（已歸位在下、排在最前面的未歸位片在最上層）；沒有未歸位片時回傳 null（原碼直接返回、不重畫）。
 */
export function arrange(pieces: readonly Piece[], L: BoardLayout): Piece[] | null {
  const loose = arrangeOrder(pieces);
  if (!loose.length) return null;
  const slots = arrangeSlots(loose.length, L);
  loose.forEach((pc, i) => {
    pc.ux = (slots[i].x - L.bx) / L.s;
    pc.uy = (slots[i].y - L.by) / L.s;
  });
  return pieces.filter((p) => p.placed).concat(loose.slice().reverse());
}

/** 把超出桌面的未歸位碎片拉回畫面內。 */
export function clampAll(pieces: readonly Piece[], L: BoardLayout): void {
  const { s } = L,
    p = s * 0.2;
  for (const pc of pieces) {
    if (pc.placed) continue;
    const x = Math.min(Math.max(L.bx + pc.ux * s, p), L.W - s - p),
      y = Math.min(Math.max(L.by + pc.uy * s, p), L.H - s - p);
    pc.ux = (x - L.bx) / s;
    pc.uy = (y - L.by) / s;
  }
}

/** 拖曳中：碎片左上角跟著指標，但最多只能露出半格在桌面外。 */
export function dragTo(pc: Piece, left: number, top: number, L: BoardLayout): void {
  const s = L.s,
    nx = Math.min(Math.max(left, -s * 0.5), L.W - s * 0.5),
    ny = Math.min(Math.max(top, -s * 0.5), L.H - s * 0.5);
  pc.ux = (nx - L.bx) / s;
  pc.uy = (ny - L.by) / s;
}
