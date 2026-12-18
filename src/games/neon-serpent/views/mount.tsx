// React 畫面的掛載點（原碼 src/main.tsx）。只由 adapter 動態載入，選單首頁不會載入 React。
import './neon-serpent.css';
import { createRoot, type Root } from 'react-dom/client';
import type { HubAudio } from '../../../common/audio';
import type { GameStorage } from '../../../common/storage';
import App from './App';
import { disposeAudio, initAudio } from './audio/core';
import { Music } from './audio/music';
import { bindStorage } from './storage';

export interface NeonMount {
  unmount(): void;
}

export function mountNeonSerpent(container: HTMLElement, storage: GameStorage, audio: HubAudio): NeonMount {
  bindStorage(storage);
  initAudio(audio);
  let root: Root | null = createRoot(container);
  root.render(<App />);
  return {
    unmount() {
      if (!root) return;
      // 先卸載 React：各 hook 的 effect 清除函式會停掉遊戲計時、鍵盤與可見度監聽、特效計時與配樂
      root.unmount();
      root = null;
      Music.dispose();
      disposeAudio();
      bindStorage(null);
    },
  };
}
