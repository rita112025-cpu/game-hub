import { compile } from 'tailwindcss';
import twTheme from 'tailwindcss/theme.css?raw';
import twUtilities from 'tailwindcss/utilities.css?raw';
import { describe, expect, it } from 'vitest';

// neon-serpent 的 Tailwind 工具類（.flex、.hidden …）沒有範圍前綴，而動態載入的 CSS 離開遊戲後仍留在頁面上。
// Tailwind 只掃描 neon-serpent 的檔案（@source），所以它產生的 class 一定出現在 neon 原始碼的 class 字串裡；
// 這裡把那些字串交給 Tailwind 編譯，取得實際會產生的工具類，確認和 hub 殼層、其他遊戲用到的 class 沒有交集；
// 未來接入的遊戲也會被這個測試擋下。

// 以 Vite 的 import.meta.glob 讀原始碼（不需要 node 型別）；鍵是 /src/... 的路徑
const SOURCES = import.meta.glob<string>('/src/**/*.{ts,tsx,css}', { query: '?raw', import: 'default', eager: true });
const INDEX_HTML = Object.values(import.meta.glob<string>('/index.html', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const NEON = '/src/games/neon-serpent/';

const isNeon = (path: string): boolean => path.startsWith(NEON);
const entries = (test: (path: string) => boolean): Array<[string, string]> => Object.entries(SOURCES).filter(([path]) => test(path));

/** neon 的 TSX/TS 裡所有可能被 Tailwind 當成 class 的字串（className 與共用的 class 常數）。 */
function neonCandidates(): Set<string> {
  const out = new Set<string>();
  for (const [, text] of entries((p) => isNeon(p) && /\.tsx?$/.test(p))) {
    for (const m of text.matchAll(/(['"`])([^'"`\n]*)\1/g)) {
      m[2].split(/\s+/).forEach((token) => token && out.add(token.replace(/\$\{[^}]*\}/g, '')));
    }
  }
  return out;
}

/** hub 殼層與其他遊戲實際掛在元素上、或在 CSS 裡當 class 選擇器的名稱。 */
function otherClasses(): Set<string> {
  const out = new Set<string>();
  for (const [path, text] of entries((p) => !isNeon(p))) {
    if (path.endsWith('.css')) {
      for (const m of text.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)) out.add(m[1]);
      continue;
    }
    const lists = [
      ...text.matchAll(/(?:className|class)\s*[=:]\s*(['"`])([^'"`]*)\1/g),
      ...text.matchAll(/classList\.(?:add|toggle|remove|replace)\(([^)]*)\)/g),
      ...text.matchAll(/class=\\?"([^"\\]*)/g),
    ];
    for (const m of lists) {
      const raw = m[2] ?? m[1];
      for (const token of raw.matchAll(/[a-zA-Z_][\w-]*/g)) out.add(token[0]);
    }
  }
  for (const m of INDEX_HTML.matchAll(/class="([^"]*)"/g)) m[1].split(/\s+/).forEach((c) => out.add(c));
  return out;
}

const TAILWIND_FILES: Record<string, string> = { 'tailwindcss/theme.css': twTheme, 'tailwindcss/utilities.css': twUtilities };
const neonFile = (name: string): string => SOURCES[`${NEON}views/${name}`] ?? '';

/** 以 neon 的主題設定編譯 Tailwind 工具類，回傳實際產生的 class 名稱。 */
async function generatedUtilities(candidates: Set<string>): Promise<Set<string>> {
  const neonCss = neonFile('neon-serpent.css');
  const theme = neonCss.match(/@theme\s*\{[^}]*\}/)?.[0] ?? '';
  const input = `@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);\n${theme}`;
  const compiler = await compile(input, {
    base: '/',
    loadStylesheet: async (id) => {
      const content = TAILWIND_FILES[id];
      if (content === undefined) throw new Error(`未預期的 @import：${id}`);
      return { path: id, base: '/', content };
    },
  });
  const css = compiler.build([...candidates]);
  const out = new Set<string>();
  for (const m of css.matchAll(/\.((?:[a-zA-Z_-]|\\.)(?:[\w-]|\\.)*)/g)) out.add(m[1].replace(/\\(.)/g, '$1'));
  return out;
}

describe('neon-serpent 樣式隔離', () => {
  it('Tailwind 產生的工具類與 hub、其他遊戲的 class 沒有交集', async () => {
    const utilities = await generatedUtilities(neonCandidates());
    // 抽查：確實產生了原碼用到的工具類
    expect(utilities.has('flex')).toBe(true);
    expect(utilities.has('bg-[#05070d]')).toBe(true);
    expect(utilities.has('font-display')).toBe(true);
    expect(utilities.size).toBeGreaterThan(100);
    const others = otherClasses();
    expect(others.size).toBeGreaterThan(50);
    expect([...utilities].filter((c) => others.has(c))).toEqual([]);
  });

  it('只掃描 neon 自己的檔案、不載入全域 preflight', () => {
    const css = neonFile('neon-serpent.css');
    expect(css).not.toMatch(/@import\s+["']tailwindcss["']/);
    expect(css).toMatch(/@import "tailwindcss\/utilities\.css" layer\(utilities\) source\(none\);/);
    expect(css).toMatch(/@source "\.\.\/";/);
    expect(css).toMatch(/@import "\.\/preflight\.scoped\.css" layer\(base\);/);
  });

  it('兩份 CSS 的每條規則都限定在 .neon-root 內', () => {
    for (const name of ['neon-serpent.css', 'preflight.scoped.css']) {
      const css = neonFile(name).replace(/\/\*[\s\S]*?\*\//g, '');
      const selectors = [...css.matchAll(/(^|[;{}])\s*([^;{}@]+?)\s*\{/g)]
        .map((m) => m[2].trim())
        .filter((sel) => !/^(from|to|\d+%)/.test(sel));
      expect(selectors.length).toBeGreaterThan(5);
      for (const group of selectors) {
        for (const sel of group.split(/,(?![^(]*\))/)) {
          expect(sel.trim(), `${name}: ${sel.trim()}`).toMatch(/^(\.neon-root\b|:where\(\.neon-root)/);
        }
      }
    }
  });
});
