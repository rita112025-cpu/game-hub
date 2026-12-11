import { describe, expect, it } from 'vitest';
import { applyTheme } from '../../src/common/theme';

const read = (el: HTMLElement, name: string): string => el.style.getPropertyValue(name);

describe('applyTheme', () => {
  it('套用 accent 與額外變數', () => {
    const el = document.createElement('div');
    applyTheme(el, { accent: '#ffd76a', vars: { '--accent-contrast': '#1c2a4a' } });
    expect(read(el, '--accent')).toBe('#ffd76a');
    expect(read(el, '--accent-contrast')).toBe('#1c2a4a');
  });

  it('還原後沒有任何殘留', () => {
    const el = document.createElement('div');
    const restore = applyTheme(el, { accent: '#ffd76a', vars: { '--game-bg': '#000' } });
    restore();
    expect(read(el, '--accent')).toBe('');
    expect(read(el, '--game-bg')).toBe('');
    expect(el.getAttribute('style') ?? '').toBe('');
  });

  it('還原成套用前的原值（選單主題不殘留遊戲色）', () => {
    const el = document.createElement('div');
    el.style.setProperty('--accent', '#7cc8ff');
    const restore = applyTheme(el, { accent: '#ff6b6b' });
    expect(read(el, '--accent')).toBe('#ff6b6b');
    restore();
    expect(read(el, '--accent')).toBe('#7cc8ff');
  });

  it('連續切換兩個遊戲，依序還原回選單色', () => {
    const el = document.createElement('div');
    el.style.setProperty('--accent', '#7cc8ff');
    const restoreBingo = applyTheme(el, { accent: '#ffd76a' });
    restoreBingo();
    const restoreEcho = applyTheme(el, { accent: '#87e8de' });
    expect(read(el, '--accent')).toBe('#87e8de');
    restoreEcho();
    expect(read(el, '--accent')).toBe('#7cc8ff');
  });

  it('還原函式重複呼叫只生效一次', () => {
    const el = document.createElement('div');
    const restore = applyTheme(el, { accent: '#ffd76a' });
    restore();
    el.style.setProperty('--accent', '#123456');
    restore();
    expect(read(el, '--accent')).toBe('#123456');
  });

  it('vars 覆寫 --accent 時仍還原成最初的值', () => {
    const el = document.createElement('div');
    el.style.setProperty('--accent', '#7cc8ff');
    const restore = applyTheme(el, { accent: '#111111', vars: { '--accent': '#222222' } });
    expect(read(el, '--accent')).toBe('#222222');
    restore();
    expect(read(el, '--accent')).toBe('#7cc8ff');
  });

  it('變數名稱不以 -- 開頭時丟錯且不改動元素', () => {
    const el = document.createElement('div');
    expect(() => applyTheme(el, { accent: '#fff', vars: { color: 'red' } })).toThrow();
    expect(read(el, '--accent')).toBe('');
  });
});
