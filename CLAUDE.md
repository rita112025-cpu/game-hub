# CLAUDE.md — game-hub 靜態小遊戲合集平台整併規則

本檔給 Claude Code 在新 repo `game-hub`（整併 `rita112025-cpu` 名下多個靜態小遊戲）工作時讀取。動手前先讀 `README.md`、`docs/GAME_INVENTORY.md`、`docs/MIGRATION_STATUS.md` 與 `src/` 實際內容。

## 1. 專案本質

把既有獨立小遊戲 repo 整併成一個 Vite + TypeScript 的入口站與合集平台：共用分頁殼層、選單路由、共用服務模組，每個遊戲經 adapter 接入，保留原玩法與原測試語意。

- 終點樣貌：入口首頁列出遊戲卡（名稱、縮圖、難度、進度），點入即玩；部署維持 GitHub Pages 靜態站。
- 這是**整併與行為保持**的工作：玩法核心邏輯不改寫成新演算法；必要時只做「搬移＋型別化」，行為差異一律先記錄再確認。

## 2. 遊戲來源與型態（接入順序依此分批）

| 批次 | 遊戲 | 原始型態 | 接入難點 |
| --- | --- | --- | --- |
| B1 | `bingo-game` | 單一 index.html（HTML/CSS/JS 一體） | 24 關卡資料、localStorage 進度、Web Audio 音效 |
| B1 | `echo`（Echo Maze） | 單一 index.html | 迷宮牆資料、音波脈衝計時 |
| B1 | `jigsaw-puzzle` | 單一 index.html | 拼圖切割與拖放座標 |
| B2 | `garden-whack-a-mole` | 單一 index.html | 計時迴圈、命中判定 |
| B2 | `night-market-marbles` | 單一 index.html | 物理彈珠、畫布渲染 |
| B3 | `neon-serpent` | React + Vite + TS，`src/game/` 純邏輯已分離 | 依賴 React；採「掛載點隔離」，不強制改框架 |
| B3 | `BeatCraft` | React（打包於 runtime.js，`h()` 無 JSX），節奏遊戲 | 音訊時序、限動圖產出功能暫時隱藏不整併 |
| B4 | `xiangqi` | 單一 index.html＋Playwright CI | 規則引擎內嵌；量最大，放最後 |
| B4 | `web-chess` | index.html＋engine.js＋puzzles.js＋PeerJS 線上對戰 | 引擎可模組化；線上對戰依賴 PeerJS，hub 內以獨立路由保留 |

規則：一次只接一個遊戲；B1 跑通骨架後才進 B2，以此類推。`neon-serpent` 若 React 依賴成本過高，允許降級為「iframe 內嵌＋hub 提供返回列」，在 `docs/MIGRATION_STATUS.md` 記錄決策。

## 3. 目標架構

```
game-hub/
  index.html                # 入口選單
  src/
    app/                    # 殼層：路由、選單、主題切換
    common/                 # 共用模組（見第 4 節）
    games/
      bingo/  echo/  jigsaw/ ...   # 每遊戲一個資料夾
        adapter.ts          # 對 hub 介面的接線（掛載、卸載、進度、音效）
        engine/             # 純邏輯（搬移自原 repo，型別化）
        views/              # DOM/畫布渲染
        data/               # 關卡、題庫等資料
  tests/
    hub/                    # 首頁路由與殼層測試
    games/<name>/           # 每遊戲核心行為測試
  playwright.config.ts
```

## 4. 共用模組職責（只做這些，不過度設計）

- `common/audio.ts`：Web Audio 合成音效與開關（各遊戲原本各自實作，統一音量與開關狀態；音色參數逐遊戲保留）。
- `common/storage.ts`：localStorage 封裝（命名空間 `game-hub:<game>:<key>`；舊 key 遷移讀取一次後寫新 namespace）。
- `common/keyboard.ts`：方向鍵/WASD/空白鍵綁定與卸除；hub 路由切換時必須清光舊綁定。
- `common/timer.ts`：requestAnimationFrame 迴圈與暫停語意。
- `common/theme.ts`：深色基底＋各遊戲強調色 token；不改變各遊戲原本的配色辨識。
- `common/router.ts`：hash 路由（`#/game/bingo`），瀏覽器返回鍵可離開遊戲回到選單。

## 5. 遊戲介面契約（adapter 必須實作）

```ts
interface GameAdapter {
  id: string;                      // 例：'bingo'
  title: string;                   // 中文顯示名
  accent: string;                  // 主題色 token
  mount(host: HTMLElement, ctx: GameContext): Promise<void>;
  unmount(): void;                 // 清 DOM、停 RAF、解鍵盤、停音效、存進度
  progress(): GameProgress;        // 讀取給選單顯示（星數、關卡、最佳紀錄）
}
interface GameContext {
  storage: GameStorage; audio: HubAudio; theme: ThemeToken;
  onExit(): void;                  // 遊戲內「返回選單」
}
```

紅線：`unmount()` 之後不得殘留任何計時器、事件綁定或 AudioContext；hub 切換遊戲時舊遊戲必須完全停止。

## 6. 開發指令

```bat
npm install
npm run dev          # http://localhost:5173
npm run typecheck    # tsc --noEmit
npm test             # 引擎/邏輯單元測試（Vitest，見 DECISIONS D-01）
npm run test:ui      # Playwright：hub 首頁＋各遊戲煙霧操作
npm run build        # 相對路徑 base './'，dist 可部署 GitHub Pages
```

## 7. 測試紅線

1. 每接一個遊戲，至少三層測試要綠：純邏輯單元測試、adapter 掛載/卸載測試、Playwright 煙霧（開一局、做一個核心動作、返回選單）。
2. Playwright 每次跑三種 viewport：桌機 1280×800、iPhone 13 尺寸、360px 寬；觸控裝置模擬需通過。
3. `xiangqi` 與 `web-chess` 原有測試（xiangqi 的 Playwright 套件、web-chess 的 `verify-puzzles.js` 與 `ui-test.js`）語意必須保留：搬進 hub 後以對等斷言重寫，結果檔或 exit code 語意不變。
4. localStorage 遷移測試：舊 repo 的進度 key 在 hub 首次載入時可讀取並寫入新命名空間。
5. 行為保持紅線：下列數值與規則逐字搬移、不得調整，每項都要有對應測試釘住；原碼若與此表不符，以原碼為準並記入 `docs/MIGRATION_STATUS.md` 待確認，不自行改任一邊。

| 遊戲 | 不可變項目 |
| --- | --- |
| `bingo` | 24 關目標圖形資料（每關目標格集合與抽號上限）；連線判定 12 線（5 橫＋5 直＋2 斜）；金球機率 10%（注入亂數測試）；星星門檻：剩 15+ 次 3 星、7+ 次 2 星 |
| `echo` | 脈衝次數機制（脈衝揭示視野、用盡判定） |
| `neon-serpent` | 8 關 `LEVEL_DEFINITIONS`（圖例集合、起點唯一、傳送門成對）與配樂代號 |
| `xiangqi` | 六難度 AI 參數；蹩馬腿、塞象眼、王不見王、將死與困斃判定；教學 10 課資料 |
| `web-chess` | engine 公開 API 形狀（newState/fromFen/legalMoves/status/san/chooseMove/perft…）；perft 起始局深度 1–4 = 20 / 400 / 8902 / 197281；SAN 輸出逐字一致；puzzles 6 題正解集合、重播路徑、hintSq |
| `jigsaw` | 難度 `[[4,3],[6,4],[8,6],[12,8]]`；三張內建圖（sunset/balloon/mosaic）；歸位容差 0.3 格；最佳紀錄 `jigsaw-best-<cols>x<rows>` 以秒數少者為佳 |
| `whack-a-mole` | 30 秒、9 洞；`POINTS` mole 10/gold 30/helmet 25/ninja 50、炸彈 −20、時鐘 +3 秒；連擊 ≥3 ×2；`pickKind` 機率表與停留／間隔公式 |
| `marbles` | `G=900`、`R_BALL=6.5`、10 子步；`SLOT_VALUES [50,10,20,100,20,10,50]`、洞口 500/200/200；`GOLD_CHANCE=0.12`、`FEVER_TIME=8`、`COMBO_WINDOW=5`、`COMBO_MAX=5`；每局 10 顆；`rankFor` 門檻 |
| `beatcraft` | 12 關 BPM 與魔王旗標、每關 30 秒；`PERFECT_WINDOW=5.5`、`GOOD_WINDOW=11`、得分 100/50＋`floor(combo/5)*10`；`starsFor` >2200/>1200/>400；既有 node:test 語意 |

完整數值與原碼位置見 `docs/GAME_INVENTORY.md`。

## 8. 工作規範

- 先讀原 repo 對應檔案（或 `docs/GAME_INVENTORY.md` 的搬移筆記）再動手；「邏輯搬移」與「新功能（hub 殼層、共用模組）」分開 commit。
- commit 前綴：`feat(hub):`、`feat(game):`、`refactor(game):`、`test:`、`docs:`；一個遊戲接入一批 commit。
- TypeScript `strict: true`；搬移的 JS 以 `.ts` 落地時逐檔補型別，不使用 `any` 過夜（每階段結束 `tsc --noEmit` 零錯誤）。
- 不引入 UI 框架（例外：neon-serpent 與 BeatCraft 保留 React，共用 hub 的 react/react-dom，見 DECISIONS D-02、D-04）、不引入狀態管理庫、不引入路由庫（自寫 hash router）、不更換音效為音檔。
- UI 文字與註解維持繁體中文；遊戲玩法說明以各遊戲原 README 為準，不重寫規則文案。

## 9. 完成前檢查清單（每批遊戲接入後）

1. `npm run typecheck` 零錯誤。
2. `npm test` 全綠；該遊戲三層測試齊備。
3. `npm run test:ui` 三 viewport 全綠。
4. `npm run build` 成功；`dist/index.html` 相對路徑可開；hash 路由直接開 `#/game/<id>` 可進入。
5. 舊遊戲互相切換無殘留（音效關閉狀態、鍵盤綁定、RAF、localStorage 各自獨立）。
6. `docs/MIGRATION_STATUS.md` 更新：該遊戲搬移對照表（原檔案 → 新位置）、決策紀錄、未整併功能清單。
7. 回報含：測試數、遷移對照、決策、遺留項。
