// 計時：requestAnimationFrame 迴圈（暫停／恢復／停止），以及可一次清光的 setTimeout／setInterval 範圍。
// unmount 時呼叫 loop.stop() 與 timers.clearAll()，之後任何 callback 都不會再觸發。

export interface FrameScheduler {
  request(callback: FrameRequestCallback): number;
  cancel(handle: number): void;
}

export type LoopState = 'idle' | 'running' | 'paused';

export interface Loop {
  readonly state: LoopState;
  /** 開始（或從暫停恢復）。第一幀 dt 為 0。 */
  start(): void;
  pause(): void;
  /** 從暫停恢復；暫停期間的時間不計入 dt。 */
  resume(): void;
  /** 停止並取消待執行的一幀；之後可再 start。 */
  stop(): void;
}

/** dtMs：與上一幀相隔的毫秒數；nowMs：RAF 時間戳。 */
export type FrameCallback = (dtMs: number, nowMs: number) => void;

function windowScheduler(): FrameScheduler {
  return {
    request: (cb) => window.requestAnimationFrame(cb),
    cancel: (handle) => window.cancelAnimationFrame(handle),
  };
}

export function createLoop(onFrame: FrameCallback, scheduler: FrameScheduler = windowScheduler()): Loop {
  let state: LoopState = 'idle';
  let handle: number | null = null;
  let last: number | null = null;
  // 每次啟停都換一代；舊代排程的 frame 即使被執行也會直接返回
  let generation = 0;

  const cancelPending = (): void => {
    if (handle !== null) scheduler.cancel(handle);
    handle = null;
  };

  const schedule = (gen: number): void => {
    handle = scheduler.request((now) => {
      if (gen !== generation || state !== 'running') return;
      const dt = last === null ? 0 : now - last;
      last = now;
      onFrame(dt, now);
      if (gen === generation && state === 'running') schedule(gen);
    });
  };

  const run = (): void => {
    generation++;
    state = 'running';
    last = null;
    schedule(generation);
  };

  const halt = (next: LoopState): void => {
    generation++;
    state = next;
    last = null;
    cancelPending();
  };

  return {
    get state() {
      return state;
    },
    start() {
      if (state !== 'running') run();
    },
    pause() {
      if (state === 'running') halt('paused');
    },
    resume() {
      if (state === 'paused') run();
    },
    stop() {
      if (state !== 'idle') halt('idle');
    },
  };
}

export type TimerHost = Pick<Window, 'setTimeout' | 'clearTimeout' | 'setInterval' | 'clearInterval'>;

export interface TimerScope {
  setTimeout(callback: () => void, ms: number): number;
  clearTimeout(id: number): void;
  setInterval(callback: () => void, ms: number): number;
  clearInterval(id: number): void;
  /** 清除本範圍所有未觸發的 timeout 與 interval。 */
  clearAll(): void;
  /** 尚未觸發或尚未清除的計時器數量。 */
  readonly pending: number;
}

export function createTimerScope(host: TimerHost = window): TimerScope {
  const timeouts = new Set<number>();
  const intervals = new Set<number>();

  return {
    setTimeout(callback, ms) {
      const id = host.setTimeout(() => {
        timeouts.delete(id);
        callback();
      }, ms);
      timeouts.add(id);
      return id;
    },
    clearTimeout(id) {
      host.clearTimeout(id);
      timeouts.delete(id);
    },
    setInterval(callback, ms) {
      const id = host.setInterval(callback, ms);
      intervals.add(id);
      return id;
    },
    clearInterval(id) {
      host.clearInterval(id);
      intervals.delete(id);
    },
    clearAll() {
      timeouts.forEach((id) => host.clearTimeout(id));
      intervals.forEach((id) => host.clearInterval(id));
      timeouts.clear();
      intervals.clear();
    },
    get pending() {
      return timeouts.size + intervals.size;
    },
  };
}
