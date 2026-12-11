// bingo 對 hub 的接線：掛載畫面、空白鍵、音效 channel、存檔命名空間與舊存檔遷移。
import './views/bingo.css';
import { createKeyboard, KEYS, type KeyboardScope } from '../../common/keyboard';
import { createTimerScope, type TimerScope } from '../../common/timer';
import type { AdapterDeps, GameAdapter, GameProgress } from '../../app/types';
import { LEVELS } from './data/levels';
import type { Rng } from './engine/rules';
import { LEGACY_SAVE_KEY, loadSave, SAVE_KEY, totalStars } from './engine/save';
import { createBingoController, type BingoController } from './views/controller';
import { buildBingoDom } from './views/dom';

export const BINGO_ID = 'bingo';

interface Running {
  root: HTMLElement;
  controller: BingoController;
  keyboard: KeyboardScope;
  timers: TimerScope;
}

export interface BingoOptions {
  /** 測試用：注入亂數。 */
  rng?: Rng;
}

export function createBingoAdapter({ storage }: AdapterDeps, { rng = Math.random }: BingoOptions = {}): GameAdapter {
  let running: Running | null = null;

  // 舊 repo 存檔只搬一次；之後一律讀寫 game-hub:bingo:progress
  const migrateLegacy = (): void => {
    storage.migrate(LEGACY_SAVE_KEY, SAVE_KEY);
  };

  return {
    id: BINGO_ID,
    title: '賓果',
    accent: '#764ba2',

    async mount(host, ctx) {
      migrateLegacy();
      const { root, refs } = buildBingoDom(host.ownerDocument);
      const timers = createTimerScope();
      const controller = createBingoController({ refs, storage, audio: ctx.audio, timers, rng });
      const keyboard = createKeyboard();
      keyboard.bind(
        KEYS.space,
        () => {
          if (!controller.overlayShown) void controller.draw();
        },
        { preventDefault: true },
      );
      host.append(root);
      controller.start();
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
      const raw = storage.getJSON<unknown>(SAVE_KEY, null);
      if (raw === null) return {};
      const { save } = loadSave(raw, LEVELS.length);
      return {
        stars: { earned: totalStars(save), total: LEVELS.length * 3 },
        levels: { reached: Math.min(save.unlocked, LEVELS.length), total: LEVELS.length },
      };
    },
  };
}
