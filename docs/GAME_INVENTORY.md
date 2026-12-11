# GAME_INVENTORY — 九個遊戲清點（Task S0）

盤點日期：2026-12-11。來源一律以 GitHub `rita112025-cpu/<repo>` 預設分支最新 commit 為準（本機 `D:\github\` 有幾份較舊，見文末「來源版本」）。

圖例：**不可變**＝搬移時逐字保留、需測試釘住的數值／規則（對應 CLAUDE.md 第 7 節第 5 條）。

---

## B1-1 `bingo-game` → `bingo`

- **檔案**：`index.html`（685 行，HTML/CSS/JS 一體）、`README.md`。
- **玩法**：5×5 賓果卡，限定抽號次數內完成關卡目標（連線數或指定圖形）。
- **核心邏輯**：`LEVELS`（L296）、`allLines`/`completedLines`（連線）、`goalProgress`/`goalDone`、`hotCells`、`startLevel`、`draw`（抽號＋金球）、`useWild`、`afterChange`、`starsFor`（L521）、`levelClear`/`levelFail`。
- **views**：`render`、`renderLevels`、`showOverlay`/`closeOverlay`、`launchConfetti`、`setMsg`。
- **依賴**：無。
- **既有測試**：無。
- **localStorage**：`bingo-progress-v1`，形狀 `{ v, unlocked, best: {[levelIdx]: stars} }`；`SAVE_VERSION = 3`。載入時有舊版遷移：v1（8 關）／v2（16 關）的「全滿王」星數搬到目前最後一關（`FULL_IDX_BY_VERSION = {1:7, 2:15}`）。
- **音效**：自有 `beep(freq, dur, type, vol, when)`，lazy 建 `AudioContext`；`sfx.tick/hit/miss/star/line…` 音色參數寫死在 `sfx` 物件；`soundOn` 開關。
- **輸入**：點擊；`document keydown`（L674）。
- **不可變**：
  - 24 關 `LEVELS`（名稱、`type`、`need`／`cells`、`limit` 逐字）。
  - `GOLDEN_CHANCE = 0.1`（每次抽號 10% 金球，送 1 顆萬用星）。
  - 連線判定 **12 條**（`allLines`：5 橫 `r0–r4`＋5 直 `c0–c4`＋2 斜 `d1`/`d2`）。計畫原寫「8 線」為誤，已更正。
  - `starsFor(used, limit)`：`used <= limit-15` → 3 星；`used <= limit-7` → 2 星；否則 1 星。
  - 存檔版本遷移規則（v1/v2 → v3）。

## B1-2 `echo`（回聲迷宮）→ `echo`

- **檔案**：`index.html`（341 行）。**無 README**（CLAUDE.md 說玩法以原 README 為準，此遊戲只能以頁內 `#hint` 文案為準）。
- **玩法**：黑暗迷宮中移動，發「脈衝」照亮附近牆壁，走到右下角出口過關。
- **核心邏輯**：`mulberry32`（種子亂數）、`genMaze(n, seed)`、`canMove`、`shortestPath`、`pulseBudget`、`starsFor`、`levelSize`、`levelSeed`、`buildSegs`、`startLevel`、`firePulse`、`move`、`win`/`fail`/`checkEmpty`。
- **views**：`resize`、`updateHUD`、`showOverlay`、`frame`（canvas，RAF 迴圈 L222/L337）、`bump`。
- **依賴**：無。
- **既有測試**：無。
- **localStorage**：`echoMaze.v1`，形狀 `{ unlocked, best: {...} }`。
- **音效**：**無**（原碼沒有 AudioContext）。hub 接入時不新增音效。
- **輸入**：方向鍵／WASD 移動、空白鍵脈衝、Enter 關 overlay；觸控滑動。
- **不可變**：
  - 關卡無上限、程序產生：`levelSize(l) = min(14, 6 + floor((l-1)/3))`，`levelSeed(l) = l*7919 + 17`。
  - `pulseBudget(L) = ceil(L/2) + 4`（L＝最短路徑長）。
  - `starsFor(rem, total)`：剩餘比例 ≥0.5 → 3 星、≥0.25 → 2 星、否則 1 星。
  - `WAVE_MS=800`、`FADE_MS=2000`、`WAVE_R=3.5`。
  - `genMaze` 同種子同迷宮（以固定種子快照測試）。

## B1-3 `jigsaw-puzzle` → `jigsaw`

- **檔案**：`index.html`（439 行）、`README.md`。
- **玩法**：選圖與難度，把散落的拼圖片拖回盤面，計時。
- **核心邏輯**：`rng`、`piecePath`（凹凸邊）、`scatter`/`arrange`/`clampAll`、`pieceAt`、`drop`（吸附）、`newGame`、`finish`、`bestKey`；圖片程序產生 `genSunset`/`genMosaic`/`genBalloons`，或使用者上傳 `loadFile`。
- **views**：`renderPieces`、`layout`/`relayout`、`draw`、`makeFelt`、`readColors`、`onTheme`（`data-theme` MutationObserver）。
- **依賴**：Google Fonts（Bricolage Grotesque、Noto Sans TC）。
- **既有測試**：無。
- **localStorage**：`jigsaw-best-<cols>x<rows>`（最佳秒數）。
- **音效**：無。
- **輸入**：Pointer Events（pointerdown/move/up/cancel），`touch-action:none`。
- **不可變**：
  - 難度 `LEVELS = [[4,3],[6,4],[8,6],[12,8]]`。
  - 三張內建圖：`sunset`（山谷夕照）、`balloon`（熱氣球）、`mosaic`（幾何拼貼）。
  - 最佳紀錄以「秒數越少越好」比較。
  - 吸附：放下時與正確格位差 `< 0.3` 格（x、y 各自）即歸位鎖定；**只吸附到自己的正確位置，沒有片與片相鄰拼合**（計畫 S4 寫的「相鄰判定」原碼不存在，測試改為「歸位容差」）。
  - 點選判定以 `isPointInPath` 對凹凸邊路徑，由上層往下找、已歸位片不可再拖。

## B2-1 `garden-whack-a-mole` → `whack-a-mole`

- **檔案**：`index.html`（460 行）、`README.md`。
- **玩法**：30 秒內敲 3×3 洞裡冒出的地鼠，連擊加倍，避開炸彈。
- **核心邏輯**：`pickKind(p)`、`spawn`、`whack`、`hide`、`progress`（回合進度 0→1）、`start`/`end`。
- **views**：`setScore`、`popText`。
- **計時**：**不是 RAF**——`setTimeout`（spawn、hide）＋`setInterval`（每秒倒數）。接 `common/timer` 時需包裝這些 timer 的暫停語意，不改節奏數值。
- **依賴**：Google Fonts（Lilita One、Noto Sans TC）。
- **既有測試**：無。
- **localStorage**：`wam-best`。
- **音效**：自有 `tone(freq, dur, type, vol, slide)`；AudioContext 在 L407 建立。
- **輸入**：點擊洞；洞元素 keydown；`document keydown`。另有 `navigator.vibrate(80)`（炸彈）。
- **不可變**：
  - `GAME_SECONDS = 30`；9 個洞。
  - `POINTS = { mole:10, gold:30, helmet:25, ninja:50 }`；炸彈 −20；時鐘 +3 秒；頭盔 2 HP。
  - 連擊：`combo >= 3` 得分 ×2；地鼠逃走斷連擊（炸彈、時鐘不算）。
  - `pickKind`：gold 0.10、helmet 0.12、ninja（p>0.2 時 0.06）、clock 0.05、bomb 0.08+p×0.10，其餘為 mole。
  - 停留時間 `baseStay = {gold:650, ninja:480, helmet:1400, clock:900}` 其餘 1100，`stay = max(320, baseStay - p*450)`；間隔 `gap = 820 - p*480 + random*200`。

## B2-2 `night-market-marbles` → `marbles`

- **檔案**：`index.html`（795 行）、`README.md`。
- **玩法**：夜市彈珠台，蓄力發射 10 顆彈珠，落入洞口／底部槽位得分。
- **核心邏輯（物理）**：`step(b, h)`、`collideCircle`、`laneBall`/`loadBall`、`award`、`jackpot`、`press`/`release`（蓄力）、`rankFor`、`startGame`/`endGame`。釘子陣列 `pins` 於載入時依規則產生。
- **views**：`fitCanvas`、`drawBoard`/`drawBall`/`drawBits`/`drawFlashes`/`drawScene`、`lantern`、`roundTopPath`、`updateComboUI`/`updateFeverUI`、`toast`/`quip`/`burst`、`frame`（RAF，dt 子步 10 次）。
- **依賴**：Google Fonts（Bungee、Noto Sans TC）。
- **既有測試**：無。
- **localStorage**：`marble-best`。
- **音效**：自有 `beep`、`fanfare`、`unlockAudio`（AudioContext L250）。
- **輸入**：拉桿 pointerdown/up（含 setPointerCapture）；Space 蓄力／放開、Enter 開局。
- **不可變**：
  - 幾何：`CX=180, CY=190, RAD=168`、`LEFT=12, DIV_X=316, DIV_W=5`、`LANE_X=334, LANE_REST=588`、`SLOT_TOP=532, BOTTOM=604`。
  - 物理：`G=900`、`R_BALL=6.5`、每幀 10 子步。
  - `SLOT_VALUES = [50,10,20,100,20,10,50]`；洞口 500／200／200；bumpers 5 個座標。
  - `COMBO_WINDOW=5`、`COMBO_MAX=5`、`FEVER_TIME=8`（jackpot 後雙倍）、`GOLD_CHANCE=0.12`（金珠 ×3）；每局 10 顆。
  - `rankFor` 門檻：12000／6000／2500／900。
  - 蓄力速度 `power += dt*0.9`（上限 1）。

## B3-1 `neon-serpent` → `neon-serpent`

- **檔案**：React 18 + Vite + TS。`src/game/`（engine.ts、levels.ts、compileLevel.ts、config.ts、grid.ts）純邏輯已分離；`src/audio/`（core、music、notes、sfx、tracks）；`src/components/`、`src/hooks/`（useSnakeGame、useControls、useAudio、useBoardEffects）、`src/utils/storage.ts`。
- **玩法**：霓虹貪食蛇，8 關，各關有地圖機制（圍籬、傳送門、環繞、巡邏者、熔岩）與專屬配樂。
- **核心邏輯 API**：`createGame`、`retryLevel`、`nextLevel`、`startPlaying`、`togglePause`、`queueDirection`、`getTickInterval`、`step(state, rng)`；`compileLevel(def, index)`；`LEVELS = LEVEL_DEFINITIONS.map(compileLevel)`。亂數可注入（`Rng`）。
- **依賴**：實際只 import `react`、`react-dom`、Tailwind（`@tailwindcss/vite`）。`package.json` 另列 supabase、recharts、framer-motion、dnd-kit、react-router-dom 等多個**未使用**套件（"sandbox-workspace" 範本殘留），hub 不帶入。
- **既有測試**：**無**（無 test 腳本）。
- **localStorage**：`snake-high-score`、`neon-serpent-unlocked-level`、`neon-serpent-difficulty`。
- **音效**：自有 Web Audio 合成（音符表＋每關配樂＋sfx），`useAudio` hook 管理。
- **不可變**：
  - 8 關 `LEVEL_DEFINITIONS` 與配樂代號：`meadow`（草原）、`garden`（花園圍籬）、`crossroads`（十字路口）、`portal`（傳送門）、`wraparound`（無盡迴廊）、`patrol`（巡邏者）、`lava`（熔岩迷宮）、`finale`（終極之蛇）。
  - 難度 `easy {speedFactor 1.3, lives 5}`、`medium {1, 3}`、`hard {0.75, 2}`。
  - `INITIAL_LENGTH=3`、`COMBO_WINDOW_TICKS=30`、`MAX_COMBO_MULTIPLIER=5`、`SLOW_DURATION_TICKS=40`、`SLOW_FACTOR=1.5`、`SHRINK_AMOUNT=3`、`LEVEL_CLEAR_BONUS=50`、`EXPIRY_WARNING_TICKS=12`；`FOODS` 表。

## B3-2 `BeatCraft` → `beatcraft`

- **檔案**：`index.html`、`runtime.js`（143 KB，**已打包的 React runtime**）、`progress.js`、`src/`（App.js、main.js、constants.js、components/×7、hooks/useGame·usePageDecor·useShareCard、game/audio·rules·shareCard）、`tests/`。
- **注意**：CLAUDE.md 第 2 節寫「JS」，實際是 **React（以 `h()` 呼叫，無 JSX、無建置）**。與 CLAUDE.md 第 8 節「除 neon-serpent 外不引入 UI 框架」衝突 → 見 DECISIONS D-04。
- **玩法**：四軌節奏遊戲（D/F/J/K），1P 或雙人，12 關（含 3 個魔王關），每關 30 秒。
- **核心邏輯**：`src/game/rules.js` 已是純函式（`judge`、`applyHit`、`applyMiss`、`isGameOver`、`winnerOf`、`hitRate`、`fallVelocity`、`beatInterval`、`spawnNotes`、`advanceNotes`、`closestNote`…）；`progress.js`（`levels`、`loadProgress`、`saveProgress`、`starsFor`、`recordResult`、`pattern`）。
- **既有測試**：`node --test tests/*.test.js`（game 2、progress 6、session 6 個 test）＋`tests/browser.cjs`；`.github/workflows/test.yml`。
- **localStorage**：`beatcraft.progress.v3`（`[{id, best, stars}]`）。設定 `DEFAULT_SETTINGS` 未見持久化（S6 確認）。
- **音效**：`src/game/audio.js` `createSfx()`。
- **限動圖**：`src/game/shareCard.js`＋`useShareCard`＋`ResultScreen` 內下載／分享按鈕 → 本次不整併（隱藏按鈕、保留程式）。
- **不可變**：
  - 12 關（名稱、BPM 70～240、魔王旗標）、`duration: 30`。
  - `PERFECT_WINDOW=5.5`、`GOOD_WINDOW=11`、`POINTS {perfect:100, good:50}`、連擊加成 `floor(combo/5)*10`。
  - `MAX_LIVES=3`、`COUNTDOWN_SECONDS=3`、`SPEEDS=[0.75,1,1.25]`、`LANE_KEYS=D/F/J/K`、`HIT_LINE=86`、`SPAWN_Y=-12`、`MISS_Y=96`。
  - `starsFor(score)`：>2200 → 3、>1200 → 2、>400 → 1、否則 0；前一關 ≥1 星才解鎖下一關。
  - 既有 14 個 node:test 斷言語意。

## B4-1 `xiangqi` → `xiangqi`

- **檔案**：`index.html`（695 行）、`package.json`（只有 `@playwright/test`）、`playwright.config.js`、`tests/ui.spec.js`、`.github/workflows/test.yml`。
- **玩法**：中國象棋，對電腦（六難度）或雙人同機，含教學模式。
- **核心邏輯**：`initialBoard`、`gen`（走法生成）、`make`/`unmake`、`inCheck`、`legalMoves`、`evaluate`、`quiesce`、`negamax`、`chooseMove(b, red, depth, jitter, qdepth)`；`VALUE = {K:10000,R:900,C:450,H:400,A:200,E:200,P:100}`。
- **教學**：`LESSONS`（10 課，部分為「一步將死」題）、`loadLesson`、`tutMove`、`showTutorial`。
- **依賴**：無（執行期）。
- **既有測試**：Playwright 6 個 test（file:// 開啟；desktop 1280×900、mobile 390×844）：DOM id 齊全、無水平捲動、一般模式控制項可見、教學模式隱藏控制項（回歸）、教學導覽與離開、PvP 紅先且悔棋可按；每個 test 收集 `pageerror` 必須為空。
- **localStorage**：無。
- **音效**：無。
- **不可變**：
  - 六難度 `#level` 選項（depth, jitter[, qdepth]）：新手 `1,500,0`、入門 `1,350`、簡單 `1,120`、普通 `2,40`、進階 `3,6`、困難 `4,6`（qdepth 預設 4）。
  - 蹩馬腿、塞象眼、王不見王、將死與困斃判定。
  - 教學 10 課資料。
  - 上述 6 個 Playwright 斷言語意。

## B4-2 `web-chess` → `chess`

- **檔案**：`index.html`（65 KB）、`engine.js`、`puzzles.js`、`tests/verify-puzzles.js`、`tests/ui-test.js`、`_config.yml`、`README.md`。
- **玩法**：西洋棋，模式：對戰電腦（簡單／中等／困難）、線上對戰（PeerJS）、雙人同機、猜下一步（puzzle）。
- **engine 公開 API**：`newState, fromFen, cloneState, legalMoves, play, make, unmake, status, inCheck, san, sqName, chooseMove, perft`（UMD：`module.exports` 或 `window.Chess`）。
- **依賴**：PeerJS 1.5.4（`cdn.jsdelivr.net`，執行期動態載入）。
- **既有測試**：
  - `node tests/verify-puzzles.js`：以 engine 驗證 6 題（起始局面、所有正解、重播）；`DEPTH=4`、`WIN_THRESHOLD=2`、子力 `[0,1,3,3,5,9,0]`、`MATE=1000`。
  - `node tests/ui-test.js [URL]`：playwright（非 @playwright/test）跑多裝置；全過 exit 0、有失敗 exit 1、中斷 exit 2；輸出「ALL PASS」或「FAILURES: n」。
- **localStorage**：未使用。
- **音效**：未發現 AudioContext（S7 再確認）。
- **不可變**：
  - engine API 形狀。
  - perft 起始局深度 1–4 **實測 = 20 / 400 / 8902 / 197281**（標準值；計畫與 CLAUDE.md 原寫 197282 為筆誤，已更正）。
  - puzzles 6 題：`mate-diagonal`、`mate-smother`、`fork-knight`、`fork-pawn`、`skewer-rook`、`pin-queen`（FEN、正解集合、hintSq）。
  - SAN 輸出字串。
  - `verify-puzzles.js` 與 `ui-test.js` 的 exit code 語意。

---

## 來源版本

| repo | 採用 commit（GitHub） | 本機 `D:\github\` 狀況 |
| --- | --- | --- |
| bingo-game | `bf4ebd9` 2026-11-19 | 無 |
| echo | `faf7a7e` 2026-11-13 | 無 |
| jigsaw-puzzle | `29e9d0e` 2026-11-11 | 有，但不是 git repo |
| garden-whack-a-mole | `0cb5e68` 2026-11-06 | 無 |
| night-market-marbles | `9beb2b2` 2026-11-07 | 同版 |
| neon-serpent | `04d1acf` 2026-11-13（main，PR #3 merge） | 本機 HEAD `7299a6f` 為同功能分支 commit |
| BeatCraft | `3f7c956` 2026-11-11 | 本機 `0cc078f` 2026-10-30，**較舊** |
| xiangqi | `e0028f6` 2026-11-16 | 同版 |
| web-chess | `c34ca1f` 2026-12-01 | 本機 `013f205`，**較舊**（缺 puzzles.js 與 tests/） |

## 待補項

1. echo 無 README：玩法說明以頁內 `#hint` 文案為準（需你確認可接受）。
2. BeatCraft 設定（音效／音樂／減少動態）是否持久化（S6）。
3. web-chess 音效有無（S7）。
4. 舊遊戲 GitHub Pages 網址上的使用者存檔無法直接遷移（不同 origin，見 DECISIONS D-06）。
