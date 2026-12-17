// 畫面骨架。搬移自 echo index.html L33–L51，文字照舊；id 改成 data-ref，避免與 hub 撞名。

const TEMPLATE = `
  <header>
    <div class="nav"><button data-ref="prev" aria-label="上一關">◀</button><span data-ref="lvl">第 1 關</span><button data-ref="next" aria-label="下一關">▶</button></div>
    <span data-ref="pulses">脈衝 0/0</span>
    <span data-ref="seed">種子 0</span>
  </header>
  <div class="stage" data-ref="stage">
    <canvas data-ref="cv"></canvas>
    <div class="overlay" data-ref="overlay">
      <h2 class="ov-title" data-ref="ovTitle"></h2>
      <div class="ov-stars" data-ref="ovStars"></div>
      <div class="btns"><button data-ref="btnRetry">重試</button><button data-ref="btnNext" class="primary">下一關</button></div>
    </div>
  </div>
  <footer>
    <p class="hint" data-ref="hint">滑動螢幕移動一格；按「脈衝」照亮附近的牆。走到右下角出口過關。鍵盤：方向鍵／WASD 移動，空白鍵脈衝。</p>
    <button class="pulse-btn" data-ref="pulseBtn">脈衝</button>
  </footer>
`;

const REF_NAMES = [
  'prev', 'lvl', 'next', 'pulses', 'seed', 'stage', 'overlay', 'ovTitle', 'ovStars',
  'btnRetry', 'btnNext', 'hint', 'pulseBtn',
] as const;

export type EchoRefName = (typeof REF_NAMES)[number];

export type EchoRefs = Record<EchoRefName, HTMLElement> & {
  cv: HTMLCanvasElement;
  prev: HTMLButtonElement;
  next: HTMLButtonElement;
  btnRetry: HTMLButtonElement;
  btnNext: HTMLButtonElement;
  pulseBtn: HTMLButtonElement;
};

export function buildEchoDom(doc: Document): { root: HTMLElement; refs: EchoRefs } {
  const root = doc.createElement('div');
  root.className = 'echo-root';
  root.dataset.testid = 'echo';
  root.innerHTML = TEMPLATE;
  const find = (name: string): HTMLElement => {
    const el = root.querySelector<HTMLElement>(`[data-ref="${name}"]`);
    if (!el) throw new Error(`echo 畫面缺少元素：${name}`);
    return el;
  };
  const refs = Object.fromEntries([...REF_NAMES, 'cv'].map((n) => [n, find(n)])) as EchoRefs;
  return { root, refs };
}
