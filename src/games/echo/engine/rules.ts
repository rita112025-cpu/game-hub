// 關卡規則與常數。逐字搬移自 echo index.html L99–L102、L105。

/** 脈衝擴散時間（毫秒）。 */
export const WAVE_MS = 800;
/** 牆被照亮後淡出的時間（毫秒）。 */
export const FADE_MS = 2000;
/** 脈衝最大半徑（格）。 */
export const WAVE_R = 3.5;
/** 脈衝用完到判定失敗的延遲（原碼 WAVE_MS+100）。 */
export const FAIL_DELAY_MS = WAVE_MS + 100;

/** 脈衝預算：最短路徑長的一半（無條件進位）再加 4。 */
export function pulseBudget(L: number): number {
  return Math.ceil(L / 2) + 4;
}

/** 剩餘脈衝比例 ≥ 0.5 得 3 星、≥ 0.25 得 2 星，否則 1 星。 */
export function starsFor(rem: number, total: number): number {
  const r = rem / total;
  return r >= 0.5 ? 3 : r >= 0.25 ? 2 : 1;
}

/** 迷宮邊長：從 6 開始每 3 關加 1，上限 14。 */
export function levelSize(l: number): number {
  return Math.min(14, 6 + Math.floor((l - 1) / 3));
}

export function levelSeed(l: number): number {
  return l * 7919 + 17;
}
