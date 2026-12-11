// 主題 token：進遊戲時把強調色等 CSS 變數套到容器上，離開時精準還原成套用前的值。
// 只覆寫 hub 殼層的變數，不改各遊戲自己的配色。

export interface ThemeToken {
  /** 套到 --accent。 */
  readonly accent: string;
  /** 其他 CSS 變數，名稱須以 -- 開頭。 */
  readonly vars?: Readonly<Record<string, string>>;
}

type Snapshot = readonly [name: string, value: string, priority: string];

/** 套用 token，回傳還原函式（重複呼叫只還原一次）。 */
export function applyTheme(root: HTMLElement, token: ThemeToken): () => void {
  const entries: Array<[string, string]> = [['--accent', token.accent], ...Object.entries(token.vars ?? {})];
  for (const [name] of entries) {
    if (!name.startsWith('--')) throw new Error(`主題變數名稱須以 -- 開頭：${name}`);
  }

  const before: Snapshot[] = entries.map(([name]) => [
    name,
    root.style.getPropertyValue(name),
    root.style.getPropertyPriority(name),
  ]);
  for (const [name, value] of entries) root.style.setProperty(name, value);

  let restored = false;
  return () => {
    if (restored) return;
    restored = true;
    // 倒序還原，同名變數出現兩次時以最早的快照為準
    for (const [name, value, priority] of [...before].reverse()) {
      if (value) root.style.setProperty(name, value, priority);
      else root.style.removeProperty(name);
    }
  };
}
