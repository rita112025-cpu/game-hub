// 遊戲介面契約（CLAUDE.md 第 5 節）。欄位與語意照文件，不得增刪。
import type { HubAudio } from '../common/audio';
import type { GameStorage } from '../common/storage';
import type { ThemeToken } from '../common/theme';

export type { GameStorage, HubAudio, ThemeToken };

/** 給選單顯示的進度摘要；各欄位依遊戲有無該概念選填。 */
export interface GameProgress {
  /** 星數制遊戲：已得星數／可得總星數（關卡無上限的遊戲省略 total）。 */
  stars?: { earned: number; total?: number };
  /** 關卡制遊戲：已到達（解鎖）關卡／總關卡數（關卡無上限的遊戲省略 total）。 */
  levels?: { reached: number; total?: number };
  /** 最佳紀錄，unit 例如「分」「秒」。 */
  best?: { value: number; unit: string };
}

export interface GameAdapter {
  /** 例：'bingo'，同時是路由 #/game/<id> 與存檔命名空間。 */
  readonly id: string;
  /** 中文顯示名。 */
  readonly title: string;
  /** 主題強調色。 */
  readonly accent: string;
  mount(host: HTMLElement, ctx: GameContext): Promise<void>;
  /**
   * 清 DOM、停 RAF、解鍵盤、停音效、存進度。
   * 必須可重複呼叫（mount 尚未完成就離開時，殼層會在 mount 結束後再呼叫一次）。
   */
  unmount(): void;
  /** 讀取給選單顯示（星數、關卡、最佳紀錄）；不需先 mount。 */
  progress(): GameProgress;
}

export interface GameContext {
  storage: GameStorage;
  audio: HubAudio;
  theme: ThemeToken;
  /** 遊戲內「返回選單」。 */
  onExit(): void;
}

/** 建立 adapter 時注入的依賴；storage 與 mount 時 ctx.storage 是同一個實例。 */
export interface AdapterDeps {
  storage: GameStorage;
}

export type AdapterFactory = (deps: AdapterDeps) => GameAdapter;
