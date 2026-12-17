// 碎片外形、碎片圖塊與桌面繪製。搬移自 jigsaw-puzzle index.html：
// makeFelt（L209–L211）、TAB／piecePath（L214–L227）、renderPieces（L228–L242）、draw（L325–L355）。
// 數值、顏色、繪製順序照舊；原碼掛在碎片上的 pad／path／canvas 改放在 Sprite。
import type { BoardLayout } from '../engine/layout';
import type { Crop, Piece } from '../engine/pieces';
import { FLASH_MS, seededRandom as rng } from '../engine/rules';
import type { MakeCanvas } from '../data/images';

export interface Sprite {
  pad: number;
  path: Path2D;
  canvas: HTMLCanvasElement;
}

export type ThemeColors = Record<'mat' | 'board' | 'board-line' | 'accent', string>;

export type PictureSource = HTMLCanvasElement | HTMLImageElement;

type Seg = readonly ['L', number, number] | readonly ['C', number, number, number, number, number, number];
const TAB: readonly Seg[] = [
  ['L', 0.37, 0],
  ['C', 0.42, 0, 0.44, -0.04, 0.42, -0.08],
  ['C', 0.36, -0.18, 0.42, -0.27, 0.5, -0.27],
  ['C', 0.58, -0.27, 0.64, -0.18, 0.58, -0.08],
  ['C', 0.56, -0.04, 0.58, 0, 0.63, 0],
  ['L', 1, 0],
];

export function piecePath(pc: Piece, s: number, p: number): Path2D {
  const P = new Path2D(),
    K = [
      [0, 0],
      [s, 0],
      [s, s],
      [0, s],
    ];
  P.moveTo(p, p);
  for (let i = 0; i < 4; i++) {
    const A = K[i],
      B = K[(i + 1) % 4],
      d = [(B[0] - A[0]) / s, (B[1] - A[1]) / s],
      n = [d[1], -d[0]],
      t = pc.tabs[i];
    const q = (u: number, v: number): [number, number] => [
      p + A[0] + d[0] * s * u - n[0] * s * v * t,
      p + A[1] + d[1] * s * u - n[1] * s * v * t,
    ];
    if (!t) {
      P.lineTo(...q(1, 0));
      continue;
    }
    for (const seg of TAB) {
      if (seg[0] === 'L') P.lineTo(...q(seg[1], seg[2]));
      else P.bezierCurveTo(...q(seg[1], seg[2]), ...q(seg[3], seg[4]), ...q(seg[5], seg[6]));
    }
  }
  P.closePath();
  return P;
}

function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext('2d');
  if (!g) throw new Error('無法建立 canvas 2D 繪圖環境');
  return g;
}

/** 為每片產生（或重用）圖塊。 */
export function renderSprites(
  pieces: readonly Piece[],
  sprites: Map<Piece, Sprite>,
  opts: { s: number; cols: number; rows: number; crop: Crop; img: PictureSource; dpr: number; mk: MakeCanvas },
): void {
  const { s, cols, rows, crop, img, dpr, mk } = opts,
    p = Math.ceil(s * 0.3),
    size = s + 2 * p;
  for (const pc of pieces) {
    const path = piecePath(pc, s, p);
    const old = sprites.get(pc)?.canvas;
    const c = old && old.width === Math.ceil(size * dpr) ? old : mk(Math.ceil(size * dpr), Math.ceil(size * dpr));
    const g = ctx2d(c);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    g.save();
    g.clip(path);
    g.drawImage(img, crop.x, crop.y, crop.w, crop.h, p - pc.c * s, p - pc.r * s, cols * s, rows * s);
    g.lineWidth = Math.max(2, s * 0.05);
    g.strokeStyle = 'rgba(0,0,0,.28)';
    g.stroke(path);
    g.translate(-1, -1);
    g.lineWidth = Math.max(1.5, s * 0.025);
    g.strokeStyle = 'rgba(255,255,255,.3)';
    g.stroke(path);
    g.restore();
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.stroke(path);
    sprites.set(pc, { pad: p, path, canvas: c });
  }
}

/** 絨布紋理（固定種子 99）。 */
export function makeFelt(ctx: CanvasRenderingContext2D, mk: MakeCanvas): CanvasPattern | null {
  const n = mk(140, 140),
    g = ctx2d(n),
    r = rng(99),
    d = g.createImageData(140, 140);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = r() < 0.5 ? 0 : 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = r() * 14;
  }
  g.putImageData(d, 0, 0);
  return ctx.createPattern(n, 'repeat');
}

export interface DrawState {
  L: BoardLayout;
  dpr: number;
  cols: number;
  rows: number;
  pieces: readonly Piece[];
  sprites: Map<Piece, Sprite>;
  img: PictureSource;
  crop: Crop;
  preview: boolean;
  dragging: Piece | null;
  flash: { pc: Piece; t: number } | null;
  colors: ThemeColors;
  felt: CanvasPattern | null;
}

/** 畫一次桌面。回傳 true 表示歸位閃光還在進行、需要再排一幀。 */
export function drawTable(ctx: CanvasRenderingContext2D, st: DrawState, now: number): boolean {
  const { L, dpr, colors: C } = st;
  const { W, H, bx, by, bw, bh, s } = L;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = C.mat;
  ctx.fillRect(0, 0, W, H);
  if (st.felt) {
    ctx.fillStyle = st.felt;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.fillStyle = C.board;
  ctx.fillRect(bx, by, bw, bh);
  if (st.preview) {
    ctx.globalAlpha = 0.3;
    ctx.drawImage(st.img, st.crop.x, st.crop.y, st.crop.w, st.crop.h, bx, by, bw, bh);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = C['board-line'];
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < st.cols; i++) {
    ctx.moveTo(bx + i * s + 0.5, by);
    ctx.lineTo(bx + i * s + 0.5, by + bh);
  }
  for (let j = 1; j < st.rows; j++) {
    ctx.moveTo(bx, by + j * s + 0.5);
    ctx.lineTo(bx + bw, by + j * s + 0.5);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx - 1, by - 1, bw + 2, bh + 2);
  const first = st.pieces[0] ? st.sprites.get(st.pieces[0]) : undefined;
  const size = s + 2 * (first ? first.pad : 0);
  for (const pc of st.pieces) {
    const sp = st.sprites.get(pc);
    if (pc.placed && sp) ctx.drawImage(sp.canvas, bx + pc.c * s - sp.pad, by + pc.r * s - sp.pad, size, size);
  }
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  for (const pc of st.pieces) {
    const sp = st.sprites.get(pc);
    if (pc.placed || !sp) continue;
    const lifted = st.dragging === pc;
    if (lifted) {
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.shadowColor = 'rgba(0,0,0,.45)';
    }
    ctx.drawImage(sp.canvas, bx + pc.ux * s - sp.pad, by + pc.uy * s - sp.pad, size, size);
    if (lifted) {
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;
      ctx.shadowColor = 'rgba(0,0,0,.35)';
    }
  }
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  if (st.flash) {
    const dt = now - st.flash.t,
      pc = st.flash.pc,
      sp = st.sprites.get(pc);
    if (dt < FLASH_MS && sp) {
      ctx.save();
      ctx.translate(bx + pc.c * s - sp.pad, by + pc.r * s - sp.pad);
      ctx.globalAlpha = 1 - dt / FLASH_MS;
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = 3;
      ctx.stroke(sp.path);
      ctx.restore();
      return true;
    }
  }
  return false;
}
