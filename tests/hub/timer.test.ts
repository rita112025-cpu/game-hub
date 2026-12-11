import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLoop, createTimerScope, type FrameScheduler } from '../../src/common/timer';

/** 手動推進的假 RAF：flush(t) 執行目前排隊中的 frame。 */
function fakeScheduler(): FrameScheduler & { flush(now: number): void; queued: number; cancelled: number[] } {
  let nextId = 1;
  const queue = new Map<number, FrameRequestCallback>();
  const cancelled: number[] = [];
  return {
    cancelled,
    request(cb) {
      const id = nextId++;
      queue.set(id, cb);
      return id;
    },
    cancel(id) {
      cancelled.push(id);
      queue.delete(id);
    },
    flush(now) {
      const batch = [...queue.values()];
      queue.clear();
      batch.forEach((cb) => cb(now));
    },
    get queued() {
      return queue.size;
    },
  };
}

describe('createLoop', () => {
  it('第一幀 dt 為 0，之後為兩幀間隔', () => {
    const s = fakeScheduler();
    const frames: Array<[number, number]> = [];
    const loop = createLoop((dt, now) => frames.push([dt, now]), s);
    loop.start();
    s.flush(1000);
    s.flush(1016);
    s.flush(1050);
    expect(frames).toEqual([
      [0, 1000],
      [16, 1016],
      [34, 1050],
    ]);
  });

  it('pause 後不再觸發，且取消待執行的一幀', () => {
    const s = fakeScheduler();
    const fn = vi.fn();
    const loop = createLoop(fn, s);
    loop.start();
    s.flush(0);
    loop.pause();
    expect(loop.state).toBe('paused');
    expect(s.queued).toBe(0);
    s.flush(16);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('resume 後暫停期間不計入 dt', () => {
    const s = fakeScheduler();
    const dts: number[] = [];
    const loop = createLoop((dt) => dts.push(dt), s);
    loop.start();
    s.flush(0);
    s.flush(16);
    loop.pause();
    loop.resume();
    s.flush(5000);
    s.flush(5016);
    expect(dts).toEqual([0, 16, 0, 16]);
  });

  it('stop 後 callback 零觸發，即使舊的 frame 仍被執行', () => {
    const s = fakeScheduler();
    const fn = vi.fn();
    let stale: FrameRequestCallback | null = null;
    const leaky: FrameScheduler = {
      request(cb) {
        stale = cb;
        return s.request(cb);
      },
      cancel: () => undefined, // 模擬 cancel 沒生效
    };
    const loop = createLoop(fn, leaky);
    loop.start();
    loop.stop();
    (stale as FrameRequestCallback | null)?.(16);
    s.flush(32);
    expect(fn).not.toHaveBeenCalled();
    expect(loop.state).toBe('idle');
  });

  it('在 callback 內 stop 不會再排下一幀', () => {
    const s = fakeScheduler();
    const loop = createLoop(() => loop.stop(), s);
    loop.start();
    s.flush(0);
    expect(s.queued).toBe(0);
  });

  it('重複 start 不會排兩條迴圈', () => {
    const s = fakeScheduler();
    const fn = vi.fn();
    const loop = createLoop(fn, s);
    loop.start();
    loop.start();
    s.flush(0);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(s.queued).toBe(1);
  });

  it('stop 後可以重新 start', () => {
    const s = fakeScheduler();
    const fn = vi.fn();
    const loop = createLoop(fn, s);
    loop.start();
    loop.stop();
    loop.start();
    s.flush(0);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('idle 時 pause／resume 不做事', () => {
    const s = fakeScheduler();
    const loop = createLoop(() => undefined, s);
    loop.pause();
    loop.resume();
    expect(loop.state).toBe('idle');
    expect(s.queued).toBe(0);
  });
});

describe('createTimerScope', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('timeout 觸發後自動移出計數', () => {
    const scope = createTimerScope();
    const fn = vi.fn();
    scope.setTimeout(fn, 100);
    expect(scope.pending).toBe(1);
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(scope.pending).toBe(0);
  });

  it('clearAll 後 timeout 與 interval 都不再觸發', () => {
    const scope = createTimerScope();
    const t = vi.fn();
    const i = vi.fn();
    scope.setTimeout(t, 500);
    scope.setInterval(i, 100);
    vi.advanceTimersByTime(250);
    scope.clearAll();
    vi.advanceTimersByTime(2000);
    expect(t).not.toHaveBeenCalled();
    expect(i).toHaveBeenCalledTimes(2);
    expect(scope.pending).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('個別清除只影響該計時器', () => {
    const scope = createTimerScope();
    const a = vi.fn();
    const b = vi.fn();
    const id = scope.setTimeout(a, 100);
    scope.setTimeout(b, 100);
    scope.clearTimeout(id);
    vi.advanceTimersByTime(100);
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });

  it('兩個範圍互不影響', () => {
    const oldGame = createTimerScope();
    const newGame = createTimerScope();
    const oldFn = vi.fn();
    const newFn = vi.fn();
    oldGame.setInterval(oldFn, 100);
    newGame.setInterval(newFn, 100);
    oldGame.clearAll();
    vi.advanceTimersByTime(300);
    expect(oldFn).not.toHaveBeenCalled();
    expect(newFn).toHaveBeenCalledTimes(3);
  });
});
