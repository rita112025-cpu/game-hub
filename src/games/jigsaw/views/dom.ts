// 畫面骨架。搬移自 jigsaw-puzzle index.html L77–L115，文字照舊；id 改成 data-ref，避免與 hub 撞名。

const TEMPLATE = `
  <header class="bar">
    <div class="brand">
      <h1>拼圖桌</h1>
      <p class="hint" data-ref="hint">把碎片拖到板上，靠近正確位置會自動吸附。</p>
    </div>
    <div class="ctrl">
      <div class="group"><span class="lbl">圖片</span><div class="thumbs" data-ref="thumbs"></div></div>
      <div class="group"><span class="lbl">片數</span><div class="seg" data-ref="levels"></div></div>
      <div class="group"><span class="lbl">工具</span>
        <div class="tools">
          <button data-ref="btnPreview" aria-pressed="false">對照原圖</button>
          <button data-ref="btnArrange">整理碎片</button>
          <button data-ref="btnNew" class="primary">重新打散</button>
        </div>
      </div>
    </div>
    <div class="stats">
      <div class="stat"><span class="lbl">時間</span><b data-ref="time">00:00</b></div>
      <div class="stat"><span class="lbl">進度</span><b data-ref="prog">0 / 0</b></div>
      <div class="stat"><span class="lbl">本難度最佳</span><b data-ref="best">—</b></div>
      <div class="meter" aria-hidden="true"><i data-ref="bar"></i></div>
    </div>
  </header>
  <main class="table" data-ref="table">
    <canvas data-ref="cv" aria-label="拼圖桌面，拖曳碎片到中間的板上"></canvas>
    <div class="done" data-ref="done" hidden>
      <div class="card" role="dialog" aria-label="完成！">
        <h2 data-ref="doneTitle">完成！</h2>
        <p data-ref="doneText"></p>
        <div class="row">
          <button data-ref="btnAgain" class="primary">再玩一次</button>
          <button data-ref="btnClose">欣賞成品</button>
        </div>
      </div>
    </div>
  </main>
  <input type="file" data-ref="file" accept="image/*" class="sr" tabindex="-1" aria-hidden="true">
`;

const REF_NAMES = [
  'hint', 'thumbs', 'levels', 'btnPreview', 'btnArrange', 'btnNew', 'time', 'prog', 'best', 'bar',
  'table', 'cv', 'done', 'doneTitle', 'doneText', 'btnAgain', 'btnClose', 'file',
] as const;

export type JigsawRefName = (typeof REF_NAMES)[number];

export type JigsawRefs = Record<JigsawRefName, HTMLElement> & {
  cv: HTMLCanvasElement;
  file: HTMLInputElement;
  btnPreview: HTMLButtonElement;
  btnArrange: HTMLButtonElement;
  btnNew: HTMLButtonElement;
  btnAgain: HTMLButtonElement;
  btnClose: HTMLButtonElement;
};

export function buildJigsawDom(doc: Document): { root: HTMLElement; refs: JigsawRefs } {
  const root = doc.createElement('div');
  root.className = 'jigsaw-root app';
  root.dataset.testid = 'jigsaw';
  root.innerHTML = TEMPLATE;
  const refs = {} as Record<JigsawRefName, HTMLElement>;
  for (const name of REF_NAMES) {
    const el = root.querySelector<HTMLElement>(`[data-ref="${name}"]`);
    if (!el) throw new Error(`jigsaw 畫面缺少元素：${name}`);
    refs[name] = el;
  }
  return { root, refs: refs as JigsawRefs };
}
