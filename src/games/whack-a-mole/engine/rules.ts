// 規則數值與公式。搬移自 garden-whack-a-mole index.html：
// GAME_SECONDS（L242）、POINTS（L306）、progress（L316–L318）、pickKind（L321–L332）、
// 停留與間隔公式（L348–L352）、whack 的數值（L358–L389）、start 的開局延遲與倒數（L416–L420）、popText（L302）。

export type Random = () => number;

export type Kind = 'mole' | 'gold' | 'helmet' | 'ninja' | 'clock' | 'bomb';
/** 會計分的角色（逃走時斷連擊）。 */
export type ScoringKind = 'mole' | 'gold' | 'helmet' | 'ninja';

export const GAME_SECONDS = 30;
export const HOLE_COUNT = 9;
export const POINTS: Readonly<Record<ScoringKind, number>> = { mole: 10, gold: 30, helmet: 25, ninja: 50 };
export const BOMB_PENALTY = 20;
export const CLOCK_BONUS_SECONDS = 3;
export const HELMET_HP = 2;
/** 連擊達到此數起得分加倍。 */
export const COMBO_DOUBLE_AT = 3;
/** 剩餘秒數 ≤ 此值時時間變紅並滴答。 */
export const LOW_TIME = 5;

export const FIRST_SPAWN_MS = 400;
export const TICK_MS = 1000;
/** 打中後多久把洞清空。 */
export const HIT_CLEAR_MS = 180;
/** 彈出文字停留時間。 */
export const POP_MS = 650;

export function isScoring(kind: Kind): kind is ScoringKind {
  return kind in POINTS;
}

/** 回合進度 0 → 1。 */
export function progressAt(elapsedMs: number): number {
  return Math.min(1, elapsedMs / (GAME_SECONDS * 1000));
}

/** 依進度抽角色；炸彈與忍者越後面越常見。只取一次亂數。 */
export function pickKind(p: number, random: Random): Kind {
  const table: Array<[Kind, number]> = [
    ['gold', 0.1],
    ['helmet', 0.12],
    ['ninja', p > 0.2 ? 0.06 : 0],
    ['clock', 0.05],
    ['bomb', 0.08 + p * 0.1],
  ];
  let r = random();
  for (const [kind, w] of table) {
    if (r < w) return kind;
    r -= w;
  }
  return 'mole';
}

const BASE_STAY: Partial<Record<Kind, number>> = { gold: 650, ninja: 480, helmet: 1400, clock: 900 };

/** 角色停留時間（毫秒），最短 320。 */
export function stayFor(kind: Kind, p: number): number {
  const baseStay = BASE_STAY[kind] || 1100;
  return Math.max(320, baseStay - p * 450);
}

/** 下一次冒出的間隔（毫秒）。只取一次亂數。 */
export function gapFor(p: number, random: Random): number {
  return 820 - p * 480 + random() * 200;
}

/** 連擊數對應的得分。 */
export function gainFor(kind: ScoringKind, combo: number): number {
  const base = POINTS[kind];
  return combo >= COMBO_DOUBLE_AT ? base * 2 : base;
}
