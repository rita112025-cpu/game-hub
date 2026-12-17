// 遊戲流程與畫面更新。搬移自 night-market-marbles index.html：hud（L238）、loadBall 的提示（L269–L270）、
// toast／quip（L276–L291）、jackpot（L301–L309）、award 的特效與音效（L319–L329）、step 內的出聲與粒子
// （L380–L383、L395–L396）、updateComboUI／updateFeverUI（L667–L689）、frame（L693–L728）、
// press／release 與輸入（L731–L758）、startGame／endGame 的畫面部分（L768–L788）。
// 文字、音效參數與時序（提示 700／950／1100 ms、連擊徽章 160 ms、中大獎後 1250 ms、叮聲節流 35 ms）照舊。
import type { HubAudio } from '../../../common/audio';
import type { KeyboardScope } from '../../../common/keyboard';
import type { GameStorage } from '../../../common/storage';
import { createLoop, type Loop, type TimerScope } from '../../../common/timer';
import { step, type Ball, type PhysicsEvent } from '../engine/physics';
import {
  BOTTOM, COMBO_MAX, comboMult, FEVER_TIME, LEFT, MAX_DT, QUIPS, rankFor, SLOT_VALUES, SLOT_W, SUBSTEPS, type Random,
} from '../engine/rules';
import {
  award, createRound, endRound, isOver, jackpot, laneBall, loadBall, parseBest, press as pressRound, release as releaseRound,
  startRound, tableOf, tickRound, type Round,
} from '../engine/round';
import type { MarblesRefs } from './dom';
import { advanceParticles, burst, createFx, decayFx, drawScene, fitCanvas, type Fx } from './render';
import { createSfx } from './sfx';

export const BEST_KEY = 'best';

export interface ControllerDeps {
  refs: MarblesRefs;
  storage: GameStorage;
  audio: HubAudio;
  timers: TimerScope;
  keyboard: KeyboardScope;
  win: Window;
  random: Random;
  now?: () => number;
}

export interface MarblesController {
  readonly round: Round;
  /** 停止繪圖迴圈並解除監聽；中途離開照原碼不存分。 */
  dispose(): void;
}

export function createMarblesController({
  refs, storage, audio, timers, keyboard, win, random, now = () => win.performance.now(),
}: ControllerDeps): MarblesController {
  const maybeCtx = refs.cv.getContext('2d');
  if (!maybeCtx) throw new Error('marbles 需要 canvas 2D');
  const ctx: CanvasRenderingContext2D = maybeCtx;
  const { beep, fanfare } = createSfx(audio);
  const R = createRound(parseBest(storage.getItem(BEST_KEY)));
  let fx: Fx = createFx();
  let lastCombo = -1, lastFeverW = '', lastTick = 0, toastUntil = 0;
  let toastTimer: number | null = null;
  let comboTimer: number | null = null;
  const listeners = new AbortController();
  const { signal } = listeners;

  const hud = (): void => {
    refs.score.textContent = String(R.score);
    refs.left.textContent = String(R.left);
    refs.best.textContent = String(R.best);
  };

  function toast(text: string, big?: boolean, small?: boolean): void {
    const t = refs.toast;
    t.textContent = text;
    t.classList.toggle('big', !!big);
    t.classList.toggle('small', !!small);
    t.classList.add('show');
    const dur = big ? 1100 : small ? 950 : 700;
    toastUntil = now() + dur;
    if (toastTimer !== null) timers.clearTimeout(toastTimer);
    toastTimer = timers.setTimeout(() => t.classList.remove('show', 'big', 'small'), dur);
  }

  function quip(): void {
    if (now() < toastUntil) return;
    toast(QUIPS[(random() * QUIPS.length) | 0], false, true);
  }

  function load(): void {
    const res = loadBall(R, random);
    if (!res) return;
    hud();
    if (res.gold) toast(res.forced ? '壓軸金珠！' : '金珠出現！');
  }

  function doJackpot(x: number, y: number): void {
    jackpot(R);
    hud();
    burst(fx, x, y, 70, [38, 45, 10, 355, 28], 2, random);
    fx.shake = 16;
    toast('中大獎！再送 2 顆', true);
    fanfare();
    timers.setTimeout(() => {
      if (R.playing) toast('好運加倍 ' + FEVER_TIME + ' 秒');
    }, 1250);
  }

  function doAward(v: number, x: number, y: number, gold: boolean): void {
    const { gain, cm } = award(R, v, gold);
    hud();
    fx.flashes.push({ x, y, v: gain, t: 0, big: gain >= 600, gold });
    burst(fx, x, y, gain >= 300 ? 30 : 10, gold ? [42, 35, 50] : [45, 12, 355], gain >= 300 ? 1.5 : 0.8, random);
    if (gain >= 300) {
      const tag = (gold ? '金珠×3 ' : '') + (cm > 1 ? '連擊×' + cm + ' ' : '');
      toast(tag + '+' + gain, gain >= 800);
      beep(520 + Math.min(500, R.combo * 50), 0.16, 0.06, 'square');
    } else {
      if (random() < 0.3) quip();
      beep(420 + Math.min(400, R.combo * 40), 0.12, 0.05);
    }
  }

  function onEvent(e: PhysicsEvent, b: Ball): void {
    if (e.type === 'pin') {
      const t = now();
      if (t - lastTick > 35) {
        lastTick = t;
        beep(1800 + random() * 600, 0.03, Math.min(0.03, e.speed / 20000));
      }
    } else if (e.type === 'bumper') {
      beep(520 + random() * 80, 0.08, 0.05, 'square');
      burst(fx, e.bumper.x, e.bumper.y, 5, [12, 28], 0.6, random);
    } else if (e.type === 'pocket') {
      doAward(e.pocket.v, e.pocket.x, e.pocket.y, b.gold);
      fx.pocketFlash = { p: e.pocket, t: 0 };
      if (e.pocket.v >= 500) doJackpot(e.pocket.x, e.pocket.y);
    } else {
      fx.slotFlash = { i: e.index, t: 0 };
      doAward(SLOT_VALUES[e.index], LEFT + (e.index + 0.5) * SLOT_W, BOTTOM - 20, b.gold);
    }
  }

  function updateComboUI(): void {
    lastCombo = R.combo;
    const el = refs.combo;
    if (R.combo < 2) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    refs.comboMult.textContent = '×' + Math.min(COMBO_MAX, comboMult(R.combo));
    refs.comboLabel.textContent = '連擊 ' + R.combo;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    if (comboTimer !== null) timers.clearTimeout(comboTimer);
    comboTimer = timers.setTimeout(() => el.classList.remove('pop'), 160);
  }

  function updateFeverUI(): void {
    const el = refs.fever;
    if (R.fever > 0) {
      const w = (R.fever / FEVER_TIME).toFixed(3);
      if (w !== lastFeverW) {
        lastFeverW = w;
        refs.feverFill.style.transform = 'scaleX(' + w + ')';
      }
      el.hidden = false;
    } else if (!el.hidden) {
      el.hidden = true;
      lastFeverW = '';
    }
  }

  function frame(dtMs: number, nowMs: number): void {
    const dt = Math.min(MAX_DT, dtMs / 1000);
    const time = nowMs / 1000;

    tickRound(R, dt);
    R.bumpers.forEach((q) => {
      if (q.flash > 0) q.flash -= dt;
    });
    refs.meter.style.width = R.power * 100 + '%';
    decayFx(fx, dt);

    const table = tableOf(R);
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) for (const b of R.balls) if (!b.done) step(b, h, table, random, (e) => onEvent(e, b));
    R.balls = R.balls.filter((b) => !b.done);
    for (const b of R.balls) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 7) b.trail.shift();
    }
    advanceParticles(fx, dt);

    if (R.playing && !laneBall(R)) load();
    if (isOver(R)) endGame();

    if (R.combo !== lastCombo) updateComboUI();
    updateFeverUI();

    drawScene(ctx, R, fx, time, random);
  }

  function press(): void {
    if (pressRound(R)) refs.pull.classList.add('held');
  }

  function release(): void {
    refs.pull.classList.remove('held');
    if (releaseRound(R)) beep(180, 0.12, 0.05, 'sawtooth');
  }

  function startGame(): void {
    startRound(R);
    fx = createFx();
    refs.overlay.hidden = true;
    hud();
    load();
  }

  function endGame(): void {
    const { score, best, newBest } = endRound(R);
    refs.pull.classList.remove('held');
    if (newBest) storage.setItem(BEST_KEY, String(best));
    hud();
    refs.ovTitle.textContent = newBest ? '新紀錄！' : '這局結束';
    refs.ovScore.hidden = false;
    refs.ovScore.textContent = String(score);
    const strong = refs.ovText.ownerDocument.createElement('strong');
    strong.textContent = rankFor(score);
    refs.ovText.replaceChildren('10 顆彈珠打完了。', refs.ovText.ownerDocument.createElement('br'), strong);
    refs.startBtn.textContent = '再玩一局';
    refs.overlay.hidden = false;
  }

  for (const el of [refs.pull, refs.cv]) {
    el.addEventListener(
      'pointerdown',
      (e) => {
        e.preventDefault();
        try {
          el.setPointerCapture?.(e.pointerId);
        } catch {
          // 指標已經放開時無法捕捉，忽略
        }
        press();
      },
      { signal },
    );
    el.addEventListener('pointerup', release, { signal });
    el.addEventListener('pointercancel', release, { signal });
  }
  refs.startBtn.addEventListener('click', startGame, { signal });

  keyboard.bind(['Space', 'Enter'], (e) => {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    if (!R.playing) {
      e.preventDefault();
      startGame();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) press();
    }
  });
  keyboard.bind(
    'Space',
    (e) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      release();
    },
    { type: 'keyup' },
  );

  // render at the displayed size so the board stays sharp when it grows on desktop
  const fit = (): void => fitCanvas(refs.cv, ctx, win);
  fit();
  const RO = (win as Window & { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
  const ro = RO ? new RO(fit) : null;
  if (ro) ro.observe(refs.cv);
  else win.addEventListener('resize', fit);

  hud();
  const loop: Loop = createLoop(frame);
  loop.start();

  return {
    round: R,
    dispose() {
      loop.stop();
      if (ro) ro.disconnect();
      else win.removeEventListener('resize', fit);
      listeners.abort();
    },
  };
}
