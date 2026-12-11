// 畫面骨架。搬移自 bingo-game index.html L243–L287，文字照舊；id 改成 data-ref，避免與 hub 撞名。

const TEMPLATE = `
  <div class="wrap">
    <button class="sound-btn" data-ref="soundBtn" title="音效開關" aria-label="音效開關">🔊</button>
    <h1>🎉 賓果 BINGO</h1>
    <div class="sub">在限定次數內完成目標圖形就過關！</div>

    <div class="levels" data-ref="levels"></div>

    <div class="level-info">
      <div class="lv-name" data-ref="lvName"></div>
      <div class="lv-desc" data-ref="lvDesc"></div>
    </div>

    <div class="status">
      <div class="stat"><div class="num" data-ref="drawnCount">0</div><div class="label">已抽</div></div>
      <div class="stat"><div class="num" data-ref="leftCount">0</div><div class="label">剩餘次數</div></div>
      <div class="stat"><div class="num" data-ref="progress">0</div><div class="label">目標進度</div></div>
      <div class="stat"><div class="num" data-ref="comboCount">0</div><div class="label">連續命中</div></div>
    </div>

    <div class="board" data-ref="board"></div>

    <div class="ball-display" data-ref="ballDisplay">
      <div class="ball-placeholder">點擊「抽號碼」開始</div>
    </div>
    <div class="msg" data-ref="msg"></div>
    <div class="wild" data-ref="wild"></div>

    <div class="controls">
      <button data-ref="drawBtn">抽號碼 🎱</button>
      <button data-ref="newBtn">重玩本關 🔄</button>
    </div>

    <div class="history-title">已抽號碼（黃色＝命中）</div>
    <div class="history" data-ref="history"></div>
  </div>

  <div class="overlay" data-ref="overlay">
    <div class="win-box">
      <h2 data-ref="ovTitle"></h2>
      <div class="stars" data-ref="ovStars"></div>
      <p data-ref="ovMsg"></p>
      <button class="primary" data-ref="ovPrimary"></button>
      <button class="ghost" data-ref="ovGhost"></button>
    </div>
  </div>

  <div data-ref="confetti"></div>
`;

const REFS = [
  'soundBtn',
  'levels',
  'lvName',
  'lvDesc',
  'drawnCount',
  'leftCount',
  'progress',
  'comboCount',
  'board',
  'ballDisplay',
  'msg',
  'wild',
  'drawBtn',
  'newBtn',
  'history',
  'overlay',
  'ovTitle',
  'ovStars',
  'ovMsg',
  'ovPrimary',
  'ovGhost',
  'confetti',
] as const;

export type RefName = (typeof REFS)[number];
export type BingoRefs = Readonly<Record<RefName, HTMLElement>> & {
  readonly drawBtn: HTMLButtonElement;
  readonly soundBtn: HTMLButtonElement;
  readonly ovPrimary: HTMLButtonElement;
  readonly ovGhost: HTMLButtonElement;
};

export function buildBingoDom(doc: Document): { root: HTMLElement; refs: BingoRefs } {
  const root = doc.createElement('div');
  root.className = 'bingo-root';
  root.dataset.testid = 'bingo';
  root.innerHTML = TEMPLATE;
  const refs = {} as Record<RefName, HTMLElement>;
  for (const name of REFS) {
    const el = root.querySelector<HTMLElement>(`[data-ref="${name}"]`);
    if (!el) throw new Error(`bingo 畫面缺少 ${name}`);
    refs[name] = el;
  }
  return { root, refs: refs as BingoRefs };
}
