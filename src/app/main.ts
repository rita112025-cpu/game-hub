import './styles.css';
import { createAudioEngine } from '../common/audio';
import { createGameStorage, type GameStorage } from '../common/storage';
import { createRegistry, GAME_ENTRIES } from './registry';
import { createShell } from './shell';

function requireElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`找不到元素 #${id}`);
  return el as T;
}

const storages = new Map<string, GameStorage>();
const storageFor = (id: string): GameStorage => {
  let storage = storages.get(id);
  if (!storage) {
    storage = createGameStorage(id);
    storages.set(id, storage);
  }
  return storage;
};

createShell({
  win: window,
  elements: {
    menu: requireElement('menu'),
    list: requireElement('game-list'),
    gameView: requireElement('game-view'),
    gameTitle: requireElement('game-title'),
    gameHost: requireElement('game-host'),
    backButton: requireElement<HTMLButtonElement>('back-to-menu'),
  },
  registry: createRegistry(GAME_ENTRIES, storageFor),
  audio: createAudioEngine(),
  storageFor,
}).start();
