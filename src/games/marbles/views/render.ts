// 畫布繪製與特效。搬移自 night-market-marbles index.html：fitCanvas（L167–L176）、burst（L292–L299）、
// roundTopPath／lantern／drawBoard／drawBall／drawBits／drawFlashes／drawScene（L434–L664）、
// frame 內特效的推進（L703–L705、L715–L718）。繪圖指令、顏色與數值逐字保留；Math.random 改為注入。
import {
  BOTTOM, CX, CY, DIV_W, DIV_X, H, LANE_REST, LANE_X, LEFT, PLUNGER_TRAVEL, POCKETS, R_BALL, RAD, SLOT_TOP, SLOT_VALUES,
  SLOT_W, W, type Pocket, type Random,
} from '../engine/rules';
import { DIVIDERS } from '../engine/board';
import type { Ball } from '../engine/physics';
import type { Round } from '../engine/round';

export interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  hue: number;
}

export interface Flash {
  x: number;
  y: number;
  v: number;
  t: number;
  big: boolean;
  gold: boolean;
}

/** 畫面特效狀態（原碼的 bits、flashes、shake、slotFlash、pocketFlash）。 */
export interface Fx {
  bits: Bit[];
  flashes: Flash[];
  shake: number;
  slotFlash: { i: number; t: number } | null;
  pocketFlash: { p: Pocket; t: number } | null;
}

export function createFx(): Fx {
  return { bits: [], flashes: [], shake: 0, slotFlash: null, pocketFlash: null };
}

/** 依顯示尺寸調整畫布解析度，桌機放大時保持清晰。 */
export function fitCanvas(cv: HTMLCanvasElement, ctx: CanvasRenderingContext2D, win: Window): void {
  const cssW = cv.getBoundingClientRect().width;
  if (!cssW) return;
  const k = Math.min(win.devicePixelRatio || 1, 3) * (cssW / W);
  const pxW = Math.round(W * k), pxH = Math.round(H * k);
  if (pxW !== cv.width || pxH !== cv.height) {
    cv.width = pxW;
    cv.height = pxH;
    ctx.setTransform(k, 0, 0, k, 0, 0);
  }
}

export function burst(fx: Fx, x: number, y: number, n: number, hues: readonly number[], pw: number, random: Random): void {
  for (let i = 0; i < n; i++) {
    const a = random() * Math.PI * 2, s = (70 + random() * 280) * pw;
    fx.bits.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80,
      life: 0, max: 0.45 + random() * 0.7, size: 1.4 + random() * 2.6,
      hue: hues[(random() * hues.length) | 0],
    });
  }
}

/** 物理之前：畫面震動與格子／洞口閃光的倒數。 */
export function decayFx(fx: Fx, dt: number): void {
  if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - 70 * dt);
  if (fx.slotFlash) {
    fx.slotFlash.t += dt;
    if (fx.slotFlash.t > 0.45) fx.slotFlash = null;
  }
  if (fx.pocketFlash) {
    fx.pocketFlash.t += dt;
    if (fx.pocketFlash.t > 0.6) fx.pocketFlash = null;
  }
}

/** 物理之後：粒子與得分飄字。 */
export function advanceParticles(fx: Fx, dt: number): void {
  for (const p of fx.bits) {
    p.life += dt;
    p.vy += 900 * dt;
    p.vx *= 0.995;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  fx.bits = fx.bits.filter((p) => p.life < p.max);
  for (const f of fx.flashes) f.t += dt;
  fx.flashes = fx.flashes.filter((f) => f.t < (f.big ? 1.2 : 0.9));
}

function roundTopPath(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(LEFT - 6, H);
  ctx.lineTo(LEFT - 6, CY);
  ctx.arc(CX, CY, RAD + 6, Math.PI, 0);
  ctx.lineTo(CX + RAD + 6, H);
  ctx.closePath();
}

function lantern(ctx: CanvasRenderingContext2D, x: number, y: number, swing: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing);
  ctx.strokeStyle = '#3a1a0a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, -4); ctx.stroke();
  ctx.shadowColor = 'rgba(255,120,60,.9)'; ctx.shadowBlur = 16;
  const g = ctx.createRadialGradient(-3, 4, 2, 0, 10, 15 * scale);
  g.addColorStop(0, '#ff9a72'); g.addColorStop(0.65, '#e8432e'); g.addColorStop(1, '#a82418');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 10, 10 * scale, 13 * scale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(-4 * scale, -4, 8 * scale, 3);
  ctx.fillRect(-4 * scale, 21 * scale, 8 * scale, 3);
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, 23 * scale); ctx.lineTo(0, 31 * scale); ctx.stroke();
  ctx.restore();
}

function drawBoard(ctx: CanvasRenderingContext2D, r: Round, fx: Fx, time: number): void {
  const wood = ctx.createLinearGradient(0, 0, W, 0);
  wood.addColorStop(0, '#5a2c12'); wood.addColorStop(0.5, '#8a4b22'); wood.addColorStop(1, '#5a2c12');
  ctx.fillStyle = wood; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 1;
  for (let y = 8; y < H; y += 11) { ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(120, y + 4, 240, y - 4, W, y + 2); ctx.stroke(); }

  roundTopPath(ctx);
  const face = ctx.createRadialGradient(CX, 260, 40, CX, 320, 380);
  face.addColorStop(0, '#fbefd2'); face.addColorStop(1, '#e8d2a2');
  ctx.fillStyle = face; ctx.fill();

  // painted sunburst behind the jackpot cup
  ctx.save(); roundTopPath(ctx); ctx.clip();
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(232,67,46,.07)' : 'rgba(217,164,65,.08)';
    ctx.beginPath(); ctx.moveTo(168, 262);
    ctx.arc(168, 262, 420, (i * Math.PI) / 12, ((i + 1) * Math.PI) / 12); ctx.fill();
  }
  // jackpot cup breathes a little to advertise itself
  const pulse = (Math.sin(time * 3) + 1) / 2;
  ctx.globalAlpha = 0.12 + 0.18 * pulse;
  const halo = ctx.createRadialGradient(168, 262, 4, 168, 262, 120);
  halo.addColorStop(0, '#ffd76a'); halo.addColorStop(1, 'rgba(255,215,106,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(168, 262, 120, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = 'rgba(255,140,60,.8)'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#c0392b'; ctx.font = '900 22px "Noto Sans TC", sans-serif';
  ctx.fillText('好 運 彈 珠', CX, 120);
  ctx.restore();
  ctx.fillStyle = '#8a4b22'; ctx.font = '500 11px "Noto Sans TC", sans-serif';
  ctx.fillText('一 顆 一 顆 慢 慢 打', CX, 140);

  // divider & lane
  ctx.fillStyle = '#6b3818'; ctx.fillRect(DIV_X, CY - 60, DIV_W, H - (CY - 60));
  ctx.fillStyle = 'rgba(90,44,18,.18)'; ctx.fillRect(DIV_X + DIV_W, CY - 60, W - DIV_X - DIV_W - 4, H);

  // slots
  SLOT_VALUES.forEach((v, i) => {
    const x = LEFT + i * SLOT_W;
    ctx.fillStyle = v >= 100 ? 'rgba(232,67,46,.85)' : i % 2 ? 'rgba(217,164,65,.55)' : 'rgba(217,164,65,.3)';
    ctx.fillRect(x + 1, SLOT_TOP + 26, SLOT_W - 2, BOTTOM - SLOT_TOP - 26);
    if (fx.slotFlash && fx.slotFlash.i === i) {
      const a = Math.max(0, 1 - fx.slotFlash.t / 0.45);
      ctx.fillStyle = 'rgba(255,245,210,' + a * 0.85 + ')';
      ctx.fillRect(x + 1, SLOT_TOP + 26, SLOT_W - 2, BOTTOM - SLOT_TOP - 26);
    }
    ctx.fillStyle = v >= 100 ? '#fff5e2' : '#5a2c12';
    ctx.font = '13px Bungee, sans-serif';
    ctx.fillText(String(v), x + SLOT_W / 2, BOTTOM - 14);
  });
  ctx.strokeStyle = '#8f6a2a'; ctx.lineWidth = 3;
  DIVIDERS.forEach((x) => { ctx.beginPath(); ctx.moveTo(x, SLOT_TOP); ctx.lineTo(x, BOTTOM); ctx.stroke(); });
  ctx.fillStyle = '#5a2c12'; ctx.fillRect(LEFT - 6, BOTTOM, DIV_X - LEFT + 6, H - BOTTOM);

  // pockets
  POCKETS.forEach((p) => {
    ctx.fillStyle = '#3a1a0a'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = p.v >= 500 ? '#e8432e' : '#d9a441'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 2, 0, Math.PI * 2); ctx.stroke();
    if (p.v >= 500) {
      const k = (Math.sin(time * 3) + 1) / 2;
      ctx.globalAlpha = 0.25 + 0.35 * k;
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 6 + k * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (fx.pocketFlash && fx.pocketFlash.p === p) {
      const k = fx.pocketFlash.t / 0.6;
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 4 + k * 30, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = p.v >= 500 ? '#c0392b' : '#8a4b22'; ctx.font = '11px Bungee, sans-serif';
    ctx.fillText(String(p.v), p.x, p.y + p.r + 15);
  });

  // pins
  r.pins.forEach((p) => {
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(p.x + 1, p.y + 1.5, p.r, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(p.x - 1, p.y - 1, 0.5, p.x, p.y, p.r);
    g.addColorStop(0, '#fff3c4'); g.addColorStop(1, '#b07d22');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  });

  // bumpers
  r.bumpers.forEach((q) => {
    const lit = q.flash > 0;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(q.x + 1.5, q.y + 2, q.r, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(q.x - 3, q.y - 3, 1, q.x, q.y, q.r);
    g.addColorStop(0, lit ? '#fff5e2' : '#ff8a6e'); g.addColorStop(1, lit ? '#ff6a4a' : '#b5281a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.stroke();
  });

  // arch rim
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(CX, CY, RAD + 4, Math.PI, 0); ctx.stroke();

  // marquee bulbs chase around the arch, faster while fever is on
  const bulbs = 19, chase = Math.floor(time * (r.fever > 0 ? 14 : 6));
  for (let i = 0; i < bulbs; i++) {
    const ang = Math.PI + ((i + 0.5) / bulbs) * Math.PI;
    const bx = CX + Math.cos(ang) * (RAD + 4), by = CY + Math.sin(ang) * (RAD + 4);
    const on = (i + chase) % 3 === 0;
    if (on) {
      ctx.fillStyle = r.fever > 0 ? '#ffe9a8' : '#ffd76a';
      ctx.shadowColor = r.fever > 0 ? 'rgba(255,160,60,.95)' : 'rgba(255,210,120,.8)';
      ctx.shadowBlur = r.fever > 0 ? 12 : 8;
    } else {
      ctx.fillStyle = '#7a5a2a'; ctx.shadowBlur = 0;
    }
    ctx.beginPath(); ctx.arc(bx, by, on ? 2.4 : 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.shadowBlur = 0;

  // hanging lanterns on the cabinet frame
  lantern(ctx, 30, 40, Math.sin(time * 1.3) * 0.07, 1);
  lantern(ctx, 330, 40, Math.sin(time * 1.1 + 1.7) * 0.07, 1);

  // fever wash
  if (r.fever > 0) {
    ctx.save(); roundTopPath(ctx); ctx.clip();
    const a = 0.06 + (0.05 * (Math.sin(time * 9) + 1)) / 2;
    ctx.fillStyle = 'rgba(255,120,40,' + a + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // plunger
  const py = LANE_REST + R_BALL + (r.charging ? r.power * PLUNGER_TRAVEL : 0);
  ctx.fillStyle = '#c9c9d1'; ctx.fillRect(LANE_X - 2, py, 4, H - py);
  ctx.fillStyle = '#e8432e'; ctx.fillRect(LANE_X - 9, py, 18, 6);
  ctx.strokeStyle = '#999'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let y = py + 8; y < H - 2; y += 4) { ctx.moveTo(LANE_X - 6, y); ctx.lineTo(LANE_X + 6, y + 2); }
  ctx.stroke();
}

function drawBall(ctx: CanvasRenderingContext2D, b: Ball): void {
  for (let i = 0; i < b.trail.length; i++) {
    const t = b.trail[i];
    ctx.globalAlpha = (i / b.trail.length) * 0.3;
    ctx.fillStyle = b.gold ? '#ffcf5c' : 'hsl(' + b.hue + ',70%,65%)';
    ctx.beginPath(); ctx.arc(t.x, t.y, R_BALL * 0.85, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(b.x + 1.5, b.y + 2.5, R_BALL, 0, Math.PI * 2); ctx.fill();
  if (b.gold) { ctx.shadowColor = 'rgba(255,200,70,.9)'; ctx.shadowBlur = 14; }
  const g = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, R_BALL);
  if (b.gold) {
    g.addColorStop(0, '#fffbe8'); g.addColorStop(0.45, '#ffd76a'); g.addColorStop(1, '#b06f00');
  } else {
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, 'hsla(' + b.hue + ',70%,70%,.9)'); g.addColorStop(1, 'hsl(' + b.hue + ',60%,35%)');
  }
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, R_BALL, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(b.x - 2.2, b.y - 2.4, 1.6, 0, Math.PI * 2); ctx.fill();
}

function drawBits(ctx: CanvasRenderingContext2D, fx: Fx): void {
  for (const p of fx.bits) {
    const a = 1 - p.life / p.max;
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'hsl(' + p.hue + ',90%,' + (62 + a * 20) + '%)';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFlashes(ctx: CanvasRenderingContext2D, fx: Fx): void {
  ctx.textAlign = 'center';
  for (const f of fx.flashes) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / (f.big ? 1.2 : 0.9));
    ctx.font = (f.big ? 22 : 15) + 'px Bungee, sans-serif';
    ctx.fillStyle = f.gold ? '#a86a00' : '#c0392b';
    ctx.fillText('+' + f.v, f.x, f.y - f.t * 42 - (f.big ? 8 : 0));
  }
  ctx.globalAlpha = 1;
}

/** time：秒。畫面震動時取 2 個亂數（同原碼）。 */
export function drawScene(ctx: CanvasRenderingContext2D, r: Round, fx: Fx, time: number, random: Random): void {
  ctx.save();
  if (fx.shake > 0.1) {
    const z = 1 + fx.shake * 0.0035;
    ctx.translate(W / 2 + (random() - 0.5) * fx.shake * 0.6, H / 2 + (random() - 0.5) * fx.shake * 0.6);
    ctx.scale(z, z);
    ctx.translate(-W / 2, -H / 2);
  }
  drawBoard(ctx, r, fx, time);
  for (const b of r.balls) drawBall(ctx, b);
  drawBits(ctx, fx);
  drawFlashes(ctx, fx);
  ctx.restore();
}
