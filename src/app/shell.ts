// 殼層：依路由在選單與遊戲頁之間切換，負責 adapter 的 mount/unmount 與共用資源的清理。
import type { AudioEngine, HubAudio } from '../common/audio';
import { applyTheme } from '../common/theme';
import { renderMenu } from './menu';
import type { Registry } from './registry';
import { MENU_HREF, startRouter, type Route } from './router';
import type { GameAdapter, GameStorage } from './types';

export interface ShellElements {
  menu: HTMLElement;
  list: HTMLElement;
  gameView: HTMLElement;
  gameTitle: HTMLElement;
  gameHost: HTMLElement;
  backButton: HTMLButtonElement;
}

export interface ShellOptions {
  win: Window;
  elements: ShellElements;
  registry: Registry;
  audio: AudioEngine;
  storageFor(id: string): GameStorage;
}

export interface Shell {
  start(): void;
  stop(): void;
}

export const MOUNT_ERROR_TEXT = '遊戲載入失敗，請返回選單後再試一次。';

interface ActiveGame {
  adapter: GameAdapter;
  slot: HTMLElement;
  channel: HubAudio;
  restoreTheme: () => void;
}

function safeUnmount(win: Window, adapter: GameAdapter): void {
  try {
    adapter.unmount();
  } catch (error) {
    // 回報但不中斷其餘清理
    win.reportError?.(error);
  }
}

export function createShell({ win, elements, registry, audio, storageFor }: ShellOptions): Shell {
  const { menu, list, gameView, gameTitle, gameHost, backButton } = elements;
  let active: ActiveGame | null = null;
  // 每次離開都換一代，用來辨識「mount 完成時使用者已經離開」的情況
  let generation = 0;
  let cameFromMenu = false;
  let stopRouter: (() => void) | null = null;

  const exitToMenu = (): void => {
    if (cameFromMenu) win.history.back();
    else win.location.replace(MENU_HREF);
  };

  const leave = (): void => {
    generation++;
    if (!active) return;
    const { adapter, slot, channel, restoreTheme } = active;
    active = null;
    safeUnmount(win, adapter);
    channel.stopAll();
    restoreTheme();
    slot.remove();
    gameHost.replaceChildren();
    void audio.suspend();
  };

  const showMenu = (): void => {
    gameView.hidden = true;
    menu.hidden = false;
    win.document.title = '遊戲合集';
    renderMenu(list, registry.games);
    cameFromMenu = true;
  };

  const showGame = (adapter: GameAdapter): void => {
    menu.hidden = true;
    gameView.hidden = false;
    gameTitle.textContent = adapter.title;
    win.document.title = `${adapter.title}｜遊戲合集`;

    // 每次 mount 一個獨立的 slot：過期的 mount 即使晚到也只會寫進已移除的 slot
    const slot = win.document.createElement('div');
    slot.className = 'game-slot';
    slot.tabIndex = -1;
    gameHost.append(slot);

    const theme = { accent: adapter.accent };
    const channel = audio.channel(adapter.id);
    active = { adapter, slot, channel, restoreTheme: applyTheme(gameView, theme) };
    const myGeneration = generation;

    adapter
      .mount(slot, { storage: storageFor(adapter.id), audio: channel, theme, onExit: exitToMenu })
      .then(
        () => {
          if (myGeneration !== generation) safeUnmount(win, adapter);
          else slot.focus({ preventScroll: true });
        },
        (error: unknown) => {
          safeUnmount(win, adapter);
          if (myGeneration !== generation) return;
          slot.replaceChildren();
          const message = win.document.createElement('p');
          message.className = 'game-error';
          message.setAttribute('role', 'alert');
          message.textContent = MOUNT_ERROR_TEXT;
          slot.append(message);
          win.reportError?.(error);
        },
      );
  };

  const render = (route: Route): void => {
    if (route.name === 'menu') {
      showMenu();
      return;
    }
    const adapter = registry.get(route.id);
    if (!adapter) {
      win.location.replace(MENU_HREF);
      return;
    }
    showGame(adapter);
  };

  return {
    start() {
      if (stopRouter) return;
      backButton.addEventListener('click', exitToMenu);
      stopRouter = startRouter(win, { leave, render });
    },
    stop() {
      if (!stopRouter) return;
      stopRouter();
      stopRouter = null;
      backButton.removeEventListener('click', exitToMenu);
      leave();
    },
  };
}
