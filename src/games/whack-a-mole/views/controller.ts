// 遊戲流程與畫面更新。搬移自 garden-whack-a-mole index.html：popText（L297–L303）、hide／spawn／whack 的畫面與音效部分
// （L308–L390）、洞的輸入（L392–L398）、start／end（L405–L438）、按鈕（L440–L445）、開局前探頭畫面（L452–L456）。
// 文字、音效參數與時序（開局 400 ms、每秒倒數、打中後 180 ms 清空、彈字 650 ms、音效延遲 70／80／150 ms）照舊。
import type { HubAudio } from '../../../common/audio';
import type { GameStorage } from '../../../common/storage';
import type { TimerScope } from '../../../common/timer';
import {
  FIRST_SPAWN_MS, GAME_SECONDS, HIT_CLEAR_MS, LOW_TIME, POP_MS, TICK_MS, type Kind, type Random,
} from '../engine/rules';
import {
  clearWhacked, createRound, endRound, hideHole, parseBest, spawn as spawnOne, startRound, tick, whack as applyWhack, type Round,
} from '../engine/round';
import type { WamRefs } from './dom';
import { createTone } from './sfx';

export const BEST_KEY = 'best';
export const MUTED_KEY = 'muted';

export interface ControllerDeps {
  refs: WamRefs;
  storage: GameStorage;
  audio: HubAudio;
  timers: TimerScope;
  win: Window;
  random: Random;
  now?: () => number;
}

export interface WamController {
  whack(index: number): void;
  readonly running: boolean;
  /** 玩到一半離開：安靜結束這一局（分數較高仍存最高分），停掉所有計時（unmount 用）。 */
  dispose(): void;
}

const KIND_CLASSES = ['up', 'hit', 'gold', 'bomb', 'helmet', 'ninja', 'clock', 'cracked'];
/** 開局前探頭畫面：[洞, 角色]。 */
const RESTING: ReadonlyArray<[number, Kind]> = [[1, 'mole'], [3, 'gold'], [8, 'bomb'], [5, 'helmet'], [6, 'ninja'], [2, 'clock']];

export function createWamController({ refs, storage, audio, timers, win, random, now = () => win.performance.now() }: ControllerDeps): WamController {
  const tone = createTone(audio);
  const R: Round = createRound(parseBest(storage.getItem(BEST_KEY)));
  const holeTimers: Array<number | null> = R.holes.map(() => null);
  let tickTimer: number | null = null;
  let spawnTimer: number | null = null;
  const listeners = new AbortController();
  const { signal } = listeners;

  let muted = storage.getItem(MUTED_KEY) === '1';
  audio.setEnabled(!muted);
  refs.best.textContent = String(R.best);
  refs.muteBtn.textContent = muted ? '音效：關' : '音效：開';

  const later = (fn: () => void, ms: number): number => timers.setTimeout(fn, ms);

  function setScoreText(): void {
    refs.score.textContent = String(R.score);
  }

  function popText(i: number, text: string, neg: boolean): void {
    const s = refs.holes[i].ownerDocument.createElement('span');
    s.className = 'pop' + (neg ? ' neg' : '');
    s.textContent = text;
    refs.holes[i].appendChild(s);
    later(() => s.remove(), POP_MS);
  }

  function clearHoleTimer(i: number): void {
    const t = holeTimers[i];
    if (t !== null) timers.clearTimeout(t);
    holeTimers[i] = null;
  }

  function hide(i: number): void {
    clearHoleTimer(i);
    refs.holes[i].classList.remove(...KIND_CLASSES);
    hideHole(R, i);
  }

  function spawn(): void {
    const res = spawnOne(R, now(), random);
    if (!res) return;
    if (res.spawned) {
      const { index, kind, stay } = res.spawned;
      const el = refs.holes[index];
      el.classList.remove(...KIND_CLASSES);
      if (kind !== 'mole') el.classList.add(kind);
      // force reflow so the rise animates even right after a hide
      void el.offsetWidth;
      el.classList.add('up');
      holeTimers[index] = later(() => hide(index), stay);
    }
    spawnTimer = later(spawn, res.gap);
  }

  function whack(i: number): void {
    const res = applyWhack(R, i);
    const el = refs.holes[i];
    if (res.type === 'ignored') return;
    if (res.type === 'dent') {
      el.classList.add('cracked');
      popText(i, '叮！', false);
      tone(1600, 0.07, 'square', 0.06);
      return;
    }
    clearHoleTimer(i);
    el.classList.add('hit');
    if (res.type === 'clock') {
      refs.time.textContent = String(res.timeLeft);
      if (res.timeLeft > LOW_TIME) refs.time.classList.remove('low');
      popText(i, '+3 秒', false);
      tone(660, 0.08, 'triangle', 0.1);
      later(() => tone(990, 0.12, 'triangle', 0.1), 80);
    } else if (res.type === 'bomb') {
      setScoreText();
      popText(i, '−20', true);
      tone(120, 0.35, 'sawtooth', 0.12, -80);
      const nav = win.navigator as Navigator & { vibrate?: (p: number) => boolean };
      if (nav.vibrate) {
        try {
          nav.vibrate(80);
        } catch {
          // 不支援震動時忽略
        }
      }
    } else {
      setScoreText();
      popText(i, '+' + res.gain + (res.combo >= 3 ? ' ×' + res.combo : ''), false);
      if (res.kind === 'gold' || res.kind === 'ninja') {
        tone(880, 0.08, 'square');
        later(() => tone(1320, 0.12, 'square'), 70);
      } else tone(520 + Math.min(res.combo, 8) * 40, 0.09, 'square', 0.08, -200);
    }
    later(() => {
      clearWhacked(R, i);
      el.classList.remove(...KIND_CLASSES);
    }, HIT_CLEAR_MS);
  }

  function stopRoundTimers(): void {
    if (tickTimer !== null) timers.clearInterval(tickTimer);
    if (spawnTimer !== null) timers.clearTimeout(spawnTimer);
    tickTimer = spawnTimer = null;
  }

  function start(): void {
    R.holes.forEach((_, i) => hide(i));
    startRound(R, now());
    setScoreText();
    refs.time.textContent = String(GAME_SECONDS);
    refs.time.classList.remove('low');
    refs.overlay.hidden = true;
    tone(660, 0.1, 'triangle', 0.1);
    spawnTimer = later(spawn, FIRST_SPAWN_MS);
    tickTimer = timers.setInterval(() => {
      const over = tick(R);
      refs.time.textContent = String(R.timeLeft);
      if (R.timeLeft <= LOW_TIME) {
        refs.time.classList.add('low');
        tone(990, 0.05, 'triangle', 0.05);
      }
      if (over) end();
    }, TICK_MS);
  }

  /** 結束回合：停計時、收洞、更新最高分。silent 時不出聲、不顯示結算畫面。 */
  function finishRound(silent: boolean): void {
    stopRoundTimers();
    R.holes.forEach((_, i) => {
      clearHoleTimer(i);
      refs.holes[i].classList.remove(...KIND_CLASSES);
    });
    const { score, best, isBest } = endRound(R);
    if (isBest) {
      refs.best.textContent = String(best);
      storage.setItem(BEST_KEY, String(best));
    }
    if (silent) return;
    refs.ovTitle.textContent = isBest && score > 0 ? '新紀錄！' : '時間到';
    refs.ovScore.hidden = false;
    refs.ovScore.textContent = String(score);
    refs.ovText.textContent = isBest && score > 0 ? '這是你目前的最高分。' : '最高分：' + best;
    refs.startBtn.textContent = '再玩一次';
    refs.overlay.hidden = false;
    refs.startBtn.focus();
    tone(440, 0.15, 'triangle', 0.1);
    later(() => tone(330, 0.25, 'triangle', 0.1), 150);
  }

  const end = (): void => finishRound(false);

  refs.holes.forEach((el, i) => {
    el.addEventListener(
      'pointerdown',
      (e) => {
        e.preventDefault();
        whack(i);
      },
      { signal },
    );
    // keyboard support (Enter/Space); pointer clicks are already handled above
    el.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          whack(i);
        }
      },
      { signal },
    );
  });

  refs.startBtn.addEventListener('click', start, { signal });
  refs.muteBtn.addEventListener(
    'click',
    () => {
      muted = !muted;
      storage.setItem(MUTED_KEY, muted ? '1' : '0');
      audio.setEnabled(!muted);
      refs.muteBtn.textContent = muted ? '音效：關' : '音效：開';
    },
    { signal },
  );

  // end the round if the tab is hidden, so timers don't run in the background
  const doc = refs.field.ownerDocument;
  const onVisibility = (): void => {
    if (doc.hidden && R.running) end();
  };
  doc.addEventListener('visibilitychange', onVisibility);

  // Resting frame: show a few critters peeking so the field isn't empty
  for (const [i, k] of RESTING) {
    if (k !== 'mole') refs.holes[i].classList.add(k);
    refs.holes[i].classList.add('up');
  }

  return {
    whack,
    get running() {
      return R.running;
    },
    dispose() {
      if (R.running) finishRound(true);
      stopRoundTimers();
      R.holes.forEach((_, i) => clearHoleTimer(i));
      listeners.abort();
      doc.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
