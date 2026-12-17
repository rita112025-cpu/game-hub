// 彈珠物理。搬移自 night-market-marbles index.html collideCircle（L333–L345）、step（L347–L431），
// 公式與亂數取用順序逐字保留。原碼在碰撞當下直接出聲、噴粒子、計分；這裡改成在同一個時間點呼叫 emit，
// 由呼叫端處理（呼叫端若要取亂數，順序仍與原碼相同）。
import {
  BOTTOM, CX, CY, DIV_X, G, LANE_REST, LANE_X, LEFT, MAX_SPEED, POCKETS, R_BALL, RAD, SLOT_TOP, SLOT_VALUES, SLOT_W,
  type Circle, type Pocket, type Random,
} from './rules';

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: 'lane' | 'field';
  /** 幾乎靜止的累計秒數（卡住偵測）。 */
  still: number;
  hue: number;
  gold: boolean;
  trail: Array<{ x: number; y: number }>;
  done: boolean;
}

export interface Bumper extends Circle {
  /** 被打到後亮起的剩餘秒數。 */
  flash: number;
}

export interface Table {
  pins: readonly Circle[];
  bumpers: Bumper[];
  dividers: readonly number[];
  /** 拉桿目前下拉的距離（蓄力中為 power × 26，否則 0）。 */
  plunger: number;
}

export type PhysicsEvent =
  /** 撞到釘子且法向速度 > 120（原碼此時可能響一聲）。 */
  | { type: 'pin'; speed: number }
  | { type: 'bumper'; bumper: Bumper }
  | { type: 'pocket'; pocket: Pocket }
  | { type: 'slot'; index: number };

export type Emit = (event: PhysicsEvent) => void;

/** 與圓形碰撞；回傳撞進去的法向速度，沒撞到（或正在離開）回傳 false。 */
export function collideCircle(b: Ball, px: number, py: number, pr: number, e: number, random: Random): number | false {
  const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy), min = R_BALL + pr;
  if (d >= min || d === 0) return false;
  const nx = dx / d, ny = dy / d;
  b.x = px + nx * min;
  b.y = py + ny * min;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + e) * vn * nx;
    b.vy -= (1 + e) * vn * ny;
    b.vx += (random() - 0.5) * 60; // jitter so paths vary and balls never balance on a pin
    return -vn;
  }
  return false;
}

/** 推進一個子步。進洞或落格時設 b.done 並 emit。 */
export function step(b: Ball, dt: number, table: Table, random: Random, emit: Emit): void {
  b.vy += G * dt;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > MAX_SPEED) {
    b.vx *= MAX_SPEED / sp;
    b.vy *= MAX_SPEED / sp;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  // arch
  if (b.y < CY) {
    const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy), lim = RAD - R_BALL;
    if (d > lim) {
      const nx = dx / d, ny = dy / d;
      b.x = CX + nx * lim;
      b.y = CY + ny * lim;
      const vn = b.vx * nx + b.vy * ny;
      if (vn > 0) {
        b.vx -= 1.15 * vn * nx;
        b.vy -= 1.15 * vn * ny;
      }
      // left half of the arch has a springy rim: push the marble off it into the pins
      if (b.state === 'field' && b.x < CX - 40) {
        b.vx -= nx * 140;
        b.vy -= ny * 140;
      }
    }
  }

  if (b.state === 'lane') {
    if (b.y >= CY) {
      b.x = LANE_X;
      b.vx = 0;
    }
    const rest = LANE_REST + table.plunger;
    if (b.y >= rest && b.vy >= 0) {
      b.y = rest;
      b.vy = 0;
    }
    if (b.x < DIV_X - 4) b.state = 'field';
    return;
  }

  // field walls
  if (b.x < LEFT + R_BALL) {
    b.x = LEFT + R_BALL;
    b.vx = Math.abs(b.vx) * 0.7 + 20;
  }
  if (b.y > CY - 60 && b.x > DIV_X - R_BALL) {
    b.x = DIV_X - R_BALL;
    b.vx = -Math.abs(b.vx) * 0.7 - 20;
  }

  for (const p of table.pins) {
    const hit = collideCircle(b, p.x, p.y, p.r, 0.68, random);
    if (hit && hit > 120) emit({ type: 'pin', speed: hit });
  }

  for (const q of table.bumpers) {
    const dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy), min = R_BALL + q.r;
    if (d < min && d > 0) {
      const nx = dx / d, ny = dy / d;
      b.x = q.x + nx * min;
      b.y = q.y + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= 2 * vn * nx;
        b.vy -= 2 * vn * ny;
        b.vx += nx * 160; // extra kick
        b.vy += ny * 160;
        q.flash = 0.15;
        emit({ type: 'bumper', bumper: q });
      }
    }
  }

  if (b.y > SLOT_TOP) {
    for (const x of table.dividers) {
      if (Math.abs(b.x - x) < R_BALL + 1.5) {
        const s = b.x < x ? -1 : 1;
        b.x = x + s * (R_BALL + 1.5);
        b.vx = s * Math.abs(b.vx) * 0.4;
      }
    }
  }

  for (const p of POCKETS) {
    if (Math.hypot(b.x - p.x, b.y - p.y) < p.r - 5 && b.vy > 0) {
      b.done = true;
      emit({ type: 'pocket', pocket: p });
      return;
    }
  }

  if (b.y > BOTTOM - R_BALL) {
    const i = Math.max(0, Math.min(SLOT_VALUES.length - 1, Math.floor((b.x - LEFT) / SLOT_W)));
    b.done = true;
    emit({ type: 'slot', index: i });
    return;
  }

  // stuck guard
  if (Math.hypot(b.vx, b.vy) < 8) {
    b.still += dt;
    if (b.still > 1.2) {
      b.vy -= 220;
      b.vx += (random() < 0.5 ? -1 : 1) * (120 + random() * 160);
      b.still = 0;
    }
  } else b.still = 0;
}
