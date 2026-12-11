// 遊戲流程與畫面更新。搬移自 bingo-game index.html：
// startLevel（L424–L446）、draw（L448–L485）、useWild（L488–L496）、afterChange（L498–L519）、
// levelClear／levelFail（L527–L560）、showOverlay／closeOverlay（L562–L572）、render／renderLevels（L575–L640）、
// 事件（L663–L673）。文字、時序（滾動 10 格、每格 50+i*15 ms、金球音效延遲 150 ms）照舊。
import type { HubAudio } from '../../../common/audio';
import type { GameStorage } from '../../../common/storage';
import type { TimerScope } from '../../../common/timer';
import { CHEER_HIT, CHEER_MISS, LEVELS, WIN_TITLES } from '../data/levels';
import {
  canDraw,
  completedLines,
  createRound,
  drawBall,
  evaluate,
  goalProgress,
  hotCells,
  levelOf,
  useWild as applyWild,
  type Round,
} from '../engine/round';
import { FREE_CELL, LETTERS, LETTER_OF, pick, starsFor, type Rng } from '../engine/rules';
import { loadSave, recordClear, SAVE_KEY, startLevelIndex, type BingoSave } from '../engine/save';
import { launchConfetti } from './confetti';
import type { BingoRefs } from './dom';
import { createBingoSfx } from './sfx';

export interface ControllerDeps {
  refs: BingoRefs;
  storage: GameStorage;
  audio: HubAudio;
  timers: TimerScope;
  rng: Rng;
}

export interface BingoController {
  /** 讀檔並從最新解鎖的關卡開始。 */
  start(): void;
  draw(): Promise<void>;
  startLevel(index: number): void;
  readonly overlayShown: boolean;
  /** 讓進行中的抽號動畫失效（unmount 用）。 */
  dispose(): void;
}

interface OverlayOptions {
  title: string;
  stars: string;
  msg: string;
  primary: [string, () => void];
  ghost: [string, () => void];
}

export function createBingoController({ refs, storage, audio, timers, rng }: ControllerDeps): BingoController {
  const sfx = createBingoSfx(audio);
  let save: BingoSave = loadSave(null, LEVELS.length).save;
  let round: Round = createRound(0, rng);
  let busy = false;
  let gen = 0;
  let justPopped = new Set<number>();

  const sleep = (ms: number): Promise<void> => new Promise((resolve) => timers.setTimeout(resolve, ms));
  const setMsg = (t: string): void => {
    refs.msg.textContent = t;
  };
  const persist = (): void => {
    storage.setJSON(SAVE_KEY, save);
  };

  function renderLevels(): void {
    const box = refs.levels;
    box.innerHTML = '';
    LEVELS.forEach((L, i) => {
      const b = box.ownerDocument.createElement('button');
      b.className = 'lv' + (i === round.levelIdx ? ' current' : '');
      const locked = i + 1 > save.unlocked;
      b.disabled = locked;
      b.title = L.name + '：' + L.desc;
      const best = save.best[i] || 0;
      b.innerHTML = (locked ? '🔒' : String(i + 1)) + '<small>' + (best ? '★'.repeat(best) : '') + '</small>';
      b.addEventListener('click', () => startLevel(i));
      box.appendChild(b);
    });
  }

  function render(): void {
    renderLevels();
    const L = levelOf(round);
    const targets = new Set<number>(L.type === 'pattern' ? L.cells : []);
    const bingoCells = new Set<number>();
    if (L.type === 'lines') completedLines(round).forEach((l) => l.idx.forEach((i) => bingoCells.add(i)));
    const hot = round.finished ? new Set<number>() : hotCells(round);

    const doc = refs.board.ownerDocument;
    const board = refs.board;
    board.innerHTML = '';
    LETTERS.forEach((Lt) => {
      const el = doc.createElement('div');
      el.className = 'cell letter letter-' + Lt;
      el.textContent = Lt;
      board.appendChild(el);
    });
    for (let i = 0; i < 25; i++) {
      const el = doc.createElement('div');
      el.dataset.idx = String(i);
      const cls = ['cell'];
      if (i === FREE_CELL) {
        cls.push('free');
        el.textContent = 'FREE';
      } else {
        cls.push('num');
        el.textContent = String(round.card[i]);
      }
      if (targets.has(i)) cls.push(round.marked[i] ? 'got' : 'target');
      else if (i !== FREE_CELL && round.marked[i]) cls.push('marked');
      if (bingoCells.has(i)) cls.push('bingo');
      if (justPopped.has(i)) cls.push('pop');
      if (hot.has(i)) cls.push('hot');
      if (round.wild && !round.finished && !round.marked[i]) cls.push('pickable');
      el.className = cls.join(' ');
      board.appendChild(el);
    }
    justPopped = new Set();

    const sorted = [...round.drawnBalls].sort((a, b) => a - b);
    refs.history.innerHTML = sorted
      .map((n) => '<span class="ball' + (round.hits.has(n) ? ' hit' : '') + '">' + LETTER_OF(n) + n + '</span>')
      .join('');

    const left = L.limit - round.drawnBalls.length;
    const p = goalProgress(round);
    refs.drawnCount.textContent = String(round.drawnBalls.length);
    refs.leftCount.textContent = String(left);
    refs.leftCount.classList.toggle('danger', left <= 5);
    refs.progress.textContent = p.have + '/' + p.need;
    refs.comboCount.textContent = String(round.combo);
    refs.drawBtn.disabled = busy || round.finished || left <= 0;

    const w = refs.wild;
    w.classList.toggle('show', round.wild > 0 && !round.finished);
    w.textContent = '⭐ 萬用星 ×' + round.wild + '：點卡片上任一個還沒圈的格子，直接圈起來！';
  }

  function showOverlay(o: OverlayOptions): void {
    refs.ovTitle.textContent = o.title;
    refs.ovStars.textContent = o.stars;
    refs.ovMsg.textContent = o.msg;
    refs.ovPrimary.textContent = o.primary[0];
    refs.ovPrimary.onclick = o.primary[1];
    refs.ovGhost.textContent = o.ghost[0];
    refs.ovGhost.onclick = o.ghost[1];
    refs.overlay.classList.add('show');
  }

  const closeOverlay = (): void => {
    refs.overlay.classList.remove('show');
  };

  function startLevel(i: number): void {
    gen++;
    busy = false;
    round = createRound(i, rng);
    justPopped = new Set();
    closeOverlay();
    refs.ballDisplay.innerHTML = '<div class="ball-placeholder">點擊「抽號碼」或按空白鍵開始</div>';
    const L = levelOf(round);
    refs.lvName.textContent = '第 ' + (i + 1) + ' 關：' + L.name;
    refs.lvDesc.textContent = L.desc + '｜限 ' + L.limit + ' 次抽號' + (L.type === 'pattern' ? '（虛線格＝目標）' : '');
    setMsg('🎯 準備好了嗎？金色球會送你萬用星 ⭐');
    render();
  }

  function levelClear(): void {
    round.finished = true;
    const L = levelOf(round);
    const idx = round.levelIdx;
    const used = round.drawnBalls.length;
    const s = starsFor(used, L.limit);
    recordClear(save, idx, s, LEVELS.length);
    persist();
    render();
    sfx.win();
    launchConfetti(refs.confetti, timers, rng, 100);
    const last = idx === LEVELS.length - 1;
    showOverlay({
      title: last ? '全部通關！👑' : pick(WIN_TITLES, rng),
      stars: '★'.repeat(s) + '☆'.repeat(3 - s),
      msg:
        '第 ' + (idx + 1) + ' 關「' + L.name + '」完成！只用了 ' + used + ' / ' + L.limit + ' 次抽號。' +
        (s < 3 ? '（用更少次數可拿更多星）' : ''),
      primary: last ? ['再挑戰一次 🔄', () => startLevel(idx)] : ['下一關 ▶', () => startLevel(idx + 1)],
      ghost: ['重玩本關', () => startLevel(idx)],
    });
  }

  function levelFail(): void {
    round.finished = true;
    render();
    sfx.lose();
    const p = goalProgress(round);
    const idx = round.levelIdx;
    showOverlay({
      title: '差一點點！😵',
      stars: '',
      msg: '目標進度 ' + p.have + ' / ' + p.need + ' ' + p.unit + '，抽號次數用完了。再試一次，運氣會站在你這邊！',
      primary: ['再試一次 🔄', () => startLevel(idx)],
      ghost: ['看看卡片', closeOverlay],
    });
  }

  function afterChange(): void {
    const L = levelOf(round);
    const ev = evaluate(round);
    if (L.type === 'lines') {
      ev.freshLines.forEach((l) => l.idx.forEach((i) => justPopped.add(i)));
      if (ev.freshLines.length && ev.outcome !== 'clear') {
        sfx.line();
        const done = completedLines(round).length;
        setMsg('✅ 完成一條線！還差 ' + (L.need - Math.min(done, L.need)) + ' 條');
        launchConfetti(refs.confetti, timers, rng, 25);
      }
    }
    render();

    if (ev.outcome === 'clear') return levelClear();
    if (ev.outcome === 'fail') return levelFail();
    if (ev.wildRescue) setMsg('⌛ 次數用完了！快用萬用星救援 ⭐');
    else if (ev.hot && !(refs.msg.textContent ?? '').includes('完成一條線')) {
      setMsg((refs.msg.textContent ?? '') + '　🔥 只差一點點！');
    }
  }

  async function draw(): Promise<void> {
    if (busy || !canDraw(round)) return;
    busy = true;
    const myGen = gen;
    refs.drawBtn.disabled = true;
    setMsg('🎱 號碼滾動中…');

    // 滾動動畫：快速閃過幾個號碼，越來越慢
    const bd = refs.ballDisplay;
    for (let i = 0; i < 10; i++) {
      const fake = round.remaining[Math.floor(rng() * round.remaining.length)];
      bd.innerHTML = '<div class="current-ball rolling"><span class="ball-letter">' + LETTER_OF(fake) + '</span>' + fake + '</div>';
      sfx.tick();
      await sleep(50 + i * 15);
      if (myGen !== gen) return; // 期間按了重玩、換關或離開遊戲
    }

    const { ball, golden, hit, idx } = drawBall(round, rng);
    justPopped = new Set();
    if (hit) justPopped.add(idx);

    bd.innerHTML =
      '<div class="current-ball' + (golden ? ' golden' : '') + '"><span class="ball-letter">' +
      (golden ? '⭐ ' : '') + LETTER_OF(ball) + '</span>' + ball + '</div>';

    let text = hit ? pick(CHEER_HIT, rng) : pick(CHEER_MISS, rng);
    if (hit) sfx.hit();
    else sfx.miss();
    if (round.combo >= 2) text = '🔥 連續命中 ×' + round.combo + '！' + (round.combo >= 3 ? '手感火燙！' : '');
    if (golden) {
      text += '　⭐ 金球！獲得萬用星';
      timers.setTimeout(() => sfx.star(), 150);
    }
    setMsg(text);

    busy = false;
    afterChange();
  }

  function onCellClick(i: number): void {
    if (busy || !applyWild(round, i)) return;
    justPopped = new Set([i]);
    sfx.star();
    setMsg('⭐ 萬用星發動！');
    afterChange();
  }

  function syncSoundButton(): void {
    refs.soundBtn.textContent = audio.enabled ? '🔊' : '🔇';
  }

  refs.drawBtn.addEventListener('click', () => void draw());
  refs.newBtn.addEventListener('click', () => startLevel(round.levelIdx));
  refs.board.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest<HTMLElement>('.cell[data-idx]');
    if (el) onCellClick(Number(el.dataset.idx));
  });
  refs.soundBtn.addEventListener('click', () => {
    audio.setEnabled(!audio.enabled);
    syncSoundButton();
    if (audio.enabled) sfx.tick();
  });

  return {
    start() {
      const loaded = loadSave(storage.getJSON<unknown>(SAVE_KEY, null), LEVELS.length);
      save = loaded.save;
      if (loaded.upgraded) persist();
      syncSoundButton();
      startLevel(startLevelIndex(save, LEVELS.length));
    },
    draw,
    startLevel,
    get overlayShown() {
      return refs.overlay.classList.contains('show');
    },
    dispose() {
      gen++;
      busy = false;
    },
  };
}
