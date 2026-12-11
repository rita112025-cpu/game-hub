import { describe, expect, it, vi } from 'vitest';
import { KEYS, createKeyboard } from '../../src/common/keyboard';

function press(target: EventTarget, init: KeyboardEventInit, type: 'keydown' | 'keyup' = 'keydown'): KeyboardEvent {
  const event = new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

function spiedTarget(): EventTarget & { added: string[]; removed: string[] } {
  const target = new EventTarget() as EventTarget & { added: string[]; removed: string[] };
  target.added = [];
  target.removed = [];
  const add = target.addEventListener.bind(target);
  const remove = target.removeEventListener.bind(target);
  target.addEventListener = (type: string, ...rest: [EventListenerOrEventListenerObject | null, ...unknown[]]) => {
    target.added.push(type);
    add(type, rest[0]);
  };
  target.removeEventListener = (type: string, ...rest: [EventListenerOrEventListenerObject | null, ...unknown[]]) => {
    target.removed.push(type);
    remove(type, rest[0]);
  };
  return target;
}

describe('按鍵比對', () => {
  it('同時支援 event.key 與 event.code', () => {
    const target = new EventTarget();
    const kb = createKeyboard(target);
    const fn = vi.fn();
    kb.bind(KEYS.space, fn);
    press(target, { key: ' ', code: 'Space' });
    press(target, { key: 'Unidentified', code: 'Space' });
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('單一字元不分大小寫（CapsLock／Shift 下的 W 也算 w）', () => {
    const target = new EventTarget();
    const fn = vi.fn();
    createKeyboard(target).bind(KEYS.up, fn);
    press(target, { key: 'W', code: 'KeyW' });
    press(target, { key: 'ArrowUp', code: 'ArrowUp' });
    press(target, { key: 's', code: 'KeyS' });
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('keyup 綁定不會被 keydown 觸發', () => {
    const target = new EventTarget();
    const fn = vi.fn();
    createKeyboard(target).bind('Space', fn, { type: 'keyup' });
    press(target, { key: ' ', code: 'Space' });
    expect(fn).not.toHaveBeenCalled();
    press(target, { key: ' ', code: 'Space' }, 'keyup');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('repeat:false 時忽略按住不放的自動重複', () => {
    const target = new EventTarget();
    const fn = vi.fn();
    createKeyboard(target).bind('Space', fn, { repeat: false });
    press(target, { code: 'Space', repeat: true });
    press(target, { code: 'Space' });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('preventDefault 只在命中時呼叫', () => {
    const target = new EventTarget();
    createKeyboard(target).bind('ArrowDown', () => undefined, { preventDefault: true });
    expect(press(target, { key: 'ArrowDown' }).defaultPrevented).toBe(true);
    expect(press(target, { key: 'ArrowUp' }).defaultPrevented).toBe(false);
  });

  it('空的按鍵清單丟錯', () => {
    expect(() => createKeyboard(new EventTarget()).bind([], () => undefined)).toThrow();
  });
});

describe('順序與重複綁定', () => {
  it('依綁定順序呼叫', () => {
    const target = new EventTarget();
    const kb = createKeyboard(target);
    const order: string[] = [];
    kb.bind('a', () => order.push('first'));
    kb.bind('a', () => order.push('second'));
    press(target, { key: 'a' });
    expect(order).toEqual(['first', 'second']);
  });

  it('同一個 handler 重複綁定只觸發一次', () => {
    const target = new EventTarget();
    const kb = createKeyboard(target);
    const fn = vi.fn();
    kb.bind(['a', 'b'], fn);
    kb.bind(['b', 'A'], fn);
    press(target, { key: 'a' });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(kb.bindingCount).toBe(1);
  });

  it('handler 內解除自己不影響同一次派發的其他綁定', () => {
    const target = new EventTarget();
    const kb = createKeyboard(target);
    const later = vi.fn();
    const off = kb.bind('a', () => off());
    kb.bind('a', later);
    press(target, { key: 'a' });
    press(target, { key: 'a' });
    expect(later).toHaveBeenCalledTimes(2);
    expect(kb.bindingCount).toBe(1);
  });
});

describe('解除綁定與零殘留', () => {
  it('unbind 後該鍵不再觸發', () => {
    const target = new EventTarget();
    const fn = vi.fn();
    const off = createKeyboard(target).bind('a', fn);
    off();
    press(target, { key: 'a' });
    expect(fn).not.toHaveBeenCalled();
  });

  it('每種事件只掛一個 listener，unbindAll 後全部移除', () => {
    const target = spiedTarget();
    const kb = createKeyboard(target);
    kb.bind('a', () => undefined);
    kb.bind('b', () => undefined);
    kb.bind('Space', () => undefined, { type: 'keyup' });
    expect(target.added.sort()).toEqual(['keydown', 'keyup']);
    kb.unbindAll();
    expect(target.removed.sort()).toEqual(['keydown', 'keyup']);
    expect(kb.bindingCount).toBe(0);
  });

  it('模擬路由切換：舊遊戲 unbindAll 後舊鍵無效，新遊戲的鍵正常', () => {
    const target = new EventTarget();
    const oldGame = createKeyboard(target);
    const newGame = createKeyboard(target);
    const oldFn = vi.fn();
    const newFn = vi.fn();
    oldGame.bind(KEYS.left, oldFn);
    oldGame.unbindAll();
    newGame.bind(KEYS.left, newFn);
    press(target, { key: 'ArrowLeft' });
    expect(oldFn).not.toHaveBeenCalled();
    expect(newFn).toHaveBeenCalledTimes(1);
  });
});
