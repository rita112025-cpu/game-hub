// 一局的狀態與操作。搬移自 echo index.html：buildSegs（L123–L134）、startLevel（L136–L147）、
// win／fail／checkEmpty（L176–L196）、firePulse／bump／move（L198–L219）、frame 內的脈衝照牆（L237–L243）。
// 時間一律由呼叫端傳入（原碼用 performance.now()）；計時器由呼叫端負責（見 FAIL_DELAY_MS）。
import { canMove, DIRS, genMaze, shortestPath, type Dir, type Maze } from './maze';
import { levelSeed, levelSize, pulseBudget, WAVE_MS, WAVE_R } from './rules';

export interface Seg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  mx: number;
  my: number;
  /** 最後一次被照亮的時間。 */
  litAt: number;
}

export interface Wave {
  t0: number;
  x: number;
  y: number;
}

/** ending：脈衝剛用完、等待判定失敗。 */
export type Status = 'play' | 'ending' | 'win' | 'fail';

export interface EchoState {
  level: number;
  seed: number;
  maze: Maze;
  n: number;
  px: number;
  py: number;
  total: number;
  pulses: number;
  segs: Seg[];
  waves: Wave[];
  status: Status;
  shake: number;
  /** 失敗後揭露整張迷宮。 */
  reveal: boolean;
}

export function buildSegs(m: Maze): Seg[] {
  const n = m.n,
    segs: Seg[] = [];
  function add(x1: number, y1: number, x2: number, y2: number): void {
    segs.push({ x1: x1, y1: y1, x2: x2, y2: y2, mx: (x1 + x2) / 2, my: (y1 + y2) / 2, litAt: -1e9 });
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const c = m.cells[y * n + x];
      if (c & 1) add(x, y, x + 1, y);
      if (c & 8) add(x, y, x, y + 1);
      if (y === n - 1 && c & 4) add(x, y + 1, x + 1, y + 1);
      if (x === n - 1 && c & 2) add(x + 1, y, x + 1, y + 1);
    }
  return segs;
}

/** 開一局；seed 省略時用該關預設種子。 */
export function createState(level: number, seed?: number | null): EchoState {
  level = Math.max(1, level | 0);
  const n = levelSize(level);
  const sd = seed == null ? levelSeed(level) : seed;
  const maze = genMaze(n, sd);
  const total = pulseBudget(shortestPath(maze));
  return {
    level: level,
    seed: sd,
    maze: maze,
    n: n,
    px: 0,
    py: 0,
    total: total,
    pulses: total,
    segs: buildSegs(maze),
    waves: [],
    status: 'play',
    shake: 0,
    reveal: false,
  };
}

/** 脈衝用完時進入 ending；回傳是否剛進入（呼叫端要在 FAIL_DELAY_MS 後呼叫 fail）。 */
function checkEmpty(s: EchoState): boolean {
  if (s.pulses <= 0 && s.status === 'play') {
    s.status = 'ending';
    return true;
  }
  return false;
}

export interface PulseResult {
  fired: boolean;
  ending: boolean;
}

export function firePulse(s: EchoState, now: number): PulseResult {
  if (s.status !== 'play' || s.pulses <= 0) return { fired: false, ending: false };
  s.pulses--;
  s.waves.push({ t0: now, x: s.px + 0.5, y: s.py + 0.5 });
  return { fired: true, ending: checkEmpty(s) };
}

export interface MoveResult {
  /** ignored：不在遊戲中；bump：撞牆（扣一次脈衝並照亮附近的牆）。 */
  result: 'ignored' | 'moved' | 'win' | 'bump';
  ending: boolean;
}

function bump(s: EchoState, now: number): boolean {
  s.shake = 1;
  const cx = s.px + 0.5,
    cy = s.py + 0.5;
  for (const g of s.segs) if (Math.hypot(g.mx - cx, g.my - cy) < 0.75) g.litAt = now;
  s.pulses--;
  return checkEmpty(s);
}

export function move(s: EchoState, dir: Dir, now: number): MoveResult {
  if (s.status !== 'play') return { result: 'ignored', ending: false };
  if (canMove(s.maze, s.px, s.py, dir)) {
    s.px += DIRS[dir].dx;
    s.py += DIRS[dir].dy;
    if (s.px === s.n - 1 && s.py === s.n - 1) {
      s.status = 'win';
      return { result: 'win', ending: false };
    }
    return { result: 'moved', ending: false };
  }
  return { result: 'bump', ending: bump(s, now) };
}

export function fail(s: EchoState): void {
  s.status = 'fail';
  s.reveal = true;
}

/** 推進脈衝：移除已擴散完的，並照亮半徑內尚未被這一波照到的牆。 */
export function updateWaves(s: EchoState, now: number): void {
  for (let i = s.waves.length - 1; i >= 0; i--) {
    const w = s.waves[i],
      p = (now - w.t0) / WAVE_MS;
    if (p >= 1) {
      s.waves.splice(i, 1);
      continue;
    }
    const r = p * WAVE_R;
    for (const g of s.segs) {
      if (g.litAt < w.t0 && Math.hypot(g.mx - w.x, g.my - w.y) <= r) g.litAt = now;
    }
  }
}
