// 迷宮產生與移動判定。逐字搬移自 echo index.html L57–L98（<CORE> 區段），只補型別。

export type Rng = () => number;

export function mulberry32(a: number): Rng {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 方向：0=上 1=右 2=下 3=左。 */
export type Dir = 0 | 1 | 2 | 3;

export interface DirInfo {
  dx: number;
  dy: number;
  /** 該格該方向「有牆」的旗標。 */
  bit: number;
  /** 相鄰格對面方向的旗標。 */
  opp: number;
}

export const DIRS: readonly DirInfo[] = [
  { dx: 0, dy: -1, bit: 1, opp: 4 },
  { dx: 1, dy: 0, bit: 2, opp: 8 },
  { dx: 0, dy: 1, bit: 4, opp: 1 },
  { dx: -1, dy: 0, bit: 8, opp: 2 },
];

export interface Maze {
  n: number;
  seed: number;
  /** 每格四面牆的位元旗標，索引 y*n+x。 */
  cells: Uint8Array;
}

/** 以種子產生 n×n 迷宮（深度優先回溯），同種子同迷宮。 */
export function genMaze(n: number, seed: number): Maze {
  const rnd = mulberry32(seed >>> 0);
  const cells = new Uint8Array(n * n).fill(15);
  const vis = new Uint8Array(n * n);
  const stack = [0];
  vis[0] = 1;
  while (stack.length) {
    const c = stack[stack.length - 1],
      x = c % n,
      y = (c / n) | 0;
    const opts: number[] = [];
    for (let i = 0; i < 4; i++) {
      const nx = x + DIRS[i].dx,
        ny = y + DIRS[i].dy;
      if (nx >= 0 && ny >= 0 && nx < n && ny < n && !vis[ny * n + nx]) opts.push(i);
    }
    if (!opts.length) {
      stack.pop();
      continue;
    }
    const i = opts[Math.floor(rnd() * opts.length)],
      d = DIRS[i],
      nc = (y + d.dy) * n + (x + d.dx);
    cells[c] &= ~d.bit;
    cells[nc] &= ~d.opp;
    vis[nc] = 1;
    stack.push(nc);
  }
  return { n: n, seed: seed, cells: cells };
}

export function canMove(m: Maze, x: number, y: number, dir: Dir): boolean {
  const d = DIRS[dir],
    nx = x + d.dx,
    ny = y + d.dy;
  if (nx < 0 || ny < 0 || nx >= m.n || ny >= m.n) return false;
  return (m.cells[y * m.n + x] & d.bit) === 0;
}

/** 起點（左上）到出口（右下）的最短步數；走不到回傳 -1。 */
export function shortestPath(m: Maze): number {
  const n = m.n,
    goal = n * n - 1,
    dist = new Int32Array(n * n).fill(-1),
    q = [0];
  dist[0] = 0;
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    if (c === goal) return dist[c];
    const x = c % n,
      y = (c / n) | 0;
    for (let i = 0; i < 4; i++) {
      if (canMove(m, x, y, i as Dir)) {
        const nc = (y + DIRS[i].dy) * n + x + DIRS[i].dx;
        if (dist[nc] < 0) {
          dist[nc] = dist[c] + 1;
          q.push(nc);
        }
      }
    }
  }
  return -1;
}
