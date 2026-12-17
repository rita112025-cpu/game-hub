// 各難度最佳紀錄。搬移自 jigsaw-puzzle index.html bestKey／finish／updateStats（L311–L317）。
// 原碼存的是毫秒（Math.round(elapsed)），以少者為佳。
import { fmt, LEVELS } from './rules';

/** 舊 repo 的 localStorage key。 */
export function legacyBestKey(cols: number, rows: number): string {
  return 'jigsaw-best-' + cols + 'x' + rows;
}

/** hub 命名空間內的 key（實際為 game-hub:jigsaw:best-<cols>x<rows>）。 */
export function bestKey(cols: number, rows: number): string {
  return 'best-' + cols + 'x' + rows;
}

/** 舊紀錄轉數字；沒有或不是數字視為 0（原碼 +store(...)||0）。 */
export function parseBest(raw: string | null): number {
  return +(raw ?? '') || 0;
}

/** 沒有舊紀錄或這次比較快才算新紀錄。 */
export function isNewBest(prev: number, elapsed: number): boolean {
  return !prev || elapsed < prev;
}

/** 「本難度最佳」顯示（原碼 b?fmt(+b):'—'）。 */
export function formatBest(raw: string | null): string {
  return raw ? fmt(+raw) : '—';
}

export interface HardestBest {
  cols: number;
  rows: number;
  ms: number;
}

/** 已完成的最難難度及其最佳紀錄；都沒完成回傳 null。 */
export function hardestBest(read: (cols: number, rows: number) => string | null): HardestBest | null {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    const [cols, rows] = LEVELS[i];
    const ms = parseBest(read(cols, rows));
    if (ms > 0) return { cols, rows, ms };
  }
  return null;
}
