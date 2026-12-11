# game-hub 小遊戲合集平台整併實施計畫（Claude Code 執行版）

> **給 Claude Code：** 逐 Task 依序執行；每 Task「先讀原碼 → 建測試 → 搬移/實作 → 三層測試全綠 → commit」。整併全程行為保持：玩法核心不改寫，行為差異先記錄再確認。

**Goal:** 以 Vite + TypeScript 建立入口站 `game-hub`，提供共用殼層（路由、主題、音效、存檔、鍵盤），把 bingo、echo、jigsaw、whack-a-mole、marbles、neon-serpent、BeatCraft、xiangqi、web-chess 九個舊遊戲分四批接成單一靜態站，全程以單元＋adapter＋Playwright 三層測試守門。

**Architecture:** 先空站骨架（S0–S1），再落實共用模組與介面契約（S2–S3），之後依批次接入遊戲（S4–S7：B1 簡單單檔 → B2 計時/物理 → B3 框架與音訊 → B4 大型棋類），每批以遷移對照表收尾；最後做選單打磨、依賴鎖版與終驗（S8–S9）。

**Tech Stack:** TypeScript（strict）、Vite（base './'）、自寫 hash router、Web Audio、Playwright、Vitest 或 node:test（擇一記錄於 DECISIONS）；neon-serpent 保留 React（或降級 iframe，記錄決策）。

---

## 使用方式

1. 新建 repo `game-hub`（或空資料夾後 `git init`），將 `game-hub-CLAUDE.md` 改名 `CLAUDE.md` 放根目錄。
2. Claude Code 啟動後先貼 S0；每完成一 Task 並 commit 後再貼下一個，一次一個。
3. 換新對話視窗時開頭貼：「讀取 `CLAUDE.md`、`docs/GAME_INVENTORY.md`、`docs/MIGRATION_STATUS.md` 與 `docs/DECISIONS.md`，回報目前進度與下一個未完成 Task，繼續執行。」
4. 每批（B1–B4）結束穿插一次純 review：「對本批接入做 code review：重複碼、adapter 契約偏差、unmount 殘留風險，逐條建議但先不改。」

### Token 消耗機制標示

- **[讀]** 讀原遊戲 repo 原始碼做搬移前置
- **[寫]** 共用模組、adapter、測試、文件輸出
- **[迴圈]** Playwright 三 viewport × 九遊戲；unmount 殘留偵測反覆修正

---

## Task S0：遊戲清點與骨架決策 [讀]

**Files：**
- Create：`docs/GAME_INVENTORY.md`、`docs/DECISIONS.md`

**步驟：**
1. 逐遊戲記錄：來源 repo、檔案清單、玩法一句話、核心邏輯所在、依賴（React/PeerJS/無）、既有測試、localStorage key 名稱、音效實作方式。
2. 記錄各遊戲「不可變行為清單」：bingo 的 24 關表與金球 10% 機率、echo 的脈衝次數機制、neon-serpent 的 8 關與配樂代號、xiangqi 六難度與蹩馬腿規則、web-chess 的 engine API 與題庫。
3. 決策記錄：測試執行器、neon-serpent 接入方式（React 保留 vs iframe）、BeatCraft 限動圖功能的暫時處置、遊戲接入批次順序。

**貼上提示詞：**

```
閱讀 CLAUDE.md。本 Task 唯讀，不建任何程式碼。
逐項盤點九個遊戲（bingo-game、echo、jigsaw-puzzle、garden-whack-a-mole、
night-market-marbles、neon-serpent、BeatCraft、xiangqi、web-chess）：
每個遊戲輸出——檔案清單與職責、核心邏輯位置（函式名/區塊）、外部依賴、
既有測試與執行指令、localStorage 使用的 key、音效做法、
不可變行為清單（關卡數、機率、規則、難度、題庫）。

產出 docs/GAME_INVENTORY.md 與 docs/DECISIONS.md（記錄：測試執行器選擇、
neon-serpent 接入方式取捨、BeatCraft 限動圖暫時不整併、批次順序 B1→B4）。
若原 repo 檔案不在本工作區，以我提供的檔案或清單為準，缺的標記「待補」。
完成後回報清點摘要與全部待補項。
```

---

## Task S1：Vite + TS 空站骨架 [寫]

**Files：**
- Create：`package.json`、`tsconfig.json`、`vite.config.ts`、`index.html`、`src/app/main.ts`、`src/app/router.ts`、`playwright.config.ts`、`.gitignore`

**步驟：**
1. Vite 專案初始化；`base: './'`；`npm run dev/typecheck/test/test:ui/build` 腳本定義。
2. `index.html`：深色基底＋遊戲卡容器（空的先渲染一個 placeholder 卡）。
3. `router.ts`：hash 路由，`#/` 選單、`#/game/:id` 遊戲頁；瀏覽器返回鍵回選單；路由切換前呼叫舊 adapter `unmount()`。
4. Playwright 設定三 viewport（1280×800 / iPhone 13 / 360×740）；第一支煙霧測試：首頁渲染、點 placeholder 卡進遊戲頁、返回鍵回選單。

**驗證指令：** `npm run typecheck` 零錯；`npm run test:ui` 骨架煙霧綠；`npm run build` 產物相對路徑可開。
**Commit：** `feat(hub): scaffold vite shell with hash router and smoke test`

**貼上提示詞：**

```
依 CLAUDE.md 第 3、4、6 節建立 game-hub 骨架：
1. Vite + TypeScript（strict），base 用 './'，腳本含 dev/typecheck/test/test:ui/build；
2. 深色基底 index.html 與空的遊戲卡容器，先放一個 placeholder 卡；
3. 自寫 hash router（不引入路由庫）：#/ 選單、#/game/:id 遊戲頁、返回鍵回選單；
   路由切換前必須呼叫前一個 adapter 的 unmount()（本階段為空實作但要留呼叫點）；
4. playwright.config.ts 三 viewport，並寫第一支煙霧測試：首頁渲染 → 點卡進入 → 返回鍵回選單；
5. 不引入 UI 框架與狀態管理庫。
完成後回報：檔案清單、typecheck 結果、煙霧測試三 viewport 結果、build 產物可開啟的驗證方式。
```

---

## Task S2：共用模組（audio / storage / keyboard / timer / theme）[寫＋迴圈]

**Files：**
- Create：`src/common/audio.ts`、`src/common/storage.ts`、`src/common/keyboard.ts`、`src/common/timer.ts`、`src/common/theme.ts`、對應測試 `tests/hub/*.test.ts`

**步驟：**
1. `audio.ts`：單一 AudioContext 管理、全域開關與音量；提供 `playTone(freq, dur, type, when)` 等合成 API；各遊戲音色參數可傳入覆蓋。測試：開關狀態隔離、Context 單例、關閉時靜音。
2. `storage.ts`：命名空間 `game-hub:<game>:<key>`；`migrate(oldKey, newKey)` 讀舊寫新一次性遷移。測試：命名空間隔離、遷移只發生一次、壞 JSON 不炸。
3. `keyboard.ts`：bind/unbind 有序；`unbindAll()` 供 hub 路由切換。測試：重複綁定不重觸發、切換路由後舊鍵無效。
4. `timer.ts`：RAF 迴圈封裝，`pause/resume/stop`；`stop()` 後 callback 不得再觸發。測試以假時脈或計數器。
5. `theme.ts`：CSS 變數 token（`--accent` 等）套用與還原；還原後選單主題不殘留遊戲色。

**驗證指令：** `npm test`；`npm run typecheck`。
**Commit：** `feat(hub): shared audio, storage, keyboard, timer, theme modules with unit tests`

**貼上提示詞：**

```
依 CLAUDE.md 第 4、5 節實作五個共用模組並各附單元測試（先寫測試再實作）：
audio（單一 AudioContext、全域開關/音量、合成音 API、遊戲可覆蓋音色）、
storage（game-hub:<game>:<key> 命名空間、migrate 一次性遷移、壞 JSON 容錯）、
keyboard（有序綁定、unbindAll、路由切換後舊鍵無效）、
timer（RAF 封裝、pause/resume/stop、stop 後零觸發）、
theme（CSS 變數套用與還原、還原後無殘留）。
禁止引入外部音效檔與套件；所有模組不得依賴具體遊戲。
回報每個模組的測試案例數與通過結果。
```

---

## Task S3：GameAdapter 契約與選單渲染 [寫]

**Files：**
- Create：`src/app/types.ts`（adapter 契約）、`src/app/registry.ts`（遊戲註冊表）、`src/app/menu.ts`（選單渲染＋進度顯示）、`tests/hub/menu.test.ts`

**步驟：**
1. 落地 `GameAdapter` / `GameContext` 介面（見 CLAUDE.md 第 5 節，欄位不得增刪語意）。
2. `registry.ts`：靜態註冊表（此階段只有 placeholder 遊戲）；選單由註冊表驅動渲染卡片：標題、強調色、進度摘要。
3. 掛載生命週期整合測試：mount → unmount 後偵測 DOM 清空、無 RAF 殘留、無鍵盤綁定殘留（以 spy 計數驗證）。

**驗證指令：** `npm test`；`npm run test:ui`。
**Commit：** `feat(hub): adapter contract, registry and menu rendering with lifecycle tests`

**貼上提示詞：**

```
依 CLAUDE.md 第 5 節實作 adapter 契約與選單：
1. types.ts 定義 GameAdapter/GameContext（欄位與語意照文件，不得更動）；
2. registry.ts 靜態註冊表驅動選單卡片（標題、強調色、進度摘要）；
3. 生命週期測試：mount → unmount 後 DOM 清空、RAF 停止、鍵盤解綁、AudioContext 靜音，
   四項都以 spy/計數器驗證殘留為零；
4. Playwright：選單卡片渲染、點入 placeholder、返回回選單、卡片進度顯示。
回報測試數與 unmount 殘留檢查結果。
```

---

## Task S4：批次 B1 接入 — bingo / echo / jigsaw [讀＋寫＋迴圈]

**Files：**
- Create：`src/games/bingo/`（adapter、engine、views、data）、`src/games/echo/`、`src/games/jigsaw/`、`tests/games/<id>/`×3
- Read：三個原 repo 的 index.html 全部內容

**步驟（每個遊戲同流程，先 bingo 跑通模板）：**
1. **拆解**：把單一 index.html 拆成 `engine/`（純邏輯：抽號、連線判定、關卡資料）＋`views/`（DOM/動畫）＋`adapter.ts`；拆解時逐函式對照，行為不重寫。
2. **邏輯測試**：bingo——連線判定（8 線）、24 關目標圖形資料完整性、金球 10% 機率（以注入亂數測試）、星星計算門檻（剩 15+ 次 3 星、7+ 次 2 星）；echo——牆資料解析、脈衝揭示視野、脈衝用盡判定；jigsaw——切割座標、相鄰判定。
3. **adapter 測試**：掛載後核心動作（bingo 抽一號、echo 發一次脈衝、jigsaw 移動一片）、unmount 無殘留。
4. **Playwright**：各遊戲三 viewport 各走「開局 → 一個核心動作 → 返回選單」；bingo 加測 localStorage 進度在重載後保留。
5. 舊 localStorage key 遷移（`storage.migrate`）各寫一測試。

**驗證指令：** `npm test`；`npm run test:ui`；`npm run typecheck`；`npm run build`。
**Commit：** 每遊戲一筆：`feat(game): port bingo with level data and sound wiring`（echo、jigsaw 各一筆）＋`test(game): migration and parity tests for batch B1`

**貼上提示詞（bingo 範本，echo/jigsaw 換目標重複使用）：**

```
依 CLAUDE.md 第 2、5、7 節接入 bingo。原碼在 docs/GAME_INVENTORY.md 指定的來源（或我提供檔案）。
流程：
1. 先完整讀原 index.html，輸出拆解清單（每個函式 → engine/views/adapter/data 歸屬）給我確認後再動工；
2. engine 純邏輯（抽號、8 線連線判定、24 關資料、金球機率、星星門檻）型別化搬移，數值逐字保留；
   金球機率用注入亂數測試（10% ± 容差）；24 關寫資料完整性測試（每關有目標格集合與抽號上限）；
3. views 拆出 DOM/動畫；音效改走 common/audio（音色參數保留原設定）；
4. adapter 實作 mount/unmount/progress；進度走 common/storage（舊 key → game-hub:bingo:* 遷移一次）；
5. 三層測試：引擎單元、adapter 生命週期、Playwright（三 viewport：開局→抽一號→返回）；
6. 玩法文案與 UI 文字不改；發現原碼 bug 記入 MIGRATION_STATUS，不夾帶修正。
全綠後 commit 並回報：拆解對照表、測試數、殘留檢查、遺留項。
```

---

## Task S5：批次 B2 接入 — whack-a-mole / marbles [讀＋寫＋迴圈]

**Files：**
- Create：`src/games/whack-a-mole/`、`src/games/marbles/`、`tests/games/<id>/`×2

**步驟：**
1. whack-a-mole：計時迴圈改走 `common/timer`（保留原有節奏參數）、命中判定入 engine、分數與連擊測試；Playwright：點擊一隻地鼠計分、時間到結算、返回。
2. marbles：物理步進函式抽為純函式（位置、速度、碰撞）逐幀測試；畫布渲染分離；觸控拖放在 360px viewport 通過。
3. 兩遊戲共用「暫停語意」測試範本：pause 後物理/計時凍結、resume 續跑、unmount 停止。

**驗證指令：** `npm test`；`npm run test:ui`（三 viewport ×2 遊戲）。
**Commit：** 每遊戲一筆 `feat(game): port whack-a-mole / marbles with physics extracted`。

**貼上提示詞：**

```
依 bingo 建立的模板接入 whack-a-mole 與 marbles（一次一個，全綠再下一個）：
1. whack-a-mole：計時迴圈改用 common/timer，節奏參數逐字保留；命中/連擊/結算邏輯抽 engine 並單元測試；
   暫停→恢復→結束的狀態機要有測試；
2. marbles：物理步進（位置/速度/碰撞反彈）抽純函式，逐幀給定輸入驗證輸出；
   畫布渲染分離到 views；360px viewport 拖放必須可玩；
3. 兩者 adapter 生命週期與殘留檢查照 S3 範本；
4. Playwright：開局→核心動作（點擊/拖放）→結算或返回，三 viewport 全跑。
回報物理測試的輸入輸出表與視覺殘留檢查。
```

---

## Task S6：批次 B3 接入 — neon-serpent / BeatCraft [讀＋寫＋迴圈]

**Files：**
- Create：`src/games/neon-serpent/`（依決策：React 掛載點 or iframe）、`src/games/beatcraft/`、`tests/games/<id>/`×2
- Read：neon-serpent `src/game/`（engine.ts、levels.ts、compileLevel.ts、config.ts、grid.ts）與 BeatCraft 主檔

**步驟：**
1. neon-serpent（依 S0 決策擇一）：
   - **React 保留**：hub 引入 React runtime，遊戲掛載到 `/game/neon-serpent` 的獨立 root div；其 `src/game/` 純邏輯補單元測試（引擎 tick、關卡地圖編譯錯誤偵測、8 關資料完整性）。
   - **iframe 內嵌**：build 時以多入口把原遊戲編譯為子頁，hub 卡片內嵌 iframe＋返回列；記錄通訊（進度回報）協定。
2. BeatCraft：節奏時序邏輯（判定視窗、combo）抽 engine 測試；音訊走 common/audio；**限動圖產出功能本階段隱藏**（按鈕移除，代碼保留並記錄）。
3. 兩遊戲三層測試照模板；BeatCraft 的音訊時序測試以假時脈驗證判定視窗邊界。

**驗證指令：** `npm test`；`npm run test:ui`；`npm run build`（多入口則確認兩入口都產出）。
**Commit：** `feat(game): integrate neon-serpent via <chosen strategy>`、`feat(game): port beatcraft with timing engine tests`

**貼上提示詞：**

```
依 DECISIONS 記錄的策略接入 neon-serpent：
- 若保留 React：hub 以掛載點方式整合（獨立 root div），React runtime 只在此遊戲 chunk 載入；
  讀取其 src/game/ 純邏輯，補單元測試：engine tick 移動/碰撞/吃食、compileLevel 對錯誤地圖拋錯、
  8 關 LEVEL_DEFINITIONS 資料完整性（圖例集合、起點唯一、傳送門成對）；
- 若 iframe：build 多入口設定、子頁相對路徑、hub↔iframe 進度回報協定（postMessage 型別化）與測試。
之後接入 BeatCraft：判定視窗與 combo 邏輯抽 engine（假時脈測視窗邊界）；
音訊走 common/audio；限動圖功能隱藏（按鈕移除、程式保留）並記入 MIGRATION_STATUS。
兩者均需三層測試與三 viewport Playwright。回報策略執行結果與測試數。
```

---

## Task S7：批次 B4 接入 — xiangqi / web-chess [讀＋寫＋迴圈]

**Files：**
- Create：`src/games/xiangqi/`（規則 engine 型別化）、`src/games/chess/`（搬 `engine.js` → TS 模組、puzzles data）、`tests/games/<id>/`×2

**步驟：**
1. xiangqi：內嵌規則引擎抽出（走法生成、蹩馬腿/塞象眼/王不見王、將死困斃、六難度 AI）→ 純函式＋型別；既有 Playwright 套件語意保留（斷言重寫到 hub 路徑）；教學 10 課資料完整性測試。
2. web-chess：`engine.js` 搬為 TS（公開 API 形狀不變：newState/fromFen/legalMoves/status/san/chooseMove/perft…）；perft 黃金值測試（20/400/8902/197282）；`verify-puzzles.js` 語意保留（6 題正解集合與重播驗證）；線上對戰經 PeerJS 在獨立路由保留，離線行為為主測試範圍。
3. 兩棋類共用「棋盤互動」測試範本：選子→合法步高亮→走子→悔棋（單機）→返回選單，三 viewport。

**驗證指令：** `npm test`；`npm run test:ui`；`npm run typecheck`。
**Commit：** 每遊戲多筆：`feat(game): port xiangqi rules engine with rule tests`、`feat(game): port chess engine and puzzle parity tests`。

**貼上提示詞：**

```
接入兩個棋類（一次一個，全綠再下一個）。
xiangqi：
1. 從原 index.html 抽規則引擎為純函式（走法生成、蹩馬腿/塞象眼/王不見王、將死與困斃判定、六難度 AI 參數）；
   每種棋子走法與每條特殊規則至少一個正例一個反例測試；教學 10 課資料完整性測試；
2. 既有 Playwright 語意保留：將原斷言重寫到 hub 路徑（開局→走一步→提示→悔棋→重開），三 viewport。
web-chess：
1. engine.js 搬 TS，公開 API 形狀不變；perft 起始局 1–4 黃金值測試；
   易位/過路兵/升變/50步/三次重複各一組固定局面測試；SAN 輸出與原字串逐字比對；
2. puzzles 6 題搬入 data/，驗證腳本語意保留：正解集合、重播路徑、hintSq 檢查；
3. 線上對戰保留獨立路由與 PeerJS 載入方式；本階段只測離線路徑，線上列手動驗證項。
回報引擎測試數、perft 結果、puzzle 驗證結果、三 viewport 結果。
```

---

## Task S8：選單打磨、進度彙整與依賴鎖版 [寫＋迴圈]

**Files：**
- Modify：`src/app/menu.ts`（進度彙整：各遊戲星數/關卡/最佳紀錄）、`src/common/storage.ts`（必要微調）
- Create：`docs/DEPENDENCIES.md`

**步驟：**
1. 選單卡片顯示真實進度（自各 adapter `progress()`）；整體進度條（已完成遊戲/總數）。
2. 遊戲間切換壓力測試：連續切換全部九個遊戲各兩輪，unmount 殘留自動檢查（DOM 節點數、計時器計數、音訊狀態）在每次切換後歸零。
3. 依賴盤點：`npm outdated`、`npm audit`；逐筆處置記錄；`package-lock.json` 提交。
4. `dist` 部署驗證：本機 preview 開選單、逐遊戲進出、hash 直連 `#/game/<id>`。

**驗證指令：** `npm test`；`npm run test:ui`；`npm run build`；手動 preview 清單寫入文件。
**Commit：** `feat(hub): aggregate progress on menu`、`chore(deps): lock versions and document audit outcomes`

**貼上提示詞：**

```
1. 選單接入各遊戲 progress()：卡片顯示星數/關卡/最佳紀錄，頂部整體進度條；
2. 新增壓力測試：依序進出九個遊戲各兩輪，每次切換後檢查：
   遊戲容器 DOM 清空、計時器計數歸零、鍵盤綁定歸零、AudioContext 靜音且無新增實例；
3. npm outdated 與 npm audit 逐筆記錄處置到 docs/DEPENDENCIES.md（patch/minor 可升、major 只記錄不動）；
4. build 後本機 preview 走完「選單→每個遊戲進出一次→hash 直連三個遊戲」手動清單，結果寫入 MIGRATION_STATUS。
回報壓力測試的殘留紀錄與依賴處置表。
```

---

## Task S9：文件與終驗 [讀＋寫]

**Files：**
- Modify：`README.md`（hub 說明、開發指令、各遊戲玩法連結、部署）、`docs/GAME_INVENTORY.md`、`docs/MIGRATION_STATUS.md`
- Create：`docs/FINAL_REVIEW.md`

**步驟：**
1. README：玩法總覽、開發指令、GitHub Pages 部署、各遊戲原 repo 對照。
2. `MIGRATION_STATUS.md` 完稿：九遊戲搬移對照表（原檔案 → 新位置）、隱藏功能清單、決策、手動驗證項。
3. 終驗全跑：typecheck 零錯、`npm test` 全綠、Playwright 九遊戲 × 三 viewport、build＋preview。
4. `FINAL_REVIEW.md`：測試總數、各批測試新增、遷移差異紀錄、依賴清單、未來建議（新遊戲接入 SOP）。

**驗證指令：**
```bat
npm run typecheck
npm test
npm run test:ui
npm run build
```
**Commit：** `docs: finalize migration report and hub README`

**貼上提示詞：**

```
終驗收尾：
1. tsc --noEmit 零錯誤；any 使用清單輸出（應為零）；
2. 完整跑 typecheck / test / test:ui（九遊戲 × 三 viewport）/ build，數字記入 docs/FINAL_REVIEW.md；
3. README 完稿：遊戲總覽、指令、部署、原 repo 對照；MIGRATION_STATUS 完稿：搬移對照表、
   隱藏功能、決策、手動驗證項（含 BeatCraft 限動圖、chess 線上對戰）；
4. 在 FINAL_REVIEW.md 末段寫「新遊戲接入 SOP」：從清點到三層測試的固定步驟，供之後接第 10 個遊戲使用；
5. 檢查 git log 訊息格式與無誤提交檔案。
回報最終測試矩陣與可直接發布狀態。
```

---

## 固定回報格式（每 Task 結尾要求）

```
完成回報（Task Sx / 遊戲 <id>）
- 變更檔案：新增／修改／刪除
- 三層測試：單元 N、adapter N、Playwright N（三 viewport 結果）
- 搬移對照：原函式 → 新位置（重點列舉）；行為差異：無／清單（含原因與處置）
- unmount 殘留檢查：DOM/計時器/鍵盤/音訊 四項歸零與否
- 決策新增（DECISIONS 條目）；遺留項與下一 Task 建議
- git commit：<短雜湊> <訊息>
```
