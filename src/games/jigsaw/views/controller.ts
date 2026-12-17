// 遊戲流程、拖曳、工具列與上傳。搬移自 jigsaw-puzzle index.html：
// readColors（L207–L208）、layout/relayout（L245–L285 的畫布部分）、newGame（L288–L303）、startTimer／updateStats／finish（L304–L321）、
// req（L324）、指標操作（L358–L387）、控制項與上傳（L390–L426）、主題與縮放監聽（L428–L435）。
// 文字、時序（統計 500 ms、完成畫面延遲 450 ms、縮放防抖 60 ms、閃光 500 ms）照舊。
import type { GameStorage } from '../../../common/storage';
import type { TimerScope } from '../../../common/timer';
import { canvasMaker, DEFAULT_IMAGE, IMAGES, type MakeCanvas } from '../data/images';
import { arrange as arrangePieces, clampAll, computeLayout, dragTo, scatter, type BoardLayout } from '../engine/layout';
import { allPlaced, createPieces, cropFor, trySnap, type Crop, type Piece } from '../engine/pieces';
import { DEFAULT_COLS, DEFAULT_ROWS, FINISH_DELAY_MS, fmt, LEVELS, RELAYOUT_DEBOUNCE_MS, STATS_INTERVAL_MS, type Random } from '../engine/rules';
import { bestKey, formatBest, isNewBest, parseBest } from '../engine/save';
import type { JigsawRefs } from './dom';
import { drawTable, makeFelt, renderSprites, type PictureSource, type Sprite, type ThemeColors } from './render';

export interface ControllerDeps {
  root: HTMLElement;
  refs: JigsawRefs;
  storage: GameStorage;
  timers: TimerScope;
  win: Window & typeof globalThis;
  random: Random;
  now?: () => number;
}

export interface JigsawController {
  start(): void;
  /** 停止繪製排程、計時與所有監聽，釋放上傳圖片網址（unmount 用）。 */
  dispose(): void;
}

interface Drag {
  pc: Piece;
  dx: number;
  dy: number;
  id: number;
}

export function createJigsawController({ root, refs, storage, timers, win, random, now = () => win.performance.now() }: ControllerDeps): JigsawController {
  const doc = root.ownerDocument;
  const mk: MakeCanvas = canvasMaker(doc);
  const ctx = refs.cv.getContext('2d');
  const hit = mk(1, 1).getContext('2d');
  if (!ctx || !hit) throw new Error('無法建立 canvas 2D 繪圖環境');

  const S = {
    img: null as PictureSource | null,
    key: DEFAULT_IMAGE,
    cols: DEFAULT_COLS,
    rows: DEFAULT_ROWS,
    pieces: [] as Piece[],
    L: null as BoardLayout | null,
    preview: false,
    started: 0,
    elapsed: 0,
    done: false,
    drag: null as Drag | null,
    flash: null as { pc: Piece; t: number } | null,
    crop: null as Crop | null,
  };
  const sprites = new Map<Piece, Sprite>();
  let dpr = 1;
  let raf = 0;
  let statsTimer: number | null = null;
  let relayoutTimer: number | null = null;
  let customUrl: string | null = null;
  let disposed = false;
  let colors: ThemeColors = { mat: '', board: '', 'board-line': '', accent: '' };
  const felt = makeFelt(ctx, mk);
  const listeners = new AbortController();
  const { signal } = listeners;
  const mq = win.matchMedia?.('(prefers-color-scheme: dark)') ?? null;
  let observer: ResizeObserver | null = null;

  /* ---------- 主題與繪製 ---------- */
  function readColors(): void {
    const cs = win.getComputedStyle(root);
    const read = (k: keyof ThemeColors): string => cs.getPropertyValue('--' + k).trim();
    colors = { mat: read('mat'), board: read('board'), 'board-line': read('board-line'), accent: read('accent') };
  }

  function draw(): void {
    const { L, img, crop } = S;
    if (!L || !L.s || !img || !crop) return;
    const flashing = drawTable(
      ctx!,
      {
        L, dpr, cols: S.cols, rows: S.rows, pieces: S.pieces, sprites, img, crop,
        preview: S.preview, dragging: S.drag?.pc ?? null, flash: S.flash, colors, felt,
      },
      now(),
    );
    if (flashing) req();
    else S.flash = null;
  }

  function req(): void {
    if (!raf && !disposed)
      raf = win.requestAnimationFrame(() => {
        raf = 0;
        draw();
      });
  }

  /* ---------- 排版 ---------- */
  function layout(): void {
    const rc = refs.table.getBoundingClientRect();
    dpr = Math.min(2, win.devicePixelRatio || 1);
    refs.cv.width = Math.round(rc.width * dpr);
    refs.cv.height = Math.round(rc.height * dpr);
    S.L = computeLayout(rc.width, rc.height, S.cols, S.rows);
  }

  function renderPieces(): void {
    if (!S.L || !S.img || !S.crop) return;
    renderSprites(S.pieces, sprites, { s: S.L.s, cols: S.cols, rows: S.rows, crop: S.crop, img: S.img, dpr, mk });
  }

  function relayout(): void {
    if (!S.pieces.length || !S.img) return;
    const wasLand = S.L?.land;
    layout();
    renderPieces();
    const L = S.L!;
    if (wasLand !== L.land) scatter(S.pieces.filter((p) => !p.placed), L, random);
    else clampAll(S.pieces, L);
    draw();
  }

  /* ---------- 遊戲流程 ---------- */
  function stopStats(): void {
    if (statsTimer !== null) timers.clearInterval(statsTimer);
    statsTimer = null;
  }

  function newGame(): void {
    const img = S.img;
    if (!img) return;
    const iw = (img as HTMLImageElement).naturalWidth || img.width,
      ih = (img as HTMLImageElement).naturalHeight || img.height;
    S.crop = cropFor(iw, ih, S.cols, S.rows);
    S.pieces = createPieces(S.cols, S.rows, random);
    sprites.clear();
    S.done = false;
    S.started = 0;
    S.elapsed = 0;
    S.drag = null;
    stopStats();
    refs.done.hidden = true;
    layout();
    renderPieces();
    scatter(S.pieces, S.L!, random);
    updateStats();
    draw();
  }

  function startTimer(): void {
    S.started = now();
    statsTimer = timers.setInterval(updateStats, STATS_INTERVAL_MS);
  }

  function updateStats(): void {
    const total = S.pieces.length,
      done = S.pieces.filter((p) => p.placed).length;
    if (S.started && !S.done) S.elapsed = now() - S.started;
    refs.time.textContent = fmt(S.elapsed);
    refs.prog.textContent = done + ' / ' + total;
    refs.bar.style.width = (total ? (done / total) * 100 : 0) + '%';
    refs.best.textContent = formatBest(storage.getItem(bestKey(S.cols, S.rows)));
  }

  function finish(): void {
    S.done = true;
    stopStats();
    S.elapsed = now() - S.started;
    const key = bestKey(S.cols, S.rows);
    const prev = parseBest(storage.getItem(key)),
      isBest = isNewBest(prev, S.elapsed);
    if (isBest) storage.setItem(key, String(Math.round(S.elapsed)));
    updateStats();
    refs.doneText.textContent =
      `${S.pieces.length} 片，用時 ${fmt(S.elapsed)}` + (isBest ? '。這是這個難度的新紀錄。' : `。最佳紀錄 ${fmt(prev)}。`);
    timers.setTimeout(() => {
      refs.done.hidden = false;
      refs.btnAgain.focus();
    }, FINISH_DELAY_MS);
  }

  /* ---------- 指標操作 ---------- */
  const cv = refs.cv;
  function pt(e: PointerEvent): { x: number; y: number } {
    const r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function pieceAt(x: number, y: number): number {
    const L = S.L;
    if (!L) return -1;
    for (let i = S.pieces.length - 1; i >= 0; i--) {
      const pc = S.pieces[i],
        sp = sprites.get(pc);
      if (pc.placed || !sp) continue;
      if (hit!.isPointInPath(sp.path, x - (L.bx + pc.ux * L.s - sp.pad), y - (L.by + pc.uy * L.s - sp.pad))) return i;
    }
    return -1;
  }

  cv.addEventListener(
    'pointerdown',
    (e) => {
      const L = S.L;
      if (S.done || S.drag || !L) return;
      const { x, y } = pt(e),
        i = pieceAt(x, y);
      if (i < 0) return;
      const pc = S.pieces.splice(i, 1)[0];
      S.pieces.push(pc);
      S.drag = { pc, dx: x - (L.bx + pc.ux * L.s), dy: y - (L.by + pc.uy * L.s), id: e.pointerId };
      cv.setPointerCapture?.(e.pointerId);
      cv.style.cursor = 'grabbing';
      if (!S.started) startTimer();
      req();
    },
    { signal },
  );

  cv.addEventListener(
    'pointermove',
    (e) => {
      const { x, y } = pt(e),
        d = S.drag;
      if (d && d.id === e.pointerId && S.L) {
        dragTo(d.pc, x - d.dx, y - d.dy, S.L);
        req();
      } else if (e.pointerType === 'mouse' && !S.done) cv.style.cursor = pieceAt(x, y) >= 0 ? 'grab' : 'default';
    },
    { signal },
  );

  function drop(e: PointerEvent): void {
    const d = S.drag;
    if (!d || d.id !== e.pointerId) return;
    S.drag = null;
    cv.style.cursor = 'grab';
    const pc = d.pc;
    if (trySnap(pc)) {
      S.flash = { pc, t: now() };
      updateStats();
      if (allPlaced(S.pieces)) finish();
    }
    req();
  }
  cv.addEventListener('pointerup', drop, { signal });
  cv.addEventListener('pointercancel', drop, { signal });

  /* ---------- 圖片與控制項 ---------- */
  const thumbs = refs.thumbs;
  function setImage(img: PictureSource, key: string): void {
    S.img = img;
    S.key = key;
    thumbs.querySelectorAll<HTMLElement>('.thumb[data-key]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.key === key)));
    newGame();
  }

  function thumbFor(src: PictureSource, key: string, name: string): HTMLButtonElement {
    const b = doc.createElement('button');
    b.className = 'thumb';
    b.dataset.key = key;
    b.title = name;
    b.setAttribute('aria-label', '圖片：' + name);
    const t = mk(116, 80);
    t.getContext('2d')?.drawImage(src, 0, 0, (src as HTMLImageElement).naturalWidth || src.width, (src as HTMLImageElement).naturalHeight || src.height, 0, 0, 116, 80);
    const im = doc.createElement('img');
    im.alt = '';
    im.src = t.toDataURL('image/jpeg', 0.8);
    b.append(im);
    b.addEventListener('click', () => setImage(src, key), { signal });
    return b;
  }

  const pics: Record<string, HTMLCanvasElement> = {};
  IMAGES.forEach((m) => {
    pics[m.key] = m.make(mk);
    thumbs.append(thumbFor(pics[m.key], m.key, m.name));
  });
  const add = doc.createElement('button');
  add.className = 'thumb add';
  add.textContent = '＋上傳';
  add.setAttribute('aria-label', '上傳自己的圖片');
  add.addEventListener('click', () => refs.file.click(), { signal });
  thumbs.append(add);

  function revokeCustom(): void {
    if (customUrl) win.URL.revokeObjectURL(customUrl);
    customUrl = null;
  }

  function loadFile(file: File | undefined | null): void {
    if (!file) return;
    const hint = refs.hint;
    if (!file.type.startsWith('image/')) {
      hint.textContent = '這不是圖片檔，請選 JPG、PNG 或 WebP。';
      hint.classList.add('err');
      return;
    }
    const url = win.URL.createObjectURL(file),
      img = new win.Image();
    img.onload = () => {
      if (disposed) {
        win.URL.revokeObjectURL(url);
        return;
      }
      hint.textContent = '已載入你的圖片，開始拼吧。';
      hint.classList.remove('err');
      const old = thumbs.querySelector('[data-key="custom"]');
      if (old) old.remove();
      revokeCustom();
      customUrl = url;
      thumbs.insertBefore(thumbFor(img, 'custom', file.name), add);
      setImage(img, 'custom');
    };
    img.onerror = () => {
      win.URL.revokeObjectURL(url);
      if (disposed) return;
      hint.textContent = '這張圖片無法讀取，請換一張 JPG 或 PNG。';
      hint.classList.add('err');
    };
    img.src = url;
  }

  refs.file.addEventListener(
    'change',
    () => {
      loadFile(refs.file.files?.[0]);
      refs.file.value = '';
    },
    { signal },
  );
  refs.table.addEventListener('dragover', (e) => e.preventDefault(), { signal });
  refs.table.addEventListener(
    'drop',
    (e) => {
      e.preventDefault();
      loadFile(e.dataTransfer?.files[0]);
    },
    { signal },
  );

  const levels = refs.levels;
  LEVELS.forEach(([c, r]) => {
    const b = doc.createElement('button');
    b.textContent = String(c * r);
    b.setAttribute('aria-label', `${c * r} 片（${c}×${r}）`);
    b.setAttribute('aria-pressed', String(c === S.cols && r === S.rows));
    b.addEventListener(
      'click',
      () => {
        S.cols = c;
        S.rows = r;
        levels.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        newGame();
      },
      { signal },
    );
    levels.append(b);
  });

  refs.btnPreview.addEventListener(
    'click',
    () => {
      S.preview = !S.preview;
      refs.btnPreview.setAttribute('aria-pressed', String(S.preview));
      req();
    },
    { signal },
  );
  refs.btnArrange.addEventListener(
    'click',
    () => {
      if (!S.L) return;
      const order = arrangePieces(S.pieces, S.L);
      if (!order) return;
      S.pieces = order;
      req();
    },
    { signal },
  );
  refs.btnNew.addEventListener('click', newGame, { signal });
  refs.btnAgain.addEventListener('click', newGame, { signal });
  refs.btnClose.addEventListener('click', () => (refs.done.hidden = true), { signal });

  const onTheme = (): void => {
    readColors();
    req();
  };

  return {
    start() {
      readColors();
      mq?.addEventListener?.('change', onTheme);
      if (typeof win.ResizeObserver !== 'undefined') {
        observer = new win.ResizeObserver(() => {
          if (relayoutTimer !== null) timers.clearTimeout(relayoutTimer);
          relayoutTimer = timers.setTimeout(() => {
            relayoutTimer = null;
            relayout();
          }, RELAYOUT_DEBOUNCE_MS);
        });
        observer.observe(refs.table);
      }
      doc.fonts?.ready?.then(
        () => {
          if (!disposed) relayout();
        },
        () => undefined,
      );
      setImage(pics[DEFAULT_IMAGE], DEFAULT_IMAGE);
    },
    dispose() {
      disposed = true;
      if (raf) win.cancelAnimationFrame(raf);
      raf = 0;
      stopStats();
      listeners.abort();
      mq?.removeEventListener?.('change', onTheme);
      observer?.disconnect();
      observer = null;
      revokeCustom();
    },
  };
}
