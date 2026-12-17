// jigsaw 對 hub 的接線：掛載畫面、計時範圍、存檔命名空間與舊紀錄遷移。原碼沒有音效與鍵盤操作。
import './views/jigsaw.css';
import { createTimerScope, type TimerScope } from '../../common/timer';
import type { AdapterDeps, GameAdapter, GameProgress } from '../../app/types';
import { LEVELS, type Random } from './engine/rules';
import { bestKey, hardestBest, legacyBestKey } from './engine/save';
import { createJigsawController, type JigsawController } from './views/controller';
import { buildJigsawDom } from './views/dom';

export const JIGSAW_ID = 'jigsaw';

interface Running {
  root: HTMLElement;
  controller: JigsawController;
  timers: TimerScope;
}

export interface JigsawOptions {
  /** 測試用：注入凹凸邊、洗牌與散放的亂數（內建圖片固定種子，不受影響）。 */
  random?: Random;
  /** 測試用：注入時間來源。 */
  now?: () => number;
}

export function createJigsawAdapter({ storage }: AdapterDeps, { random = Math.random, now }: JigsawOptions = {}): GameAdapter {
  let running: Running | null = null;

  // 舊 repo 四個難度的最佳紀錄各搬一次；之後一律讀寫 game-hub:jigsaw:best-<cols>x<rows>
  const migrateLegacy = (): void => {
    for (const [c, r] of LEVELS) storage.migrate(legacyBestKey(c, r), bestKey(c, r));
  };

  return {
    id: JIGSAW_ID,
    title: '拼圖桌',
    accent: '#df9f2b',

    async mount(host) {
      migrateLegacy();
      const doc = host.ownerDocument;
      const win = doc.defaultView;
      if (!win) throw new Error('jigsaw 需要在瀏覽器視窗中掛載');
      const { root, refs } = buildJigsawDom(doc);
      host.append(root);
      const timers = createTimerScope(win);
      let controller: JigsawController;
      try {
        controller = createJigsawController({ root, refs, storage, timers, win, random, now });
        controller.start();
      } catch (err) {
        timers.clearAll();
        root.remove();
        throw err;
      }
      running = { root, controller, timers };
    },

    unmount() {
      if (!running) return;
      const { root, controller, timers } = running;
      running = null;
      controller.dispose();
      timers.clearAll();
      root.remove();
    },

    progress(): GameProgress {
      migrateLegacy();
      const best = hardestBest((c, r) => storage.getItem(bestKey(c, r)));
      if (!best) return {};
      return { best: { value: Math.floor(best.ms / 1000), unit: `秒（${best.cols * best.rows} 片）` } };
    },
  };
}
