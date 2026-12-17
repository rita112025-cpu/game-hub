// 畫面骨架。搬移自 night-market-marbles index.html L128–L158，文字照舊；id 改成 data-ref，避免與 hub 撞名。
// 原碼直接放在 body 下的兩塊（.side、.board-wrap）改包在 .marbles-layout 內。

const TEMPLATE = `
<div class="marbles-layout">
  <div class="side">
    <header>
      <h1>夜市彈珠台</h1>
      <span class="sub">連擊加倍 · 金珠 ×3 · 中央杯再送 2 顆</span>
    </header>

    <div class="hud">
      <div class="stat"><div class="k">分數</div><div class="v" data-ref="score">0</div></div>
      <div class="stat"><div class="k">剩餘彈珠</div><div class="v" data-ref="left">10</div></div>
      <div class="stat"><div class="k">最高分</div><div class="v" data-ref="best">0</div></div>
    </div>

    <div class="controls">
      <div class="meter" aria-hidden="true"><i data-ref="meter"></i></div>
      <button type="button" data-ref="pull" aria-label="按住蓄力，放開發射">拉桿</button>
    </div>
    <div class="hint">點畫面或空白鍵拉桿 · 連發連擊 ×5 · 好運加倍 ×2</div>
  </div>

  <div class="board-wrap">
    <canvas data-ref="cv" width="360" height="620" aria-label="彈珠台遊戲畫面"></canvas>
    <div class="combo" data-ref="combo" hidden><b data-ref="comboMult">×2</b><span data-ref="comboLabel">連擊 2</span></div>
    <div class="fever" data-ref="fever" hidden aria-hidden="true"><i data-ref="feverFill"></i></div>
    <div class="toast" data-ref="toast"></div>
    <div class="overlay" data-ref="overlay">
      <h2 data-ref="ovTitle">十顆彈珠，賭一晚手氣</h2>
      <div class="big" data-ref="ovScore" hidden>0</div>
      <p data-ref="ovText">按住拉桿蓄力，放開發射。<br>快速連發會疊加連擊倍率，金珠一顆抵三顆；敲進中央 500 杯，老闆再送你 2 顆。</p>
      <button type="button" data-ref="startBtn">開始</button>
    </div>
  </div>
</div>
`;

const REF_NAMES = [
  'score', 'left', 'best', 'meter', 'pull', 'cv', 'combo', 'comboMult', 'comboLabel', 'fever', 'feverFill', 'toast',
  'overlay', 'ovTitle', 'ovScore', 'ovText', 'startBtn',
] as const;

export type MarblesRefName = (typeof REF_NAMES)[number];

export type MarblesRefs = Record<MarblesRefName, HTMLElement> & {
  cv: HTMLCanvasElement;
  pull: HTMLButtonElement;
  startBtn: HTMLButtonElement;
};

export function buildMarblesDom(doc: Document): { root: HTMLElement; refs: MarblesRefs } {
  const root = doc.createElement('div');
  root.className = 'marbles-root';
  root.dataset.testid = 'marbles';
  root.innerHTML = TEMPLATE;
  const refs = {} as Record<MarblesRefName, HTMLElement>;
  for (const name of REF_NAMES) {
    const el = root.querySelector<HTMLElement>(`[data-ref="${name}"]`);
    if (!el) throw new Error(`marbles 畫面缺少元素：${name}`);
    refs[name] = el;
  }
  return { root, refs: refs as MarblesRefs };
}
