// 一局的狀態。搬移自 night-market-marbles index.html：狀態（L230–L235）、laneBall／loadBall（L257–L272）、
// jackpot 的數值部分（L302–L303）、award 計分（L312–L317）、frame 的連擊／好運倒數與蓄力（L697、L701–L702）、
// press／release（L731–L745）、startGame／endGame（L768–L787）。不碰 DOM、畫布與音效。
import { buildPins, DIVIDERS } from './board';
import type { Ball, Bumper, Table } from './physics';
import {
  BALLS_PER_GAME, BUMPERS, CHARGE_RATE, COMBO_WINDOW, comboMult, FEVER_MULT, FEVER_TIME, GOLD_CHANCE, GOLD_MULT,
  JACKPOT_BONUS_BALLS, LANE_REST, LANE_X, launchSpeed, PLUNGER_TRAVEL, type Circle, type Random,
} from './rules';

export interface Round {
  balls: Ball[];
  score: number;
  left: number;
  best: number;
  playing: boolean;
  charging: boolean;
  power: number;
  combo: number;
  comboTimer: number;
  fever: number;
  goldSeen: boolean;
  pins: readonly Circle[];
  bumpers: Bumper[];
}

export function createRound(best: number): Round {
  return {
    balls: [],
    score: 0,
    left: BALLS_PER_GAME,
    best,
    playing: false,
    charging: false,
    power: 0,
    combo: 0,
    comboTimer: 0,
    fever: 0,
    goldSeen: false,
    pins: buildPins(),
    bumpers: BUMPERS.map((q) => ({ ...q, flash: 0 })),
  };
}

/** 舊紀錄字串轉數字（原碼 +raw || 0）。 */
export function parseBest(raw: string | null): number {
  return +(raw ?? '') || 0;
}

export function tableOf(r: Round): Table {
  return { pins: r.pins, bumpers: r.bumpers, dividers: DIVIDERS, plunger: r.charging ? r.power * PLUNGER_TRAVEL : 0 };
}

export function laneBall(r: Round): Ball | undefined {
  return r.balls.find((b) => b.state === 'lane');
}

export interface Loaded {
  gold: boolean;
  /** 前面都沒出金珠，最後一顆補成金珠。 */
  forced: boolean;
}

/** 裝填下一顆到發射道。亂數順序同原碼：金珠 → 顏色。沒有彈珠或道上已有彈珠時回傳 null。 */
export function loadBall(r: Round, random: Random): Loaded | null {
  if (r.left <= 0 || laneBall(r)) return null;
  r.left--;
  // one gold marble is guaranteed per round: if none showed up yet,
  // the last marble of the round turns gold as a "last hurrah"
  let gold = random() < GOLD_CHANCE;
  const forced = !gold && !r.goldSeen && r.left === 0;
  if (forced) gold = true;
  r.goldSeen = r.goldSeen || gold;
  r.balls.push({ x: LANE_X, y: LANE_REST, vx: 0, vy: 0, state: 'lane', still: 0, hue: random() * 360, gold, trail: [], done: false });
  return { gold, forced };
}

export interface Award {
  gain: number;
  /** 連擊倍率。 */
  cm: number;
}

/** 得分：連擊 +1 並重設 5 秒窗口；格子分數 × 連擊 × 好運 × 金珠。 */
export function award(r: Round, v: number, gold: boolean): Award {
  r.combo++;
  r.comboTimer = COMBO_WINDOW;
  const cm = comboMult(r.combo);
  const fm = r.fever > 0 ? FEVER_MULT : 1;
  const gm = gold ? GOLD_MULT : 1;
  const gain = v * cm * fm * gm;
  r.score += gain;
  return { gain, cm };
}

/** 中央杯：好運加倍 8 秒，再送 2 顆。 */
export function jackpot(r: Round): void {
  r.fever = FEVER_TIME;
  r.left += JACKPOT_BONUS_BALLS;
}

/** 每幀的倒數：蓄力、連擊窗口、好運時間（秒）。 */
export function tickRound(r: Round, dt: number): void {
  if (r.charging) r.power = Math.min(1, r.power + dt * CHARGE_RATE);
  if (r.comboTimer > 0) {
    r.comboTimer -= dt;
    if (r.comboTimer <= 0) r.combo = 0;
  }
  if (r.fever > 0) r.fever = Math.max(0, r.fever - dt);
}

/** 按下拉桿：要等彈珠停在拉桿上才開始蓄力。回傳是否開始蓄力。 */
export function press(r: Round): boolean {
  if (!r.playing) return false;
  const b = laneBall(r);
  if (!b || b.y < LANE_REST - 1) return false; // wait until the ball rests on the plunger
  r.charging = true;
  r.power = 0;
  return true;
}

/** 放開拉桿：發射道上的彈珠以 520 + power × 820 向上射出。回傳是否發射。 */
export function release(r: Round): boolean {
  if (!r.charging) return false;
  r.charging = false;
  const b = laneBall(r);
  if (b) b.vy = -launchSpeed(r.power);
  r.power = 0;
  return !!b;
}

export function startRound(r: Round): void {
  r.balls = [];
  r.score = 0;
  r.left = BALLS_PER_GAME;
  r.playing = true;
  r.combo = 0;
  r.comboTimer = 0;
  r.fever = 0;
  r.goldSeen = false;
}

/** 彈珠全部打完。 */
export function isOver(r: Round): boolean {
  return r.playing && r.left === 0 && r.balls.length === 0;
}

export interface EndResult {
  score: number;
  best: number;
  newBest: boolean;
}

/** 結束：分數高於最高分才更新；連擊與好運歸零。 */
export function endRound(r: Round): EndResult {
  r.playing = false;
  r.charging = false;
  r.power = 0;
  const newBest = r.score > r.best;
  if (newBest) r.best = r.score;
  r.combo = 0;
  r.comboTimer = 0;
  r.fever = 0;
  return { score: r.score, best: r.best, newBest };
}
