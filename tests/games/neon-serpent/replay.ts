// 固定亂數的自動對局：貪心追最近的食物、避開下一步會撞的格子。
// 同一份程式分別驅動原 repo 的 engine 與搬移後的 engine，比對逐步結果（參考值由原碼算出）。
import type { Direction, GameEvent, GameState, Position } from '../../../src/games/neon-serpent/types';

type Rng = () => number;

export interface EngineApi {
  createGame(levelIndex: number, difficulty: GameState['difficulty'], rng?: Rng): GameState;
  startPlaying(state: GameState): GameState;
  retryLevel(state: GameState, rng?: Rng): GameState;
  queueDirection(state: GameState, dir: Direction): { state: GameState; accepted: boolean };
  step(state: GameState, rng?: Rng): { state: GameState; events: GameEvent[] };
  getTickInterval(state: GameState): number;
}

export interface ReplaySummary {
  status: GameState['status'];
  ticks: number;
  score: number;
  lives: number;
  applesEaten: number;
  length: number;
  head: Position;
  intervalSum: number;
  events: string;
}

const DIRS: Direction[] = ['UP', 'RIGHT', 'DOWN', 'LEFT'];
const VEC: Record<Direction, Position> = { UP: { x: 0, y: -1 }, DOWN: { x: 0, y: 1 }, LEFT: { x: -1, y: 0 }, RIGHT: { x: 1, y: 0 } };
const BACK: Record<Direction, Direction> = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };

function nextCell(s: GameState, dir: Direction): Position | null {
  const { level } = s;
  let p = { x: s.snake[0].x + VEC[dir].x, y: s.snake[0].y + VEC[dir].y };
  if (level.wrap) p = { x: (p.x + level.width) % level.width, y: (p.y + level.height) % level.height };
  else if (p.x < 0 || p.y < 0 || p.x >= level.width || p.y >= level.height) return null;
  const exit = level.portalExits.get(`${p.x},${p.y}`);
  return exit ?? p;
}

function isSafe(s: GameState, p: Position): boolean {
  const key = `${p.x},${p.y}`;
  if (s.level.wallKeys.has(key)) return false;
  if (s.movers.some((m) => Math.abs(m.pos.x - p.x) + Math.abs(m.pos.y - p.y) <= 1)) return false;
  return !s.snake.slice(0, -1).some((c) => c.x === p.x && c.y === p.y);
}

function chooseTurn(s: GameState, noise: Rng): Direction {
  const target = s.special && noise() < 0.5 ? s.special.pos : s.apple.pos;
  const scored = DIRS.filter((d) => d !== BACK[s.direction])
    .map((d) => {
      const p = nextCell(s, d);
      const dist = p ? Math.abs(p.x - target.x) + Math.abs(p.y - target.y) : Infinity;
      return { d, ok: p !== null && isSafe(s, p), dist };
    })
    .sort((a, b) => Number(b.ok) - Number(a.ok) || a.dist - b.dist);
  // 偶爾走次佳方向，讓蛇也會撞牆、撞自己
  return noise() < 0.08 && scored[1] ? scored[1].d : scored[0].d;
}

export function replay(api: EngineApi, rng: Rng, noise: Rng, levelIndex: number, difficulty: GameState['difficulty'], maxTicks: number): ReplaySummary {
  let s = api.startPlaying(api.createGame(levelIndex, difficulty, rng));
  const events: string[] = [];
  let ticks = 0;
  let intervalSum = 0;
  while (ticks < maxTicks) {
    if (s.status === 'lifeLost') s = api.retryLevel(s, rng);
    if (s.status !== 'playing') break;
    s = api.queueDirection(s, chooseTurn(s, noise)).state;
    intervalSum += api.getTickInterval(s);
    const r = api.step(s, rng);
    s = r.state;
    ticks++;
    for (const e of r.events) {
      events.push(e.type === 'eat' ? `eat:${e.food}:${e.combo}:${e.points}` : e.type === 'specialSpawned' ? `spawn:${e.food}` : e.type === 'levelComplete' ? `clear:${e.bonus}` : e.type);
    }
  }
  return {
    status: s.status,
    ticks,
    score: s.score,
    lives: s.lives,
    applesEaten: s.applesEaten,
    length: s.snake.length,
    head: s.snake[0],
    intervalSum,
    events: events.join(' '),
  };
}
