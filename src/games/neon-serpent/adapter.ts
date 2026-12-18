// neon-serpent 對 hub 的接線（DECISIONS D-02：保留 React，掛載點隔離）。
// React 與 Tailwind 樣式都在 views/mount.tsx 這個動態載入的 chunk 內；adapter 本身不載入 React，
// 所以選單首頁讀進度時不會載入 React。
import type { AdapterDeps, GameAdapter, GameProgress } from '../../app/types';
import type { NeonMount } from './views/mount';
import { LEGACY_KEYS, STORAGE_KEYS } from './views/storage';

export const NEON_ID = 'neon-serpent';

/** 關卡數（= LEVELS.length，測試釘住）。不 import 關卡資料，讓選單首頁的程式碼保持精簡。 */
export const LEVEL_COUNT = 8;

interface Running {
  root: HTMLElement;
  view: NeonMount;
}

export function createNeonSerpentAdapter({ storage }: AdapterDeps): GameAdapter {
  let running: Running | null = null;
  // 每次 mount 遞增；mount 等待動態載入期間若已 unmount，載入完成後不再掛上
  let generation = 0;

  // 舊 repo 的 6 個 key 各搬一次；之後一律讀寫 game-hub:neon-serpent:*
  const migrateLegacy = (): void => {
    for (const [oldKey, newKey] of LEGACY_KEYS) storage.migrate(oldKey, newKey);
  };

  const readInt = (key: string): number | null => {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  };

  return {
    id: NEON_ID,
    title: '貪吃蛇',
    accent: '#34d399',

    async mount(host, ctx) {
      migrateLegacy();
      const gen = ++generation;
      const root = host.ownerDocument.createElement('div');
      root.className = 'neon-root';
      root.dataset.testid = 'neon-serpent';
      host.append(root);
      try {
        const { mountNeonSerpent } = await import('./views/mount');
        if (gen !== generation) {
          root.remove();
          return;
        }
        running = { root, view: mountNeonSerpent(root, storage, ctx.audio) };
      } catch (err) {
        root.remove();
        throw err;
      }
    },

    unmount() {
      generation++;
      if (!running) return;
      const { root, view } = running;
      running = null;
      view.unmount();
      root.remove();
    },

    progress(): GameProgress {
      migrateLegacy();
      const best = readInt(STORAGE_KEYS.highScore);
      const unlocked = readInt(STORAGE_KEYS.unlockedLevel);
      const progress: GameProgress = {};
      if (unlocked !== null) {
        const reached = Math.min(LEVEL_COUNT, Math.max(1, Math.floor(unlocked) + 1));
        progress.levels = { reached, total: LEVEL_COUNT };
      }
      if (best !== null) progress.best = { value: best, unit: '分' };
      return progress;
    },
  };
}
