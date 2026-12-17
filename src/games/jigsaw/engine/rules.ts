// 規則常數與小工具。搬移自 jigsaw-puzzle index.html L122、L128、L130、L304、L320、L350、L381、L433。

export type Random = () => number;

/** 難度：[欄, 列]，即 12／24／48／96 片。 */
export const LEVELS: ReadonlyArray<readonly [cols: number, rows: number]> = [
  [4, 3],
  [6, 4],
  [8, 6],
  [12, 8],
];
/** 開局難度（原碼 S.cols=6、S.rows=4）。 */
export const DEFAULT_COLS = 6;
export const DEFAULT_ROWS = 4;

/** 放下時與正確格位相差小於此值（x、y 各自，以格為單位）即歸位。 */
export const SNAP_TOLERANCE = 0.3;
/** 計時顯示的更新間隔。 */
export const STATS_INTERVAL_MS = 500;
/** 拼完後延遲多久顯示完成畫面。 */
export const FINISH_DELAY_MS = 450;
/** 歸位閃光持續時間。 */
export const FLASH_MS = 500;
/** 桌面尺寸變動後延遲重新排版。 */
export const RELAYOUT_DEBOUNCE_MS = 60;

/** 種子亂數（原碼 rng），供內建圖片與絨布紋理使用，同種子同結果。 */
export function seededRandom(seed: number): Random {
  return function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 毫秒 → mm:ss（無條件捨去到秒）。 */
export function fmt(ms: number): string {
  const t = Math.floor(ms / 1000);
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}
