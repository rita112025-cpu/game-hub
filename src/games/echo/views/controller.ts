// 遊戲流程與畫面更新。搬移自 echo index.html：startLevel（L136–L147）、updateHUD（L149–L157）、
// showOverlay（L169–L174）、win／fail（L176–L190）、滑動輸入（L293–L304）、按鈕（L318–L323）、resize（L325–L326）。
// 文字、時序（脈衝用完 900 ms 後判定失敗）照舊。
import type { GameStorage } from '../../../common/storage';
import { createLoop, type Loop, type TimerScope } from '../../../common/timer';
import type { Dir } from '../engine/maze';
import { FAIL_DELAY_MS, starsFor } from '../engine/rules';
import { loadSave, recordWin, SAVE_KEY, type EchoSave } from '../engine/save';
import { createState, fail, firePulse, move as applyMove, type EchoState } from '../engine/state';
import type { EchoRefs } from './dom';
import { computeLayout, drawFrame, type Layout } from './render';

export interface ControllerDeps {
  refs: EchoRefs;
  storage: GameStorage;
  timers: TimerScope;
  win: Window & typeof globalThis;
  rng: () => number;
  /** 目前時間（毫秒），預設 performance.now。 */
  now?: () => number;
}

export interface EchoController {
  /** 讀檔並從已解鎖的最高關開始，啟動繪圖迴圈。 */
  start(): void;
  move(dir: Dir): void;
  firePulse(): void;
  startLevel(level: number, seed?: number | null): void;
  /** 結算視窗開著時按 Enter：有「下一關」按它，否則按「重試」。回傳是否有處理。 */
  confirmOverlay(): boolean;
  readonly state: EchoState;
  readonly save: EchoSave;
  /** 停止繪圖迴圈、解除 resize 與輸入監聽（unmount 用）。 */
  dispose(): void;
}

const starStr = (s: number): string => '★'.repeat(s) + '☆'.repeat(3 - s);

export function createEchoController({ refs, storage, timers, win, rng, now = () => win.performance.now() }: ControllerDeps): EchoController {
  const ctx = refs.cv.getContext('2d');
  if (!ctx) throw new Error('無法建立 canvas 2D 繪圖環境');

  let save: EchoSave = loadSave(null);
  let S: EchoState = createState(1);
  let endTimer: number | null = null;
  let layout: Layout = { cs: 10, ox: 0, oy: 0, dpr: 1, W: 0, H: 0 };
  const listeners = new AbortController();
  const { signal } = listeners;
  let observer: ResizeObserver | null = null;

  const loop: Loop = createLoop((_dt, t) => drawFrame(ctx, S, layout, t, rng));

  const resize = (): void => {
    layout = computeLayout(refs.stage, refs.cv, S.n, win.devicePixelRatio);
  };

  function updateHUD(): void {
    const b = save.best[S.level];
    refs.lvl.textContent = '第 ' + S.level + ' 關' + (b ? ' ' + starStr(b) : '');
    refs.pulses.textContent = '脈衝 ' + S.pulses + '/' + S.total;
    refs.seed.textContent = '種子 ' + S.seed;
    refs.prev.disabled = S.level <= 1;
    refs.next.disabled = S.level >= save.unlocked;
    refs.pulseBtn.disabled = S.status !== 'play' || S.pulses <= 0;
  }

  function showOverlay(title: string, stars: string, showNext: boolean): void {
    refs.ovTitle.textContent = title;
    refs.ovStars.textContent = stars;
    refs.btnNext.style.display = showNext ? '' : 'none';
    refs.overlay.classList.add('show');
  }

  function clearEndTimer(): void {
    if (endTimer !== null) timers.clearTimeout(endTimer);
    endTimer = null;
  }

  function startLevel(level: number, seed?: number | null): void {
    clearEndTimer();
    S = createState(level, seed);
    refs.overlay.classList.remove('show');
    resize();
    updateHUD();
  }

  function onWin(): void {
    const s = starsFor(S.pulses, S.total);
    recordWin(save, S.level, s);
    storage.setJSON(SAVE_KEY, save);
    updateHUD();
    showOverlay('過關！', starStr(s), true);
  }

  function onFail(): void {
    endTimer = null;
    fail(S);
    updateHUD();
    showOverlay('脈衝用完了', '', false);
  }

  function scheduleFail(ending: boolean): void {
    if (ending) endTimer = timers.setTimeout(onFail, FAIL_DELAY_MS);
  }

  function doPulse(): void {
    const r = firePulse(S, now());
    if (!r.fired) return;
    updateHUD();
    scheduleFail(r.ending);
  }

  function doMove(dir: Dir): void {
    const r = applyMove(S, dir, now());
    if (r.result === 'win') onWin();
    else if (r.result === 'bump') {
      updateHUD();
      scheduleFail(r.ending);
    }
  }

  // 輸入：滑動
  let sx = 0,
    sy = 0,
    sid: number | null = null;
  refs.stage.addEventListener(
    'pointerdown',
    (e) => {
      sx = e.clientX;
      sy = e.clientY;
      sid = e.pointerId;
    },
    { signal },
  );
  refs.stage.addEventListener(
    'pointerup',
    (e) => {
      if (e.pointerId !== sid) return;
      sid = null;
      const dx = e.clientX - sx,
        dy = e.clientY - sy,
        ax = Math.abs(dx),
        ay = Math.abs(dy);
      if (Math.max(ax, ay) < 24) return;
      if (ax > ay) doMove(dx > 0 ? 1 : 3);
      else doMove(dy > 0 ? 2 : 0);
    },
    { signal },
  );
  refs.stage.addEventListener('pointercancel', () => (sid = null), { signal });
  refs.stage.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false, signal });

  // 按鈕
  const onClick = (el: HTMLButtonElement, fn: () => void): void =>
    el.addEventListener(
      'click',
      () => {
        el.blur();
        fn();
      },
      { signal },
    );
  onClick(refs.pulseBtn, doPulse);
  onClick(refs.btnRetry, () => startLevel(S.level, S.seed));
  onClick(refs.btnNext, () => startLevel(S.level + 1));
  onClick(refs.prev, () => {
    if (S.level > 1) startLevel(S.level - 1);
  });
  onClick(refs.next, () => {
    if (S.level < save.unlocked) startLevel(S.level + 1);
  });

  return {
    start() {
      save = loadSave(storage.getJSON<unknown>(SAVE_KEY, null));
      win.addEventListener('resize', resize);
      if (typeof win.ResizeObserver !== 'undefined') {
        observer = new win.ResizeObserver(resize);
        observer.observe(refs.stage);
      }
      startLevel(save.unlocked);
      loop.start();
    },
    move: doMove,
    firePulse: doPulse,
    startLevel,
    confirmOverlay() {
      if (!refs.overlay.classList.contains('show')) return false;
      (refs.btnNext.style.display === 'none' ? refs.btnRetry : refs.btnNext).click();
      return true;
    },
    get state() {
      return S;
    },
    get save() {
      return save;
    },
    dispose() {
      loop.stop();
      clearEndTimer();
      listeners.abort();
      win.removeEventListener('resize', resize);
      observer?.disconnect();
      observer = null;
    },
  };
}
