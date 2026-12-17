// whack-a-mole 對 hub 的接線：掛載畫面、數字鍵 1–9、音效 channel、存檔命名空間與舊存檔遷移。
import './views/whack-a-mole.css';
import { createKeyboard, type KeyboardScope } from '../../common/keyboard';
import { createTimerScope, type TimerScope } from '../../common/timer';
import type { AdapterDeps, GameAdapter, GameProgress } from '../../app/types';
import { HOLE_COUNT, type Random } from './engine/rules';
import { parseBest } from './engine/round';
import { BEST_KEY, createWamController, MUTED_KEY, type WamController } from './views/controller';
import { buildWamDom } from './views/dom';

export const WAM_ID = 'whack-a-mole';

/** 舊 repo 的 localStorage key。 */
export const LEGACY_BEST_KEY = 'wam-best';
export const LEGACY_MUTED_KEY = 'wam-muted';

interface Running {
  root: HTMLElement;
  controller: WamController;
  keyboard: KeyboardScope;
  timers: TimerScope;
}

export interface WamOptions {
  /** 測試用：注入選洞、角色與間隔的亂數。 */
  random?: Random;
  /** 測試用：注入時間來源。 */
  now?: () => number;
}

export function createWamAdapter({ storage }: AdapterDeps, { random = Math.random, now }: WamOptions = {}): GameAdapter {
  let running: Running | null = null;

  // 舊 repo 的最高分與靜音設定各搬一次；之後一律讀寫 game-hub:whack-a-mole:*
  const migrateLegacy = (): void => {
    storage.migrate(LEGACY_BEST_KEY, BEST_KEY);
    storage.migrate(LEGACY_MUTED_KEY, MUTED_KEY);
  };

  return {
    id: WAM_ID,
    title: '菜園打地鼠',
    accent: '#f2c230',

    async mount(host, ctx) {
      migrateLegacy();
      const doc = host.ownerDocument;
      const win = doc.defaultView;
      if (!win) throw new Error('whack-a-mole 需要在瀏覽器視窗中掛載');
      const { root, refs } = buildWamDom(doc);
      host.append(root);
      const timers = createTimerScope(win);
      const controller = createWamController({ refs, storage, audio: ctx.audio, timers, win, random, now });
      // number keys 1-9 map to the grid like a phone keypad
      const keyboard = createKeyboard(win);
      for (let n = 1; n <= HOLE_COUNT; n++) keyboard.bind(String(n), () => controller.whack(n - 1));
      running = { root, controller, keyboard, timers };
    },

    unmount() {
      if (!running) return;
      const { root, controller, keyboard, timers } = running;
      running = null;
      controller.dispose();
      keyboard.unbindAll();
      timers.clearAll();
      root.remove();
    },

    progress(): GameProgress {
      migrateLegacy();
      const raw = storage.getItem(BEST_KEY);
      if (raw === null) return {};
      return { best: { value: parseBest(raw), unit: '分' } };
    },
  };
}
