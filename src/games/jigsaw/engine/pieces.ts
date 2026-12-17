// 拼圖切片、裁切與歸位判定。搬移自 jigsaw-puzzle index.html newGame（L288–L300）與 drop（L381–L382）。
import { SNAP_TOLERANCE, type Random } from './rules';

/** 四邊凹凸：順序為 上、右、下、左；0 平邊、1 凸、-1 凹。 */
export type Tabs = [number, number, number, number];

export interface Piece {
  /** 正確位置（欄、列）。 */
  c: number;
  r: number;
  tabs: Tabs;
  /** 目前位置，以盤面左上角為原點、以格為單位。 */
  ux: number;
  uy: number;
  placed: boolean;
  /** 是否為邊框片（有任一平邊）。 */
  edge: boolean;
}

export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 從圖片中央裁出 cols:rows 比例的範圍。 */
export function cropFor(iw: number, ih: number, cols: number, rows: number): Crop {
  const ar = cols / rows;
  let cw = iw,
    ch = iw / ar;
  if (ch > ih) {
    ch = ih;
    cw = ih * ar;
  }
  return { x: (iw - cw) / 2, y: (ih - ch) / 2, w: cw, h: ch };
}

/** 產生 cols×rows 片：相鄰邊一凸一凹、外框平邊，最後洗牌。亂數取用順序同原碼。 */
export function createPieces(cols: number, rows: number, random: Random): Piece[] {
  const Hs: number[][] = [],
    Vs: number[][] = [],
    f = (): number => (random() < 0.5 ? 1 : -1);
  for (let y = 0; y < rows - 1; y++) {
    Hs[y] = [];
    for (let x = 0; x < cols; x++) Hs[y][x] = f();
  }
  for (let y = 0; y < rows; y++) {
    Vs[y] = [];
    for (let x = 0; x < cols - 1; x++) Vs[y][x] = f();
  }
  const pieces: Piece[] = [];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const tabs: Tabs = [
        y === 0 ? 0 : -Hs[y - 1][x],
        x === cols - 1 ? 0 : Vs[y][x],
        y === rows - 1 ? 0 : Hs[y][x],
        x === 0 ? 0 : -Vs[y][x - 1],
      ];
      pieces.push({ c: x, r: y, tabs, ux: 0, uy: 0, placed: false, edge: tabs.includes(0) });
    }
  for (let i = pieces.length - 1; i > 0; i--) {
    const j = (random() * (i + 1)) | 0;
    [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
  }
  return pieces;
}

/** 放下時判定：夠接近正確格位就歸位鎖定。回傳是否歸位。 */
export function trySnap(pc: Piece): boolean {
  if (Math.abs(pc.ux - pc.c) < SNAP_TOLERANCE && Math.abs(pc.uy - pc.r) < SNAP_TOLERANCE) {
    pc.placed = true;
    pc.ux = pc.c;
    pc.uy = pc.r;
    return true;
  }
  return false;
}

export function allPlaced(pieces: readonly Piece[]): boolean {
  return pieces.every((p) => p.placed);
}
