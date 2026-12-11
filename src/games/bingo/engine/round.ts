// 一局的狀態與規則。搬移自 bingo-game index.html：
// startLevel 發卡洗球（L424–L438）、draw 判定（L465–L472）、useWild（L488–L491）、
// completedLines／goalProgress／goalDone／hotCells（L401–L421）、afterChange 判定（L498–L519）。
import { LEVELS, type Level } from '../data/levels';
import {
  CELL_COUNT,
  FREE_CELL,
  GOLDEN_CHANCE,
  LETTERS,
  LINES,
  MAX_BALL,
  RANGES,
  range,
  shuffle,
  type Line,
  type Rng,
} from './rules';

export interface Round {
  readonly levelIdx: number;
  /** 25 格號碼，索引 = r*5+c；中央格的值不使用。 */
  readonly card: readonly number[];
  readonly marked: boolean[];
  /** 尚未抽出的球；從尾端 pop。 */
  readonly remaining: number[];
  readonly drawnBalls: number[];
  readonly hits: Set<number>;
  wild: number;
  combo: number;
  finished: boolean;
  /** 已宣告過「完成一條線」的線 id。 */
  readonly announced: Set<string>;
}

export interface GoalProgress {
  have: number;
  need: number;
  unit: '條' | '格';
}

export interface DrawResult {
  ball: number;
  golden: boolean;
  hit: boolean;
  /** 命中的格子索引，沒命中為 -1。 */
  idx: number;
}

export type Outcome = 'clear' | 'fail' | 'continue';

export interface Evaluation {
  /** 這次新完成、尚未宣告過的線（只在連線關卡）。 */
  freshLines: Line[];
  outcome: Outcome;
  /** 次數用完但還有萬用星：不判失敗，提示救援。 */
  wildRescue: boolean;
  /** 還在進行且有「只差一點」的格子。 */
  hot: boolean;
}

export const levelOf = (round: Round): Level => LEVELS[round.levelIdx];

export function createRound(levelIdx: number, rng: Rng): Round {
  if (!LEVELS[levelIdx]) throw new Error(`關卡不存在：${levelIdx}`);
  const card: number[] = [];
  for (let c = 0; c < 5; c++) {
    const [lo, hi] = RANGES[LETTERS[c]];
    const nums = shuffle(range(lo, hi), rng);
    for (let r = 0; r < 5; r++) card[r * 5 + c] = nums[r];
  }
  const marked = new Array<boolean>(CELL_COUNT).fill(false);
  marked[FREE_CELL] = true;
  return {
    levelIdx,
    card,
    marked,
    remaining: shuffle(range(1, MAX_BALL), rng),
    drawnBalls: [],
    hits: new Set(),
    wild: 0,
    combo: 0,
    finished: false,
    announced: new Set(),
  };
}

export const completedLines = (round: Round): Line[] => LINES.filter((l) => l.idx.every((i) => round.marked[i]));

export function goalProgress(round: Round): GoalProgress {
  const L = levelOf(round);
  if (L.type === 'lines') return { have: Math.min(completedLines(round).length, L.need), need: L.need, unit: '條' };
  return { have: L.cells.filter((i) => round.marked[i]).length, need: L.cells.length, unit: '格' };
}

export function goalDone(round: Round): boolean {
  const p = goalProgress(round);
  return p.have >= p.need;
}

/** 「只差一點」的格子：連線關卡＝只差 1 格的線；圖形關卡＝剩 2 格以內時的缺格。 */
export function hotCells(round: Round): Set<number> {
  const L = levelOf(round);
  const hot = new Set<number>();
  if (L.type === 'lines') {
    LINES.forEach((l) => {
      const miss = l.idx.filter((i) => !round.marked[i]);
      if (miss.length === 1) hot.add(miss[0]);
    });
  } else {
    const miss = L.cells.filter((i) => !round.marked[i]);
    if (miss.length <= 2) miss.forEach((i) => hot.add(i));
  }
  return hot;
}

export function canDraw(round: Round): boolean {
  return !round.finished && round.drawnBalls.length < levelOf(round).limit && round.remaining.length > 0;
}

/** 抽一顆球：先取球，再判定金球（順序同原碼）。呼叫前請先確認 canDraw。 */
export function drawBall(round: Round, rng: Rng): DrawResult {
  const ball = round.remaining.pop();
  if (ball === undefined) throw new Error('已經沒有球可抽');
  const golden = rng() < GOLDEN_CHANCE;
  round.drawnBalls.push(ball);
  const idx = round.card.indexOf(ball);
  const hit = idx !== -1;
  if (hit) {
    round.marked[idx] = true;
    round.hits.add(ball);
    round.combo++;
  } else {
    round.combo = 0;
  }
  if (golden) round.wild++;
  return { ball, golden, hit, idx };
}

/** 用萬用星圈一格；不能用時回傳 false。 */
export function useWild(round: Round, i: number): boolean {
  if (!round.wild || round.finished || round.marked[i]) return false;
  round.wild--;
  round.marked[i] = true;
  return true;
}

/** 每次圈格後的判定；會把新完成的線記入 announced。 */
export function evaluate(round: Round): Evaluation {
  const L = levelOf(round);
  const freshLines: Line[] = [];
  if (L.type === 'lines') {
    for (const l of completedLines(round)) {
      if (!round.announced.has(l.id)) {
        round.announced.add(l.id);
        freshLines.push(l);
      }
    }
  }
  if (goalDone(round)) return { freshLines, outcome: 'clear', wildRescue: false, hot: false };
  if (round.drawnBalls.length >= L.limit) {
    if (round.wild > 0) return { freshLines, outcome: 'continue', wildRescue: true, hot: false };
    return { freshLines, outcome: 'fail', wildRescue: false, hot: false };
  }
  return { freshLines, outcome: 'continue', wildRescue: false, hot: hotCells(round).size > 0 };
}
