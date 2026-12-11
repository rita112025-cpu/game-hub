import { vi } from 'vitest';
import type { FakeAudioContext } from './fake-audio';

// 殘留探針：記錄 RAF、window/document 事件監聽、計時器與音訊節點，
// 給 adapter 生命週期測試檢查 unmount 後是否全部歸零。
// 計時器用 vi.useFakeTimers 計數；RAF 由這裡接管並可手動推進。

type Listener = EventListenerOrEventListenerObject;

const JSDOM_FRAME_MS = Math.ceil(1000 / 60);

export interface ResidueProbe {
  /** 執行目前排隊中的 RAF 一次。 */
  flushFrame(now: number): void;
  readonly pendingFrames: number;
  /** window 與 document 上目前掛著的事件監聽數。 */
  readonly listenerCount: number;
  /**
   * 遊戲留下的計時器數。jsdom 的渲染排程（focus 等觸發，1000/60 ms）也走 setTimeout，
   * 所以讀取前先把時間推進一幀讓它跑完；遊戲自己的短計時器請避免短於一幀。
   */
  readonly pendingTimers: number;
  /** 尚未被立即停止、也還沒自然結束的振盪器數。 */
  liveOscillators(contexts: readonly FakeAudioContext[]): number;
  restore(): void;
}

function trackListeners(target: EventTarget, live: Set<string>, ids: WeakMap<object, number>): () => void {
  const add = target.addEventListener.bind(target);
  const remove = target.removeEventListener.bind(target);
  let next = 0;
  const keyOf = (type: string, listener: Listener | null, options?: boolean | EventListenerOptions): string => {
    const fn = listener as object;
    if (!ids.has(fn)) ids.set(fn, ++next);
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    return `${type}|${ids.get(fn)}|${capture}`;
  };
  const owner = target as EventTarget & Record<'addEventListener' | 'removeEventListener', unknown>;
  const ownAdd = Object.getOwnPropertyDescriptor(owner, 'addEventListener');
  const ownRemove = Object.getOwnPropertyDescriptor(owner, 'removeEventListener');
  owner.addEventListener = (type: string, listener: Listener | null, options?: boolean | AddEventListenerOptions) => {
    if (listener) live.add(keyOf(type, listener, options));
    add(type, listener, options);
  };
  owner.removeEventListener = (type: string, listener: Listener | null, options?: boolean | EventListenerOptions) => {
    if (listener) live.delete(keyOf(type, listener, options));
    remove(type, listener, options);
  };
  // jsdom 環境下 window 的方法可能是自有屬性，要還原成原本的描述子而不是直接刪掉
  const restoreProp = (name: 'addEventListener' | 'removeEventListener', desc?: PropertyDescriptor): void => {
    if (desc) Object.defineProperty(owner, name, desc);
    else delete (owner as Partial<typeof owner>)[name];
  };
  return () => {
    restoreProp('addEventListener', ownAdd);
    restoreProp('removeEventListener', ownRemove);
  };
}

export function installResidueProbe(): ResidueProbe {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });

  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 0;
  const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    const id = ++nextFrame;
    frames.set(id, cb);
    return id;
  });
  const caf = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    frames.delete(id);
  });

  const live = new Set<string>();
  const ids = new WeakMap<object, number>();
  const untrackWindow = trackListeners(window, live, ids);
  const untrackDocument = trackListeners(document, live, ids);

  return {
    flushFrame(now) {
      const batch = [...frames.values()];
      frames.clear();
      batch.forEach((cb) => cb(now));
    },
    get pendingFrames() {
      return frames.size;
    },
    get listenerCount() {
      return live.size;
    },
    get pendingTimers() {
      vi.advanceTimersByTime(JSDOM_FRAME_MS);
      return vi.getTimerCount();
    },
    liveOscillators(contexts) {
      return contexts.flatMap((c) => c.oscillators).filter((o) => !o.stoppedNow).length;
    },
    restore() {
      untrackWindow();
      untrackDocument();
      raf.mockRestore();
      caf.mockRestore();
      vi.useRealTimers();
    },
  };
}
