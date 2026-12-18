# DECISIONS — 決策紀錄

狀態：**已定**（可直接照做）／**建議・待確認**（等你點頭）。新增決策往下編號，不改舊編號；推翻時新增一條並註明取代哪條。

---

## D-01 測試執行器：Vitest（已定，2026-12-11 確認）

- **選項**：Vitest vs node:test。
- **建議 Vitest**：hub 是 Vite + TS，Vitest 直接吃 `vite.config.ts` 與 TS，不必另裝 TS loader；有 jsdom 環境可測 adapter 掛載／卸載與假時脈（`vi.useFakeTimers`），S3、S5、S6 都會用到。
- **node:test 的代價**：跑 TS 需要 `tsx` 或 `--experimental-strip-types`，DOM 測試要另接 jsdom，假時脈要自己寫。
- **BeatCraft 既有 node:test**：14 個斷言以對等語意改寫到 Vitest，斷言內容不變。
- **影響**：S1 會新增 devDependencies `vitest`、`jsdom`（依 CLAUDE.md 第 3 節須先問過你）。

## D-02 neon-serpent 接入方式：保留 React、掛載點隔離（已定，2026-12-11 確認）

- **選項**：React 掛載點 vs iframe 內嵌。
- **建議掛載點**：實際只用 `react`、`react-dom`、Tailwind；`src/game/` 純邏輯已分離且亂數可注入，測試容易。React 只在此遊戲的動態 chunk 載入，選單首頁不載。
- **需處理**：Tailwind v4 的 CSS 要限制在遊戲容器內，不能污染 hub 殼層；`package.json` 中未使用的套件（supabase、recharts、framer-motion、dnd-kit、react-router-dom 等）**不帶入**。
- **iframe 降級條件**：如果 Tailwind 樣式隔離做不乾淨，或 `unmount` 後音訊／計時無法歸零，改走 iframe，並在本檔新增一條決策。
- **結果（2026-12-18 接入）**：掛載點方案成立，不需降級。Tailwind 改為只掃描本遊戲檔案、preflight 範圍化，卸載後計時器、監聽與配樂都歸零；做法與測試見 `MIGRATION_STATUS.md` 的 neon-serpent 節。

## D-03 BeatCraft 限動圖：隱藏、不整併（已定）

- 依 CLAUDE.md 第 2 節：`ResultScreen` 內的限動圖下載／分享按鈕移除；`shareCard.js`、`useShareCard.js` 程式保留但不接線。
- 記入 `MIGRATION_STATUS.md` 未整併功能清單。

## D-04 BeatCraft 保留 React、掛載點隔離（已定，2026-12-11 確認）

- **發現**：CLAUDE.md 寫 BeatCraft 是「JS」，實際 `runtime.js` 是打包好的 React（`h()` 呼叫、無 JSX）。CLAUDE.md 第 8 節只允許 neon-serpent 保留 React。
- **建議**：比照 neon-serpent，BeatCraft 也採「掛載點隔離＋保留 React」，與 neon-serpent 共用同一份 hub 的 `react`/`react-dom`，**棄用**它自帶的 `runtime.js` 打包檔（S6 需確認 runtime.js 只含 React，沒有其他程式）。
- **替代**：改寫成原生 DOM（違反「行為保持、不改寫」原則，工作量大，不建議）；或 iframe 內嵌。
- **確認後**：修改 CLAUDE.md 第 2、8 節的例外條款。

## D-05 接入批次順序：B1 → B4（已定）

- 照 CLAUDE.md 第 2 節：B1 bingo → echo → jigsaw；B2 whack-a-mole → marbles；B3 neon-serpent → BeatCraft；B4 xiangqi → web-chess。
- bingo 先做，作為 adapter 範本。

## D-06 舊存檔遷移範圍（已定，說明限制）

- 舊遊戲各自部署在 `rita112025-cpu.github.io/<repo>/`，與 hub 若同在 `rita112025-cpu.github.io` 底下則**同 origin**，localStorage 共用，可以直接遷移。
- 若 hub 部署到其他網域，舊存檔讀不到；遷移只在同 origin 生效。
- 遷移鍵對照（讀一次、寫進 `game-hub:<id>:<key>`、不刪舊鍵）：

| 遊戲 | 舊鍵 | 新命名空間 |
| --- | --- | --- |
| bingo | `bingo-progress-v1`（內含 v1→v3 版本遷移，需先跑原遷移再搬） | `game-hub:bingo:progress` |
| echo | `echoMaze.v1` | `game-hub:echo:progress` |
| jigsaw | `jigsaw-best-<cols>x<rows>`（4 個） | `game-hub:jigsaw:best-<cols>x<rows>` |
| whack-a-mole | `wam-best` | `game-hub:whack-a-mole:best` |
| marbles | `marble-best` | `game-hub:marbles:best` |
| neon-serpent | `snake-high-score`、`neon-serpent-unlocked-level`、`neon-serpent-difficulty` | `game-hub:neon-serpent:{high-score,unlocked-level,difficulty}` |
| beatcraft | `beatcraft.progress.v3` | `game-hub:beatcraft:progress` |
| xiangqi | 無 | — |
| chess | 無 | — |

## D-07 來源版本以 GitHub 預設分支為準（已定）

- 本機 `D:\github\BeatCraft`、`D:\github\web-chess` 比 GitHub 舊（web-chess 本機缺 `puzzles.js` 與 `tests/`），搬移一律以 `docs/GAME_INVENTORY.md`「來源版本」表列的 commit 為準。

## D-08 計畫數值更正（已定）

- web-chess perft(4)：計畫寫 197282，實測原 engine 為 **197281**（也是西洋棋起始局的標準值）。以原碼為準，CLAUDE.md 已更正。
- bingo 連線數：計畫寫 8 線，原碼 `allLines` 為 **12 線**。CLAUDE.md 已更正。
- jigsaw：計畫 S4 寫「相鄰判定」，原碼沒有片與片拼合，只有「歸位容差 0.3 格」。S4 測試改測歸位容差。
- echo：計畫寫有音效，原碼**沒有**音效；接入時不新增。
- whack-a-mole：計時是 `setTimeout`/`setInterval`，不是 RAF；S5 的 `common/timer` 需支援這種計時的暫停語意，或 adapter 自行管理並在 unmount 清除。

## D-09 共用模組設計（已定，S2）

- **audio**：hub 只建一個 AudioContext，第一次真的出聲時才建（主開關或 channel 關閉時不建）。主開關／主音量在 engine；每個遊戲用 `engine.channel(id)` 拿到自己的 `HubAudio`，有獨立開關與輸出增益。unmount 時呼叫 `channel.stopAll()`（停聲音並切斷輸出），沒有遊戲時 `engine.suspend()`。配樂等自建節點用 `channel.connect()` 取得 `{ ctx, output }`。音色參數一律由遊戲傳入。
- **storage**：`migrate(oldKey, newKey)` 以 `game-hub:<id>:migrated:<oldKey>` 標記「已處理過」，所以只會做一次：新鍵被清掉（例如重設進度）也不會把舊進度搬回來；新鍵已有值不覆蓋；舊鍵保留。值原樣搬移（不解析 JSON），因為部分舊鍵存的是純字串。localStorage 不可用時退回記憶體。
- **keyboard**：每個遊戲 mount 時 `createKeyboard()` 建一個 scope；每種事件只在 target 上掛一個 listener，沒有綁定就移除，`unbindAll()` 後零殘留。比對 `event.key` 或 `event.code`，單一字元不分大小寫。
- **timer**：`createLoop` 包 RAF，暫停期間不計入 dt、第一幀 dt 為 0，不夾 dt 上限（各遊戲保留原本的夾值）。另有 `createTimerScope` 追蹤 `setTimeout`／`setInterval`，`clearAll()` 一次清光，給 whack-a-mole 這類不用 RAF 的遊戲在 unmount 時零殘留；計時器的「暫停」語意留到 S5 依原碼決定。
- **theme**：`applyTheme(root, token)` 套 `--accent` 與額外 `--*` 變數，回傳的還原函式恢復成套用前的原值。

## D-10 adapter 契約落地細節（已定，S3）

- `GameAdapter`／`GameContext` 欄位照 CLAUDE.md 第 5 節，未增刪。`GameProgress` 定為三個選填欄位：`stars {earned,total}`、`levels {reached,total}`、`best {value,unit}`，選單依有值的欄位組字串。
- `progress()` 不需先 mount，所以 adapter 由工廠建立：`create({ storage })`，註冊表以 `{ id, create }` 登記，建立時檢查 id 一致與不重複。mount 時 `ctx.storage` 與工廠拿到的是同一個實例。
- 契約補一條語意：`unmount()` 必須可重複呼叫。mount 尚未完成就離開時，殼層會先 unmount，等 mount 結束後再呼叫一次。
- 殼層每次 mount 都建立獨立的 `.game-slot` 給遊戲，晚到的 mount 只會寫進已移除的 slot，不會蓋到下一個遊戲。
- 殼層在離開遊戲時固定做：`adapter.unmount()` → `channel.stopAll()` → 還原主題 → 移除 slot → `audio.suspend()`；`unmount` 丟錯時仍完成其餘清理並以 `reportError` 回報。mount 失敗時顯示錯誤訊息並呼叫 unmount 清理。
- 殘留檢查共用 `tests/support/residue.ts`：RAF 排隊數、window/document 監聽數、計時器數（先推進一幀讓 jsdom 內部渲染排程跑完）、未停止的振盪器數。之後每個遊戲的 adapter 測試都用它。
