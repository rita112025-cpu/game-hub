// 三張內建圖片（程序繪製）。逐字搬移自 jigsaw-puzzle index.html L134–L204，只補型別；
// 原碼的 mk() 改成以傳入的 document 建立畫布。
import { seededRandom as rng } from '../engine/rules';

export type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

export function canvasMaker(doc: Document): MakeCanvas {
  return (w, h) => {
    const c = doc.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
}

function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext('2d');
  if (!g) throw new Error('無法建立 canvas 2D 繪圖環境');
  return g;
}

function genSunset(mk: MakeCanvas): HTMLCanvasElement {
  const c = mk(1200, 800),
    g = ctx2d(c),
    r = rng(7);
  let gr: CanvasGradient = g.createLinearGradient(0, 0, 0, 600);
  gr.addColorStop(0, '#1b2350');
  gr.addColorStop(0.42, '#7a2e63');
  gr.addColorStop(0.78, '#f0775a');
  gr.addColorStop(1, '#ffc07a');
  g.fillStyle = gr;
  g.fillRect(0, 0, 1200, 800);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(255,255,255,${(r() * 0.8).toFixed(2)})`;
    g.fillRect(r() * 1200, r() * 250, 1.8, 1.8);
  }
  const sx = 800,
    sy = 470;
  gr = g.createRadialGradient(sx, sy, 20, sx, sy, 340);
  gr.addColorStop(0, 'rgba(255,236,170,.9)');
  gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 1200, 800);
  g.fillStyle = '#fff1c4';
  g.beginPath();
  g.arc(sx, sy, 80, 0, 7);
  g.fill();
  (
    [
      ['#a24b72', 420, 95],
      ['#6e3363', 480, 85],
      ['#45204f', 540, 65],
      ['#291637', 590, 45],
    ] as const
  ).forEach(([col, base, amp], li) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 800);
    for (let x = 0; x <= 1200; x += 20)
      g.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x / (150 - li * 25) + li * 2.1)) - r() * amp * 0.3);
    g.lineTo(1200, 800);
    g.fill();
  });
  gr = g.createLinearGradient(0, 640, 0, 800);
  gr.addColorStop(0, '#5a2f5e');
  gr.addColorStop(1, '#140d22');
  g.fillStyle = gr;
  g.fillRect(0, 640, 1200, 160);
  for (let y = 648; y < 800; y += 7) {
    const w = (160 - (y - 640) * 0.6) * (0.5 + r());
    g.fillStyle = `rgba(255,220,150,${(0.55 - (y - 640) / 400).toFixed(2)})`;
    g.fillRect(sx - w / 2 + (r() - 0.5) * 20, y, w, 2.5);
  }
  g.fillStyle = '#120b1e';
  for (let x = 0; x < 1200; x += 14 + r() * 34) {
    const h = 35 + r() * 80,
      b = 648;
    g.beginPath();
    g.moveTo(x, b - h);
    g.lineTo(x - 13, b);
    g.lineTo(x + 13, b);
    g.fill();
  }
  g.fillRect(0, 640, 1200, 9);
  g.strokeStyle = '#2a1631';
  g.lineWidth = 3;
  g.lineCap = 'round';
  (
    [
      [300, 170, 1],
      [350, 200, 0.8],
      [395, 160, 0.9],
      [260, 215, 0.7],
      [520, 120, 0.6],
    ] as const
  ).forEach(([x, y, k]) => {
    g.beginPath();
    g.moveTo(x - 16 * k, y - 6 * k);
    g.quadraticCurveTo(x - 6 * k, y - 9 * k, x, y);
    g.quadraticCurveTo(x + 6 * k, y - 9 * k, x + 16 * k, y - 6 * k);
    g.stroke();
  });
  return c;
}

function genMosaic(mk: MakeCanvas): HTMLCanvasElement {
  const c = mk(1200, 800),
    g = ctx2d(c),
    r = rng(21);
  const P = ['#1d3557', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51', '#f1ead8', '#457b9d', '#8d5a97'];
  const pick = (): string => P[(r() * P.length) | 0],
    n = 120;
  for (let y = 0; y < 800; y += n)
    for (let x = 0; x < 1200; x += n) {
      const a = pick();
      let b = pick();
      while (b === a) b = pick();
      g.save();
      g.beginPath();
      g.rect(x, y, n, n);
      g.clip();
      g.fillStyle = a;
      g.fillRect(x, y, n, n);
      g.fillStyle = b;
      g.beginPath();
      const k = (r() * 6) | 0;
      if (k === 0) g.arc(x + n / 2, y + n / 2, n * 0.36, 0, 7);
      else if (k === 1) {
        const cx = x + (r() < 0.5 ? 0 : n),
          cy = y + (r() < 0.5 ? 0 : n);
        g.moveTo(cx, cy);
        g.arc(cx, cy, n, 0, 7);
      } else if (k === 2) {
        g.moveTo(x, y + n);
        g.lineTo(x + n, y + n);
        g.lineTo(x + (r() < 0.5 ? 0 : n), y);
      } else if (k === 3) g.arc(x + n / 2, y + n, n / 2, Math.PI, 0);
      else if (k === 4) {
        for (let i = 0; i < 4; i++) g.rect(x, y + (i * n) / 4, n, n / 8);
      } else g.rect(x + n * 0.25, y + n * 0.25, n * 0.5, n * 0.5);
      g.fill();
      g.restore();
    }
  g.strokeStyle = 'rgba(241,234,216,.9)';
  g.lineWidth = 26;
  g.beginPath();
  g.arc(600, 400, 290, 0, 7);
  g.stroke();
  g.strokeStyle = 'rgba(29,53,87,.85)';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(600, 400, 250, 0, 7);
  g.stroke();
  return c;
}

function balloon(g: CanvasRenderingContext2D, x: number, y: number, R: number, a: string, b: string): void {
  g.save();
  g.beginPath();
  g.moveTo(x, y + R * 1.35);
  g.bezierCurveTo(x - R * 0.5, y + R, x - R * 1.05, y + R * 0.45, x - R, y);
  g.arc(x, y, R, Math.PI, 0);
  g.bezierCurveTo(x + R * 1.05, y + R * 0.45, x + R * 0.5, y + R, x, y + R * 1.35);
  g.closePath();
  g.clip();
  const n = 8;
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? b : a;
    g.fillRect(x - R + (i * 2 * R) / n, y - R, (2 * R) / n + 1, R * 2.5);
  }
  const sh = g.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R * 1.4);
  sh.addColorStop(0, 'rgba(255,255,255,.35)');
  sh.addColorStop(1, 'rgba(0,0,0,.28)');
  g.fillStyle = sh;
  g.fillRect(x - R, y - R, 2 * R, R * 2.5);
  g.restore();
  const by = y + R * 1.7;
  g.strokeStyle = 'rgba(60,40,20,.85)';
  g.lineWidth = Math.max(1, R / 40);
  g.beginPath();
  g.moveTo(x - R * 0.2, y + R * 1.27);
  g.lineTo(x - R * 0.14, by);
  g.moveTo(x + R * 0.2, y + R * 1.27);
  g.lineTo(x + R * 0.14, by);
  g.stroke();
  g.fillStyle = '#8a5a2b';
  g.fillRect(x - R * 0.16, by, R * 0.32, R * 0.22);
}

function genBalloons(mk: MakeCanvas): HTMLCanvasElement {
  const c = mk(1200, 800),
    g = ctx2d(c),
    r = rng(3);
  const gr = g.createLinearGradient(0, 0, 0, 800);
  gr.addColorStop(0, '#4f9ce3');
  gr.addColorStop(0.7, '#bfe0f5');
  gr.addColorStop(1, '#f3e7c9');
  g.fillStyle = gr;
  g.fillRect(0, 0, 1200, 800);
  for (let i = 0; i < 9; i++) {
    const cx = r() * 1200,
      cy = 60 + r() * 420,
      s = 36 + r() * 50;
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (let j = 0; j < 5; j++) {
      g.beginPath();
      g.ellipse(cx + (j - 2) * s * 0.7, cy + (j % 2 ? -s * 0.25 : 0), s * 0.8, s * 0.55, 0, 0, 7);
      g.fill();
    }
  }
  (
    [
      ['#8dbb6f', 640, 40],
      ['#5b9450', 690, 30],
      ['#2f6b3a', 745, 25],
    ] as const
  ).forEach(([col, b, a], i) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 800);
    for (let x = 0; x <= 1200; x += 30) g.lineTo(x, b - a * Math.sin(x / (170 + i * 40) + i * 1.7));
    g.lineTo(1200, 800);
    g.fill();
  });
  g.fillStyle = '#fff7e0';
  g.fillRect(140, 700, 40, 26);
  g.fillStyle = '#b5442f';
  g.beginPath();
  g.moveTo(132, 702);
  g.lineTo(160, 684);
  g.lineTo(188, 702);
  g.fill();
  (
    [
      [180, 250, 85, '#e63946', '#f1faee'],
      [420, 140, 58, '#f4a261', '#2a9d8f'],
      [660, 320, 112, '#ffb703', '#023047'],
      [910, 170, 70, '#8338ec', '#ffbe0b'],
      [1070, 430, 55, '#06d6a0', '#ef476f'],
      [330, 470, 44, '#fb5607', '#ffffff'],
      [840, 530, 36, '#3a86ff', '#ffd166'],
    ] as const
  ).forEach(([x, y, R, a, b]) => balloon(g, x, y, R, a, b));
  return c;
}

export interface BuiltinImage {
  key: string;
  name: string;
  make: (mk: MakeCanvas) => HTMLCanvasElement;
}

/** 順序與名稱照原碼：山谷夕照、熱氣球、幾何拼貼。 */
export const IMAGES: readonly BuiltinImage[] = [
  { key: 'sunset', name: '山谷夕照', make: genSunset },
  { key: 'balloon', name: '熱氣球', make: genBalloons },
  { key: 'mosaic', name: '幾何拼貼', make: genMosaic },
];

export const DEFAULT_IMAGE = 'sunset';
