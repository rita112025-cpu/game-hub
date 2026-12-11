// 示範遊戲：骨架階段用來驗證 adapter 契約與殘留清理。
// 刻意用到所有共用資源（RAF、鍵盤、計時器、音效、存檔），unmount 後必須全部歸零。
import { createKeyboard, KEYS, type KeyboardScope } from '../../common/keyboard';
import { createLoop, createTimerScope, type Loop, type TimerScope } from '../../common/timer';
import type { AdapterDeps, GameAdapter } from '../../app/types';

const BEST_KEY = 'best';

interface Running {
  root: HTMLElement;
  keyboard: KeyboardScope;
  loop: Loop;
  timers: TimerScope;
}

export function createPlaceholderAdapter({ storage }: AdapterDeps): GameAdapter {
  let running: Running | null = null;
  const readBest = (): number => Number(storage.getItem(BEST_KEY)) || 0;

  return {
    id: 'placeholder',
    title: '示範遊戲',
    accent: '#7cc8ff',

    async mount(host, ctx) {
      let score = 0;
      let best = readBest();
      let elapsed = 0;

      const root = document.createElement('div');
      root.className = 'placeholder-game';
      root.dataset.testid = 'placeholder-game';
      const hint = document.createElement('p');
      hint.textContent = '按空白鍵或「得分」按鈕得分，Esc 返回選單';
      const scoreEl = document.createElement('p');
      scoreEl.dataset.testid = 'placeholder-score';
      const bestEl = document.createElement('p');
      bestEl.dataset.testid = 'placeholder-best';
      const timeEl = document.createElement('p');
      timeEl.dataset.testid = 'placeholder-time';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'back-btn';
      button.textContent = '得分';
      root.append(hint, scoreEl, bestEl, timeEl, button);

      const timers = createTimerScope();
      const render = (): void => {
        scoreEl.textContent = `分數 ${score}`;
        bestEl.textContent = `最佳 ${best}`;
      };
      const hit = (): void => {
        score++;
        if (score > best) {
          best = score;
          storage.setItem(BEST_KEY, String(best));
        }
        ctx.audio.playTone({ freq: Math.min(520 + score * 20, 1200), duration: 0.08, type: 'square', volume: 0.08 });
        root.classList.add('flash');
        timers.setTimeout(() => root.classList.remove('flash'), 150);
        render();
      };

      const keyboard = createKeyboard();
      keyboard.bind(KEYS.space, hit, { preventDefault: true, repeat: false });
      keyboard.bind('Escape', () => ctx.onExit());
      button.addEventListener('click', hit);

      const loop = createLoop((dt) => {
        elapsed += dt;
        timeEl.textContent = `經過 ${(elapsed / 1000).toFixed(1)} 秒`;
      });

      render();
      host.append(root);
      loop.start();
      running = { root, keyboard, loop, timers };
    },

    unmount() {
      if (!running) return;
      running.loop.stop();
      running.keyboard.unbindAll();
      running.timers.clearAll();
      running.root.remove();
      running = null;
    },

    progress() {
      const best = readBest();
      return best > 0 ? { best: { value: best, unit: '分' } } : {};
    },
  };
}
