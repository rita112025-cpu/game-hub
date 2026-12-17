// 進度存檔。搬移自 echo index.html loadProgress／win 的存檔部分（L111–L119、L179–L181）。

/** 舊 repo 的 localStorage key。 */
export const LEGACY_SAVE_KEY = 'echoMaze.v1';
/** hub 命名空間內的 key（實際為 game-hub:echo:progress）。 */
export const SAVE_KEY = 'progress';

export interface EchoSave {
  /** 已解鎖的最高關（1 起算）。 */
  unlocked: number;
  /** 各關最佳星數，key 為關卡編號（1 起算）。 */
  best: Record<string, number>;
}

export function defaultSave(): EchoSave {
  return { unlocked: 1, best: {} };
}

/** 檢查規則同原碼：unlocked 是數字且 best 是物件才採用，否則用預設存檔。 */
export function loadSave(raw: unknown): EchoSave {
  if (raw && typeof raw === 'object') {
    const o = raw as { unlocked?: unknown; best?: unknown };
    if (typeof o.unlocked === 'number' && o.best && typeof o.best === 'object') {
      return { unlocked: o.unlocked, best: { ...(o.best as Record<string, number>) } };
    }
  }
  return defaultSave();
}

/** 過關：最佳星數取高者，解鎖下一關。 */
export function recordWin(save: EchoSave, level: number, stars: number): void {
  if (!save.best[level] || save.best[level] < stars) save.best[level] = stars;
  if (save.unlocked < level + 1) save.unlocked = level + 1;
}

export function totalStars(save: EchoSave): number {
  return Object.values(save.best).reduce((sum, s) => sum + (Number(s) || 0), 0);
}
