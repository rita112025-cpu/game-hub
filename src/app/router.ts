// 自寫 hash 路由：#/ 為選單，#/game/<id> 為遊戲頁。

export type Route = { name: 'menu' } | { name: 'game'; id: string };

const GAME_PATTERN = /^#\/game\/([^/?#]+)\/?$/;

export function parseHash(hash: string): Route {
  const match = GAME_PATTERN.exec(hash);
  if (!match) return { name: 'menu' };
  try {
    return { name: 'game', id: decodeURIComponent(match[1]) };
  } catch {
    return { name: 'menu' };
  }
}

export function gameHref(id: string): string {
  return `#/game/${encodeURIComponent(id)}`;
}

export const MENU_HREF = '#/';

export interface RouterHandlers {
  /** 離開目前畫面前呼叫（遊戲頁在此 unmount）。 */
  leave(): void;
  /** 顯示新路由。 */
  render(route: Route): void;
}

/** 啟動路由並立即渲染目前的 hash；回傳停止函式。 */
export function startRouter(win: Window, handlers: RouterHandlers): () => void {
  let started = false;

  const apply = (): void => {
    if (started) handlers.leave();
    started = true;
    handlers.render(parseHash(win.location.hash));
  };

  win.addEventListener('hashchange', apply);
  apply();
  return () => win.removeEventListener('hashchange', apply);
}
