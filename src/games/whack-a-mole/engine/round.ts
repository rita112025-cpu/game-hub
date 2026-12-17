// 一局的狀態。搬移自 garden-whack-a-mole index.html：setScore（L295）、hide（L308–L314）、spawn（L334–L354）、
// whack（L356–L390）、start（L410–L416）、倒數（L417–L422）、end（L425–L433）。
// 不碰 DOM、計時器與音效；時間與亂數由呼叫端傳入，呼叫端依回傳值更新畫面、排程與出聲。
import {
  BOMB_PENALTY, CLOCK_BONUS_SECONDS, GAME_SECONDS, gainFor, gapFor, HELMET_HP, HOLE_COUNT, isScoring, pickKind,
  progressAt, stayFor, type Kind, type Random, type ScoringKind,
} from './rules';

export interface Hole {
  kind: Kind | null;
  hp: number;
  whacked: boolean;
}

export interface Round {
  holes: Hole[];
  score: number;
  timeLeft: number;
  combo: number;
  running: boolean;
  startedAt: number;
  best: number;
}

export function createRound(best: number): Round {
  return {
    holes: Array.from({ length: HOLE_COUNT }, () => ({ kind: null, hp: 1, whacked: false })),
    score: 0,
    timeLeft: GAME_SECONDS,
    combo: 0,
    running: false,
    startedAt: 0,
    best,
  };
}

/** 舊紀錄字串轉數字（原碼 parseInt(... || '0', 10) || 0）。 */
export function parseBest(raw: string | null): number {
  return parseInt(raw || '0', 10) || 0;
}

const setScore = (r: Round, v: number): void => {
  r.score = Math.max(0, v);
};

/** 收起一個洞；會計分的角色沒被打到就逃走時斷連擊（炸彈、鬧鐘不算）。 */
export function hideHole(r: Round, i: number): void {
  const h = r.holes[i];
  if (h.kind && isScoring(h.kind) && !h.whacked) r.combo = 0;
  h.kind = null;
  h.whacked = false;
}

export function startRound(r: Round, now: number): void {
  r.holes.forEach((_, i) => hideHole(r, i));
  setScore(r, 0);
  r.combo = 0;
  r.timeLeft = GAME_SECONDS;
  r.running = true;
  r.startedAt = now;
}

export interface Spawned {
  index: number;
  kind: Kind;
  stay: number;
}

export interface SpawnResult {
  /** 沒有空洞時為 null。 */
  spawned: Spawned | null;
  /** 下一次冒出前的間隔。 */
  gap: number;
}

/** 冒出一隻。亂數取用順序同原碼：選洞 → 角色 → 間隔。回合沒在進行時回傳 null。 */
export function spawn(r: Round, now: number, random: Random): SpawnResult | null {
  if (!r.running) return null;
  const p = progressAt(now - r.startedAt);
  const free = r.holes.map((h, i) => (h.kind ? -1 : i)).filter((i) => i >= 0);
  let spawned: Spawned | null = null;
  if (free.length) {
    const index = free[Math.floor(random() * free.length)];
    const h = r.holes[index];
    h.kind = pickKind(p, random);
    h.hp = h.kind === 'helmet' ? HELMET_HP : 1;
    h.whacked = false;
    spawned = { index, kind: h.kind, stay: stayFor(h.kind, p) };
  }
  return { spawned, gap: gapFor(p, random) };
}

export type WhackResult =
  | { type: 'ignored' }
  /** 頭盔還沒破：叮一聲，不計分、不影響連擊。 */
  | { type: 'dent' }
  | { type: 'clock'; timeLeft: number }
  | { type: 'bomb' }
  | { type: 'score'; kind: ScoringKind; gain: number; combo: number };

export function whack(r: Round, i: number): WhackResult {
  const h = r.holes[i];
  if (!r.running || !h || !h.kind || h.whacked) return { type: 'ignored' };
  if (h.kind === 'helmet' && h.hp > 1) {
    h.hp--;
    return { type: 'dent' };
  }
  h.whacked = true;
  if (h.kind === 'clock') {
    r.timeLeft += CLOCK_BONUS_SECONDS;
    return { type: 'clock', timeLeft: r.timeLeft };
  }
  if (h.kind === 'bomb') {
    r.combo = 0;
    setScore(r, r.score - BOMB_PENALTY);
    return { type: 'bomb' };
  }
  r.combo++;
  const gain = gainFor(h.kind, r.combo);
  setScore(r, r.score + gain);
  return { type: 'score', kind: h.kind, gain, combo: r.combo };
}

/** 打中後延遲清空洞（原碼 180 ms 的 setTimeout；不經過 hide，所以不影響連擊）。 */
export function clearWhacked(r: Round, i: number): void {
  r.holes[i].kind = null;
}

/** 每秒倒數；回傳是否該結束。 */
export function tick(r: Round): boolean {
  r.timeLeft--;
  return r.timeLeft <= 0;
}

export interface EndResult {
  score: number;
  best: number;
  isBest: boolean;
}

/** 結束回合：收起所有洞（不斷連擊），分數高於最高分才更新。 */
export function endRound(r: Round): EndResult {
  r.running = false;
  r.holes.forEach((h, i) => {
    h.whacked = true;
    hideHole(r, i);
  });
  const isBest = r.score > r.best;
  if (isBest) r.best = r.score;
  return { score: r.score, best: r.best, isBest };
}
