import './styles.css';
import { MENU_HREF, gameHref, startRouter, type Route } from './router';

// S1 暫用的最小遊戲描述；S3 改為 types.ts 的 GameAdapter 與 registry.ts。
interface ShellGame {
  id: string;
  title: string;
  accent: string;
  summary: string;
  mount(host: HTMLElement): void;
  unmount(): void;
}

const placeholder: ShellGame = {
  id: 'placeholder',
  title: '示範遊戲',
  accent: '#7cc8ff',
  summary: '骨架測試用，尚未接入真正的遊戲',
  mount(host) {
    const box = document.createElement('div');
    box.className = 'placeholder-game';
    box.dataset.testid = 'placeholder-game';
    box.textContent = '遊戲區（之後由各遊戲 adapter 掛載）';
    host.append(box);
  },
  unmount() {
    // S1 無資源需釋放；殼層會清空 host。
  },
};

const GAMES: readonly ShellGame[] = [placeholder];

function requireElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`找不到元素 #${id}`);
  return el as T;
}

const menuEl = requireElement<HTMLElement>('menu');
const listEl = requireElement<HTMLUListElement>('game-list');
const gameViewEl = requireElement<HTMLElement>('game-view');
const gameTitleEl = requireElement<HTMLHeadingElement>('game-title');
const gameHostEl = requireElement<HTMLDivElement>('game-host');
const backBtn = requireElement<HTMLButtonElement>('back-to-menu');

function renderMenuCards(): void {
  listEl.replaceChildren(
    ...GAMES.map((game) => {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.className = 'game-card';
      link.href = gameHref(game.id);
      link.dataset.gameId = game.id;
      link.style.setProperty('--card-accent', game.accent);
      const title = document.createElement('h2');
      title.className = 'game-card-title';
      title.textContent = game.title;
      const meta = document.createElement('p');
      meta.className = 'game-card-meta';
      meta.textContent = game.summary;
      link.append(title, meta);
      li.append(link);
      return li;
    }),
  );
}

let activeGame: ShellGame | null = null;
let cameFromMenu = false;

function leaveCurrent(): void {
  if (!activeGame) return;
  activeGame.unmount();
  activeGame = null;
  gameHostEl.replaceChildren();
}

function render(route: Route): void {
  if (route.name === 'game') {
    const game = GAMES.find((g) => g.id === route.id);
    if (!game) {
      window.location.replace(MENU_HREF);
      return;
    }
    menuEl.hidden = true;
    gameViewEl.hidden = false;
    gameTitleEl.textContent = game.title;
    document.title = `${game.title}｜遊戲合集`;
    activeGame = game;
    game.mount(gameHostEl);
    backBtn.focus({ preventScroll: true });
    return;
  }
  gameViewEl.hidden = true;
  menuEl.hidden = false;
  document.title = '遊戲合集';
  cameFromMenu = true;
}

// 從選單進來就退回上一頁，讓瀏覽器返回鍵與按鈕行為一致；直連遊戲頁則替換成選單。
backBtn.addEventListener('click', () => {
  if (cameFromMenu) window.history.back();
  else window.location.replace(MENU_HREF);
});

renderMenuCards();
startRouter(window, { leave: leaveCurrent, render });
