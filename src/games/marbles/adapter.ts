// marbles 對 hub 的接線：掛載畫面、鍵盤 scope、音效 channel、存檔命名空間與舊存檔遷移。
import './views/marbles.css';
import { createKeyboard, type KeyboardScope } from '../../common/keyboard';
import { createTimerScope, type TimerScope } from '../../common/timer';
import type { AdapterDeps, GameAdapter, GameProgress } from '../../app/types';
import type { Random } from './engine/rules';
import { parseBest } from './engine/round';
import { BEST_KEY, createMarblesController, type MarblesController } from './views/controller';
import { buildMarblesDom } from './views/dom';

export const MARBLES_ID = 'marbles';

/** 舊 repo 的 localStorage key。 */
export const LEGACY_BEST_KEY = 'marble-best';

interface Running {
  root: HTMLElement;
  controller: MarblesController;
  keyboard: KeyboardScope;
  timers: TimerScope;
}

export interface MarblesOptions {
  /** 測試用：注入物理、金珠、特效與俏皮話的亂數。 */
  random?: Random;
  /** 測試用：注入提示與叮聲節流的時間來源。 */
  now?: () => number;
}

export function createMarblesAdapter({ storage }: AdapterDeps, { random = Math.random, now }: MarblesOptions = {}): GameAdapter {
  let running: Running | null = null;

  // 舊 repo 的最高分搬一次；之後一律讀寫 game-hub:marbles:best
  const migrateLegacy = (): void => {
    storage.migrate(LEGACY_BEST_KEY, BEST_KEY);
  };

  return {
    id: MARBLES_ID,
    title: '夜市彈珠台',
    accent: '#e8432e',

    async mount(host, ctx) {
      migrateLegacy();
      const doc = host.ownerDocument;
      const win = doc.defaultView;
      if (!win) throw new Error('marbles 需要在瀏覽器視窗中掛載');
      const { root, refs } = buildMarblesDom(doc);
      host.append(root);
      const timers = createTimerScope(win);
      const keyboard = createKeyboard(win);
      try {
        const controller = createMarblesController({ refs, storage, audio: ctx.audio, timers, keyboard, win, random, now });
        running = { root, controller, keyboard, timers };
      } catch (err) {
        keyboard.unbindAll();
        timers.clearAll();
        root.remove();
        throw err;
      }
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
