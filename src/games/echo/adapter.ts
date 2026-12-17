// echo 對 hub 的接線：掛載畫面、方向鍵／WASD／空白鍵／Enter、繪圖迴圈、存檔命名空間與舊存檔遷移。
// 原碼沒有音效，ctx.audio 不使用。
import './views/echo.css';
import { createKeyboard, KEYS, type KeyboardScope } from '../../common/keyboard';
import { createTimerScope, type TimerScope } from '../../common/timer';
import type { AdapterDeps, GameAdapter, GameProgress } from '../../app/types';
import type { Dir } from './engine/maze';
import { LEGACY_SAVE_KEY, loadSave, SAVE_KEY, totalStars } from './engine/save';
import { createEchoController, type EchoController } from './views/controller';
import { buildEchoDom } from './views/dom';

export const ECHO_ID = 'echo';

interface Running {
  root: HTMLElement;
  controller: EchoController;
  keyboard: KeyboardScope;
  timers: TimerScope;
}

export interface EchoOptions {
  /** 測試用：注入撞牆抖動的亂數（迷宮本身由種子決定）。 */
  rng?: () => number;
  /** 測試用：注入時間來源。 */
  now?: () => number;
}

const MOVE_KEYS: ReadonlyArray<[readonly string[], Dir]> = [
  [KEYS.up, 0],
  [KEYS.right, 1],
  [KEYS.down, 2],
  [KEYS.left, 3],
];

export function createEchoAdapter({ storage }: AdapterDeps, { rng = Math.random, now }: EchoOptions = {}): GameAdapter {
  let running: Running | null = null;

  // 舊 repo 存檔只搬一次；之後一律讀寫 game-hub:echo:progress
  const migrateLegacy = (): void => {
    storage.migrate(LEGACY_SAVE_KEY, SAVE_KEY);
  };

  return {
    id: ECHO_ID,
    title: '回聲迷宮',
    accent: '#4fd1ff',

    async mount(host) {
      migrateLegacy();
      const doc = host.ownerDocument;
      const win = doc.defaultView;
      if (!win) throw new Error('echo 需要在瀏覽器視窗中掛載');
      const { root, refs } = buildEchoDom(doc);
      host.append(root);
      const timers = createTimerScope(win);
      let controller: EchoController;
      try {
        controller = createEchoController({ refs, storage, timers, win, rng, now });
      } catch (err) {
        root.remove();
        throw err;
      }
      const keyboard = createKeyboard(win);
      for (const [keys, dir] of MOVE_KEYS) keyboard.bind(keys, () => controller.move(dir), { preventDefault: true });
      keyboard.bind(KEYS.space, () => controller.firePulse(), { preventDefault: true });
      keyboard.bind('Enter', (e) => {
        if (controller.confirmOverlay()) e.preventDefault();
      });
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
      const save = loadSave(raw);
      return { stars: { earned: totalStars(save) }, levels: { reached: save.unlocked } };
    },
  };
}
