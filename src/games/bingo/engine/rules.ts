// 搬移自 bingo-game index.html L290–L293、L386–L387、L392–L400、L521–L525。
// 唯一改動：亂數改由參數注入（預設行為等同 Math.random）。

export type Rng = () => number;

export const LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;
export type Letter = (typeof LETTERS)[number];

export const RANGES: Readonly<Record<Letter, readonly [number, number]>> = {
  B: [1, 15],
  I: [16, 30],
  N: [31, 45],
  G: [46, 60],
  O: [61, 75],
};

export const LETTER_OF = (n: number): Letter => (n <= 15 ? 'B' : n <= 30 ? 'I' : n <= 45 ? 'N' : n <= 60 ? 'G' : 'O');

/** 每次抽號有 10% 機率是金球，送 1 顆萬用星。 */
export const GOLDEN_CHANCE = 0.1;

/** 中央 FREE 格。 */
export const FREE_CELL = 12;
export const CELL_COUNT = 25;
export const MAX_BALL = 75;

export interface Line {
  readonly id: string;
  readonly idx: readonly number[];
}

export function allLines(): Line[] {
  const lines: Line[] = [];
  for (let r = 0; r < 5; r++) lines.push({ id: 'r' + r, idx: Array.from({ length: 5 }, (_, c) => r * 5 + c) });
  for (let c = 0; c < 5; c++) lines.push({ id: 'c' + c, idx: Array.from({ length: 5 }, (_, r) => r * 5 + c) });
  lines.push({ id: 'd1', idx: [0, 6, 12, 18, 24] });
  lines.push({ id: 'd2', idx: [4, 8, 12, 16, 20] });
  return lines;
}

export const LINES: readonly Line[] = allLines();

export function range(lo: number, hi: number): number[] {
  const a: number[] = [];
  for (let i = lo; i <= hi; i++) a.push(i);
  return a;
}

/** Fisher–Yates，就地打亂並回傳同一個陣列。 */
export function shuffle<T>(a: T[], rng: Rng): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick<T>(arr: readonly T[], rng: Rng): T {
  return arr[Math.floor(rng() * arr.length)];
}

/** 過關星數：剩 15 次以上 3 星、剩 7 次以上 2 星，否則 1 星。 */
export function starsFor(used: number, limit: number): 1 | 2 | 3 {
  if (used <= limit - 15) return 3;
  if (used <= limit - 7) return 2;
  return 1;
}
