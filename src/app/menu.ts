// 選單渲染：由註冊表產生遊戲卡（標題、強調色、進度摘要）。
import { gameHref } from './router';
import type { GameAdapter, GameProgress } from './types';

export const NO_PROGRESS_TEXT = '尚未遊玩';
export const PROGRESS_ERROR_TEXT = '進度讀取失敗';

export function formatProgress(progress: GameProgress): string {
  const parts: string[] = [];
  if (progress.stars) {
    const { earned, total } = progress.stars;
    parts.push(total === undefined ? `★ ${earned}` : `★ ${earned} / ${total}`);
  }
  if (progress.levels) {
    const { reached, total } = progress.levels;
    parts.push(total === undefined ? `已到第 ${reached} 關` : `第 ${reached} / ${total} 關`);
  }
  if (progress.best) parts.push(`最佳 ${progress.best.value} ${progress.best.unit}`);
  return parts.length ? parts.join(' · ') : NO_PROGRESS_TEXT;
}

function progressText(game: GameAdapter): string {
  try {
    return formatProgress(game.progress());
  } catch {
    return PROGRESS_ERROR_TEXT;
  }
}

export function renderMenu(list: HTMLElement, games: readonly GameAdapter[]): void {
  list.replaceChildren(
    ...games.map((game) => {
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
      meta.textContent = progressText(game);
      link.append(title, meta);
      li.append(link);
      return li;
    }),
  );
}
