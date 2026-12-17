// 規則數值。搬移自 night-market-marbles index.html：畫面尺寸（L162）、幾何與物理（L182–L188）、
// 連擊／好運／金珠（L191–L194）、洞口（L196–L200）、彈墊（L203–L206）、連擊倍率（L313）、
// 蓄力（L697）、拉桿位移（L368、L598）、發射速度（L743）、排名（L761–L767）、俏皮話（L275）。

export type Random = () => number;

/** 機台座標系（畫布邏輯尺寸）。 */
export const W = 360;
export const H = 620;

export const G = 900;
export const R_BALL = 6.5;
/** 每幀物理子步數。 */
export const SUBSTEPS = 10;
/** 每幀 dt 上限（秒）。 */
export const MAX_DT = 0.033;
/** 彈珠速度上限。 */
export const MAX_SPEED = 1400;

export const CX = 180;
export const CY = 190;
export const RAD = 168;
export const LEFT = 12;
export const DIV_X = 316;
export const DIV_W = 5;
export const LANE_X = 334;
export const LANE_REST = 588;
export const SLOT_TOP = 532;
export const BOTTOM = 604;
export const SLOT_VALUES: readonly number[] = [50, 10, 20, 100, 20, 10, 50];
export const SLOT_W = (DIV_X - LEFT) / SLOT_VALUES.length;

export const COMBO_WINDOW = 5;
export const COMBO_MAX = 5;
export const FEVER_TIME = 8;
export const GOLD_CHANCE = 0.12;
export const GOLD_MULT = 3;
export const FEVER_MULT = 2;
export const BALLS_PER_GAME = 10;
export const JACKPOT_BONUS_BALLS = 2;

/** 蓄力速度（每秒）。 */
export const CHARGE_RATE = 0.9;
/** 蓄滿時拉桿下拉的距離。 */
export const PLUNGER_TRAVEL = 26;

export interface Pocket {
  readonly x: number;
  readonly y: number;
  readonly v: number;
  readonly r: number;
}

export const POCKETS: readonly Pocket[] = [
  { x: 168, y: 262, v: 500, r: 10 },
  { x: 84, y: 380, v: 200, r: 10 },
  { x: 252, y: 380, v: 200, r: 10 },
];

export interface Circle {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** 圓形彈墊：把彈珠踢得比進來時更快。 */
export const BUMPERS: readonly Circle[] = [
  { x: 118, y: 300, r: 10 }, { x: 218, y: 300, r: 10 },
  { x: 168, y: 440, r: 10 }, { x: 60, y: 470, r: 9 }, { x: 276, y: 470, r: 9 },
];

/** 連擊倍率：連擊 2 起 ×2、4 起 ×3，最高 ×5。 */
export function comboMult(combo: number): number {
  return Math.min(COMBO_MAX, 1 + Math.floor(combo / 2));
}

/** 放開拉桿時的發射速度（向上）。 */
export function launchSpeed(power: number): number {
  return 520 + power * 820;
}

export function rankFor(s: number): string {
  if (s >= 12000) return '夜市彈珠之神｜老闆直接把台子收起來';
  if (s >= 6000) return '彈珠殺手｜老闆開始冒冷汗';
  if (s >= 2500) return '熟客等級｜老闆多送你一顆';
  if (s >= 900) return '手氣不錯｜再來一局吧';
  return '夜市新手｜老闆笑而不語';
}

export const QUIPS: readonly string[] = ['哎呀，差一點！', '這格…也不錯啦', '老闆娘笑了', '再一顆試試', '手氣還沒熱喔', '老闆默默擦桌子'];
