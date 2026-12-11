// 進度存檔。搬移自 bingo-game index.html L336–L356（讀取與版本遷移）與 L531–L532（過關更新）。

/** 舊 repo 的 localStorage 鍵，hub 首次載入時搬到 game-hub:bingo:progress。 */
export const LEGACY_SAVE_KEY = 'bingo-progress-v1';
export const SAVE_KEY = 'progress';
export const SAVE_VERSION = 3;

/**
 * 「全滿王」一直是最後一關，關卡增加後位置會變。
 * 存檔版本 v1＝8 關（第 8 關）、v2＝16 關（第 16 關）、v3＝24 關（第 24 關）。
 */
const FULL_IDX_BY_VERSION: Readonly<Record<number, number>> = { 1: 7, 2: 15 };

export interface BingoSave {
  v: number;
  /** 已解鎖到第幾關（1 起算）。 */
  unlocked: number;
  /** 關卡索引 → 最佳星數。JSON 往返後鍵為字串。 */
  best: Record<string, number>;
}

export interface LoadedSave {
  save: BingoSave;
  /** 版本有變動，呼叫端應寫回。 */
  upgraded: boolean;
}

export const defaultSave = (): BingoSave => ({ v: SAVE_VERSION, unlocked: 1, best: {} });

interface RawSave {
  v?: unknown;
  unlocked?: unknown;
  best?: unknown;
}

const isObject = (x: unknown): x is RawSave => typeof x === 'object' && x !== null;

/** raw 為 JSON.parse 後的值（不存在時為 null）。行為同原碼：只要有舊存檔且版本不同就升級。 */
export function loadSave(raw: unknown, levelCount: number): LoadedSave {
  let save = defaultSave();
  const s = isObject(raw) ? raw : null;
  if (s && typeof s.unlocked === 'number') {
    const best = isObject(s.best) ? { ...(s.best as Record<string, number>) } : {};
    save = { v: s.v as number, unlocked: s.unlocked, best };
  }
  if (!s || s.v === SAVE_VERSION) return { save, upgraded: false };

  // 同原碼 FULL_IDX_BY_VERSION[s.v || 1]：以字串鍵查表
  const from = (FULL_IDX_BY_VERSION as Readonly<Record<string, number>>)[String(s.v || 1)];
  const last = levelCount - 1;
  if (from !== undefined && from !== last && save.best[from]) {
    save.best[last] = save.best[from];
    delete save.best[from];
  }
  save.v = SAVE_VERSION;
  return { save, upgraded: true };
}

/** 過關後更新最佳星數與解鎖進度（就地修改）。 */
export function recordClear(save: BingoSave, levelIdx: number, stars: number, levelCount: number): void {
  save.best[levelIdx] = Math.max(save.best[levelIdx] || 0, stars);
  save.unlocked = Math.max(save.unlocked, Math.min(levelIdx + 2, levelCount));
}

/** 進入遊戲時從最新解鎖的關卡開始。 */
export function startLevelIndex(save: BingoSave, levelCount: number): number {
  return Math.min(save.unlocked, levelCount) - 1;
}

export function totalStars(save: BingoSave): number {
  return Object.values(save.best).reduce((sum, s) => sum + (Number(s) || 0), 0);
}
