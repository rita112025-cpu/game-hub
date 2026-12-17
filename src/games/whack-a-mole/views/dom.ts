// 畫面骨架。搬移自 garden-whack-a-mole index.html L157–L238，文字與角色 SVG 照舊；
// id 改成 data-ref，避免與 hub 撞名；<template> 改成字串常數，每個洞各放一份。
import { HOLE_COUNT } from '../engine/rules';

export const CRITTER_HTML = `
  <div class="critter">
    <svg viewBox="0 0 100 110" aria-hidden="true">
      <g class="mole-only">
        <ellipse class="fur" cx="50" cy="66" rx="40" ry="44" fill="#8b5e3c"/>
        <ellipse cx="50" cy="80" rx="24" ry="24" fill="#d9b08c"/>
        <g class="ninja-only">
          <rect x="12" y="41" width="76" height="17" rx="4" fill="#1b1b22"/>
          <path d="M86 44 L99 37 L97 51 Z M86 50 L98 56 L92 60 Z" fill="#1b1b22"/>
          <circle cx="35" cy="50" r="8" fill="#ffffff"/>
          <circle cx="65" cy="50" r="8" fill="#ffffff"/>
        </g>
        <circle cx="35" cy="50" r="6" fill="#1b120a"/>
        <circle cx="65" cy="50" r="6" fill="#1b120a"/>
        <circle cx="37" cy="48" r="2" fill="#ffffff"/>
        <circle cx="67" cy="48" r="2" fill="#ffffff"/>
        <ellipse cx="50" cy="64" rx="10" ry="7" fill="#e86f86"/>
        <rect x="45" y="70" width="10" height="8" rx="1" fill="#ffffff"/>
        <ellipse cx="22" cy="68" rx="7" ry="3" fill="#f4a3b4"/>
        <ellipse cx="78" cy="68" rx="7" ry="3" fill="#f4a3b4"/>
        <g class="gold-only">
          <path d="M30 22 L38 34 L50 18 L62 34 L70 22 L68 40 L32 40 Z" fill="#f2c230" stroke="#8a5a2b" stroke-width="2"/>
        </g>
        <g class="helmet-only">
          <path class="helmet-shell" d="M12 42 C14 6 86 6 88 42 Z" fill="#c9d1d9" stroke="#5b6670" stroke-width="3"/>
          <rect x="8" y="38" width="84" height="7" rx="3" fill="#5b6670"/>
          <path class="crack" d="M52 12 L44 22 L54 28 L45 38" stroke="#2a1a0d" stroke-width="2.5" fill="none" stroke-linejoin="round"/>
        </g>
      </g>
      <g class="clock-only">
        <circle cx="28" cy="32" r="11" fill="#d9483b"/>
        <circle cx="72" cy="32" r="11" fill="#d9483b"/>
        <circle cx="50" cy="68" r="37" fill="#d9483b"/>
        <circle cx="50" cy="68" r="29" fill="#fff6e3"/>
        <path d="M50 68 L50 48 M50 68 L64 75" stroke="#2a1a0d" stroke-width="4" stroke-linecap="round" fill="none"/>
        <circle cx="50" cy="68" r="3.5" fill="#2a1a0d"/>
      </g>
      <g class="bomb-only">
        <circle cx="50" cy="68" r="36" fill="#26262b"/>
        <circle cx="38" cy="56" r="8" fill="#55555e"/>
        <rect x="42" y="24" width="16" height="12" rx="2" fill="#55555e"/>
        <path d="M50 24 C52 14 60 10 66 12" stroke="#8a5a2b" stroke-width="3" fill="none"/>
        <circle cx="67" cy="11" r="5" fill="#f2c230"/>
        <circle cx="67" cy="11" r="2.5" fill="#d9483b"/>
      </g>
    </svg>
  </div>
`;

const TEMPLATE = `
  <div class="wrap">
    <h1>菜園打地鼠</h1>

    <div class="board" aria-live="polite">
      <div class="stat"><span>分數</span><b data-ref="score">0</b></div>
      <div class="stat"><span>時間</span><b data-ref="time">30</b></div>
      <div class="stat"><span>最高分</span><b data-ref="best">0</b></div>
    </div>

    <div class="field" data-ref="field"></div>

    <div class="legend">
      <span>地鼠 <i>+10</i></span>
      <span>金地鼠 <i>+30</i></span>
      <span>頭盔地鼠 打 2 下 <i>+25</i></span>
      <span>忍者地鼠 <i>+50</i></span>
      <span>鬧鐘 <i>+3 秒</i></span>
      <span>炸彈 <i class="neg">−20</i></span>
      <span>連擊 3 次以上分數加倍</span>
    </div>
  </div>

  <div class="overlay" data-ref="overlay">
    <div class="card">
      <h2 data-ref="ovTitle">準備好了嗎？</h2>
      <div class="big" data-ref="ovScore" hidden>0</div>
      <p data-ref="ovText">30 秒內點擊冒出來的地鼠。<br>越到後面，地鼠出現得越快。<br>別打到炸彈！</p>
      <div class="row">
        <button class="btn" data-ref="startBtn" type="button">開始</button>
        <button class="mute" data-ref="muteBtn" type="button">音效：開</button>
      </div>
    </div>
  </div>
`;

const REF_NAMES = ['score', 'time', 'best', 'field', 'overlay', 'ovTitle', 'ovScore', 'ovText', 'startBtn', 'muteBtn'] as const;

export type WamRefName = (typeof REF_NAMES)[number];

export type WamRefs = Record<WamRefName, HTMLElement> & {
  startBtn: HTMLButtonElement;
  muteBtn: HTMLButtonElement;
  holes: HTMLButtonElement[];
};

export function buildWamDom(doc: Document): { root: HTMLElement; refs: WamRefs } {
  const root = doc.createElement('div');
  root.className = 'wam-root';
  root.dataset.testid = 'whack-a-mole';
  root.innerHTML = TEMPLATE;
  const refs = {} as Record<WamRefName, HTMLElement>;
  for (const name of REF_NAMES) {
    const el = root.querySelector<HTMLElement>(`[data-ref="${name}"]`);
    if (!el) throw new Error(`whack-a-mole 畫面缺少元素：${name}`);
    refs[name] = el;
  }
  const holes: HTMLButtonElement[] = [];
  for (let i = 0; i < HOLE_COUNT; i++) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'hole';
    b.dataset.hole = String(i);
    b.setAttribute('aria-label', '洞 ' + (i + 1));
    b.innerHTML = CRITTER_HTML;
    refs.field.appendChild(b);
    holes.push(b);
  }
  return { root, refs: { ...refs, holes } as WamRefs };
}
