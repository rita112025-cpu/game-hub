// canvas 繪圖。搬移自 echo index.html resize（L159–L167）與 frame（L221–L291）的繪圖部分，
// 數值、顏色、順序照舊；脈衝照牆的狀態更新移到 engine/state.ts 的 updateWaves。
import { FADE_MS, WAVE_MS, WAVE_R } from '../engine/rules';
import { updateWaves, type EchoState } from '../engine/state';

export interface Layout {
  cs: number;
  ox: number;
  oy: number;
  dpr: number;
  W: number;
  H: number;
}

export function computeLayout(stage: HTMLElement, cv: HTMLCanvasElement, n: number, devicePixelRatio: number): Layout {
  const dpr = Math.min(devicePixelRatio || 1, 3);
  const W = stage.clientWidth,
    H = stage.clientHeight;
  cv.width = Math.max(1, Math.round(W * dpr));
  cv.height = Math.max(1, Math.round(H * dpr));
  const cs = Math.max(4, Math.floor(Math.min((W - 12) / n, (H - 12) / n)));
  return { cs: cs, ox: (W - cs * n) / 2, oy: (H - cs * n) / 2, dpr: dpr, W: W, H: H };
}

/** 畫一幀。shake 的隨機抖動用注入的 rng（預設 Math.random）。 */
export function drawFrame(ctx: CanvasRenderingContext2D, S: EchoState, L: Layout, now: number, rng: () => number): void {
  const cs = L.cs,
    ox = L.ox,
    oy = L.oy;
  ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, L.W, L.H);
  if (S.shake > 0) {
    ctx.translate((rng() - 0.5) * 6 * S.shake, (rng() - 0.5) * 6 * S.shake);
    S.shake = Math.max(0, S.shake - 0.06);
  }
  // 迷宮範圍的淡外框
  ctx.strokeStyle = 'rgba(79,209,255,0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(ox, oy, cs * S.n, cs * S.n);
  // 脈衝：擴散並點亮範圍內的牆
  updateWaves(S, now);
  for (let i = S.waves.length - 1; i >= 0; i--) {
    const w = S.waves[i],
      p = (now - w.t0) / WAVE_MS;
    const r = p * WAVE_R;
    // RAF 時間戳可能早於發出脈衝時記下的 performance.now()，此時半徑為負，arc 會拋錯。
    // 原碼在這裡拋錯後仍會繼續下一幀；hub 的迴圈拋錯即停止，所以這一幀先不畫這一圈。
    if (r < 0) continue;
    ctx.strokeStyle = 'rgba(79,209,255,' + (0.5 * (1 - p)).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox + w.x * cs, oy + w.y * cs, r * cs, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 牆
  ctx.lineCap = 'round';
  for (const g of S.segs) {
    const a = S.reveal ? 0.55 : Math.max(0, 1 - (now - g.litAt) / FADE_MS);
    if (a <= 0.01) continue;
    ctx.beginPath();
    ctx.moveTo(ox + g.x1 * cs, oy + g.y1 * cs);
    ctx.lineTo(ox + g.x2 * cs, oy + g.y2 * cs);
    ctx.strokeStyle = 'rgba(79,209,255,' + (a * 0.25).toFixed(3) + ')';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190,240,255,' + a.toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // 出口（失敗揭露或過關時才顯示方塊）
  if (S.reveal || S.status === 'win') {
    ctx.fillStyle = 'rgba(120,255,160,0.35)';
    ctx.fillRect(ox + (S.n - 1) * cs + cs * 0.15, oy + (S.n - 1) * cs + cs * 0.15, cs * 0.7, cs * 0.7);
  }
  const pcx = ox + (S.px + 0.5) * cs,
    pcy = oy + (S.py + 0.5) * cs;
  // 出口方向微光
  if (S.status === 'play' || S.status === 'ending') {
    const vx = S.n - 0.5 - (S.px + 0.5),
      vy = S.n - 0.5 - (S.py + 0.5),
      len = Math.hypot(vx, vy);
    if (len > 0) {
      const hx = pcx + (vx / len) * cs * 0.9,
        hy = pcy + (vy / len) * cs * 0.9,
        al = 0.25 + 0.2 * Math.sin(now / 400);
      const gr = ctx.createRadialGradient(hx, hy, 0, hx, hy, cs * 0.25);
      gr.addColorStop(0, 'rgba(120,255,160,' + al.toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(120,255,160,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(hx, hy, cs * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // 玩家
  const pr = Math.max(3, cs * 0.2);
  const pg = ctx.createRadialGradient(pcx, pcy, 0, pcx, pcy, pr * 2.2);
  pg.addColorStop(0, 'rgba(255,255,255,0.95)');
  pg.addColorStop(0.4, 'rgba(79,209,255,0.6)');
  pg.addColorStop(1, 'rgba(79,209,255,0)');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(pcx, pcy, pr * 2.2, 0, Math.PI * 2);
  ctx.fill();
}
