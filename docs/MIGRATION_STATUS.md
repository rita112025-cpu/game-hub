# MIGRATION_STATUS — 搬移進度

| 批次 | 遊戲 | 狀態 | 來源 commit |
| --- | --- | --- | --- |
| B1 | bingo | ✅ 已接入（2026-12-11） | `bf4ebd9` |
| B1 | echo | ✅ 已接入（2026-12-17） | `faf7a7e` |
| B1 | jigsaw | ✅ 已接入（2026-12-17） | `29e9d0e` |
| B2 | whack-a-mole | ✅ 已接入（2026-12-17） | `0cb5e68` |
| B2 | marbles | ✅ 已接入（2026-12-17） | `9beb2b2` |
| B3 | neon-serpent | ✅ 已接入（2026-12-18） | `04d1acf` |
| B3 | beatcraft | 未開始 | `3f7c956` |
| B4 | xiangqi | 未開始 | `e0028f6` |
| B4 | chess | 未開始 | `c34ca1f` |

---

## bingo

### 搬移對照（原 `index.html` → 新位置）

| 原碼 | 新位置 |
| --- | --- |
| `LEVELS`、`CHEER_MISS`、`CHEER_HIT`、`WIN_TITLES`（L296–L327） | `src/games/bingo/data/levels.ts` |
| `LETTERS`、`RANGES`、`LETTER_OF`、`GOLDEN_CHANCE`（L290–L293）、`range`／`shuffle`（L386–L387）、`allLines`／`LINES`（L392–L400）、`starsFor`（L521–L525）、`pick`（L328） | `src/games/bingo/engine/rules.ts` |
| `startLevel` 發卡洗球、`draw` 判定、`useWild`、`completedLines`、`goalProgress`、`goalDone`、`hotCells`、`afterChange` 判定 | `src/games/bingo/engine/round.ts`（`createRound`、`drawBall`、`useWild`、`evaluate`…） |
| 存檔讀取與 v1/v2→v3 遷移（L336–L356）、`levelClear` 存檔更新（L531–L532） | `src/games/bingo/engine/save.ts`（`loadSave`、`recordClear`、`startLevelIndex`） |
| HTML 結構（L243–L287） | `src/games/bingo/views/dom.ts`（id 改 `data-ref`） |
| CSS（L8–L239） | `src/games/bingo/views/bingo.css`（加 `.bingo-root` 範圍、keyframes 加 `bingo-` 前綴） |
| `beep`、`sfx`（L360–L383） | `src/games/bingo/views/sfx.ts`（走 hub audio channel，參數逐字保留） |
| `launchConfetti`（L642–L660） | `src/games/bingo/views/confetti.ts` |
| `startLevel`／`draw`／`levelClear`／`levelFail`／`showOverlay`／`render`／`renderLevels` 的畫面流程、事件（L663–L673） | `src/games/bingo/views/controller.ts` |
| 空白鍵（L674–L679）、開局關卡（L682） | `src/games/bingo/adapter.ts` |

### 決策

- **A 結算視窗**：保留原版 `position: fixed` 蓋滿畫面；hub 返回列改為 sticky 且 `z-index` 高於遊戲浮層，所以結算時仍可按「返回選單」。
- **B 彩帶**：改掛在遊戲自己的圖層、移除計時器走 TimerScope，離開即清光。外觀參數不變。
- **C 音效開關**：🔊 改切換 bingo 的 audio channel；同一次瀏覽中切換遊戲會記得，不存檔（原版也不存）。
- 所有亂數（發卡、洗球、金球、滾動假號碼、加油文案、彩帶）改為注入的 `rng`，預設 `Math.random`，行為不變；抽號時「先取球再擲金球」的順序照舊。
- 示範遊戲 `placeholder` 從正式註冊表移除，只留給殼層測試使用。

### 存檔遷移

- 舊鍵 `bingo-progress-v1` → `game-hub:bingo:progress`：hub 首次讀取（選單或進入遊戲）時原樣搬一次，舊鍵保留。
- 進入遊戲時再跑原本的版本升級（v1/v2 的「全滿王」星數搬到第 24 關）並寫回。
- 選單進度：`★ 總星數 / 72 · 第 解鎖關 / 24 關`；沒有存檔時顯示「尚未遊玩」。

### 原碼行為紀錄（照舊保留，未修改）

1. 金球音效以 150 ms 延遲播放。
2. 結算視窗開著時空白鍵不抽號，但仍會 `preventDefault`。
3. 按住空白鍵會連續觸發，靠「滾動中」狀態擋掉重複抽號。
4. 次數用完但還有萬用星時不判失敗，提示「快用萬用星救援」。
5. 存檔 `unlocked` 不是數字但版本不同時，原碼會把預設存檔寫回（等同重設進度）。照舊。

### 未整併功能

無。

### 測試

| 層 | 檔案 | 數量 |
| --- | --- | --- |
| 單元 | `tests/games/bingo/levels.test.ts`（24 關對照 README、資料合法性） | 29 |
| 單元 | `tests/games/bingo/rules.test.ts`（12 線、字母範圍、金球常數、星星門檻） | 26 |
| 單元 | `tests/games/bingo/round.test.ts`（發卡、金球門檻與 10% 抽樣、萬用星、過關／失敗／救援、hot） | 17 |
| 單元 | `tests/games/bingo/save.test.ts`（v1/v2/v3 遷移、壞資料、過關紀錄） | 14 |
| adapter | `tests/games/bingo/adapter.test.ts`（掛載、抽一號、殘留歸零、中途離開、舊存檔遷移、打完一局） | 13 |
| Playwright | `tests/games/bingo/bingo.spec.ts`（開局→抽號→返回、空白鍵、遷移與重載、版面）× 3 viewport | 4 × 3 |

### 手動驗證項

- 實際打到過關，看彩帶與結算視窗（自動測試只驗證結算流程，不保證過關或失敗哪一種）。
- 音效實聽：七種音色與原版一致。

---

## echo

### 搬移對照（原 `index.html` → 新位置）

| 原碼 | 新位置 |
| --- | --- |
| `mulberry32`、`DIRS`、`genMaze`、`canMove`、`shortestPath`（L57–L98） | `src/games/echo/engine/maze.ts`（逐字搬移、補型別） |
| `pulseBudget`、`starsFor`、`levelSize`、`levelSeed`、`WAVE_MS`／`FADE_MS`／`WAVE_R`（L99–L105） | `src/games/echo/engine/rules.ts`（另定 `FAIL_DELAY_MS = WAVE_MS + 100`） |
| `buildSegs`、`startLevel` 狀態、`firePulse`／`bump`／`move`／`checkEmpty`／`fail`、`frame` 內的脈衝照牆 | `src/games/echo/engine/state.ts`（時間由呼叫端傳入；`updateWaves`） |
| `loadProgress`、`win` 的存檔部分（L111–L119、L179–L181） | `src/games/echo/engine/save.ts` |
| HTML 結構（L33–L51） | `src/games/echo/views/dom.ts`（id 改 `data-ref`） |
| CSS（L8–L29） | `src/games/echo/views/echo.css`（加 `.echo-root` 範圍） |
| `resize`、`frame` 繪圖（L159–L167、L221–L291） | `src/games/echo/views/render.ts` |
| `updateHUD`、`showOverlay`、`win`／`fail` 流程、滑動、按鈕、resize 監聽（L149–L326） | `src/games/echo/views/controller.ts` |
| 鍵盤（L307–L316）、啟動（L329–L337） | `src/games/echo/adapter.ts` |

### 決策

- **滿版高度**：hub 返回列改為固定高度 `--game-bar-h`（62px），echo 根元素高度為 `100dvh - --game-bar-h`（舊瀏覽器退回 `100vh`），畫面不捲動。原版頂端的 `safe-area-inset-top` 由 hub 返回列取代，不再加在遊戲內。
- **選單進度**：關卡無上限，`GameProgress` 的 `stars.total`、`levels.total` 改為選填；沒有總數時顯示「★ 總星數 · 已到第 N 關」。
- **RAF 迴圈**：原版 `requestAnimationFrame(frame)` 永不停止，改用 `common/timer` 的 `createLoop`，離開時停止。
- **計時與監聽**：失敗判定的 900 ms 計時改走 TimerScope；window resize 與 `ResizeObserver` 在離開時解除；遊戲區的滑動與按鈕監聽以 `AbortController` 一次解除。
- **撞牆抖動**的亂數改為注入（預設 `Math.random`）；迷宮仍由種子決定。
- **canvas 無法使用**時掛載失敗，由 hub 顯示錯誤訊息（原版會直接拋錯）。
- **音效**：原碼沒有，不新增（D-08），`ctx.audio` 不使用。

### 存檔遷移

- 舊鍵 `echoMaze.v1` → `game-hub:echo:progress`：hub 首次讀取時原樣搬一次，舊鍵保留。形狀 `{ unlocked, best: { 關卡編號: 星數 } }` 不變。
- 檢查規則同原碼：`unlocked` 是數字且 `best` 是物件才採用，否則視為新玩家。

### 原碼行為紀錄（照舊保留，未修改）

1. 撞牆會扣一次脈衝，並照亮附近的牆。
2. 脈衝用到 0（不論發脈衝或撞牆）後 900 ms 判定失敗；這段時間不能移動，即使出口只差一步。
3. 「重試」沿用同一個種子；「下一關」、◀ ▶ 換關改用該關預設種子。
4. 從第 25 關起迷宮固定 14×14，關卡無上限。
5. 開局從已解鎖的最高關開始。
6. 結算視窗開著時 Enter 會按「下一關」（過關）或「重試」（失敗）；方向鍵與空白鍵在非遊戲狀態下無作用但仍 `preventDefault`。

### 修正原碼的問題（待確認）

- **脈衝半徑為負時拋錯**（2026-12-17，jigsaw 批次的 Playwright 偶發失敗時發現）：畫面更新的時間戳可能早於發出脈衝時記下的 `performance.now()`，算出的半徑為負，`arc` 拋 `IndexSizeError`。原碼每幀先排下一幀再畫，所以只是那一幀沒畫完；hub 的 `createLoop` 畫完才排下一幀，拋錯會讓整個畫面停住。修正：半徑為負的那一幀不畫這一圈波紋（`views/render.ts`），脈衝照牆的判定不變。測試：`state.test.ts`、`adapter.test.ts`「繪圖迴圈的時間戳」（假 canvas 的 `arc` 與瀏覽器一樣遇負半徑拋錯，未修正時此測試會失敗）。

### 未整併功能

- **網址參數 `?level=N&seed=M`**（L328–L335）：hub 用 hash 路由，無法帶入。HUD 仍顯示種子。原碼中只為此保留的 `seedOverride` 變數也一併拿掉。

### 測試

| 層 | 檔案 | 數量 |
| --- | --- | --- |
| 單元 | `tests/games/echo/maze.test.ts`（固定種子迷宮與原版逐格相同、完美迷宮、邊界） | 10 |
| 單元 | `tests/games/echo/rules.test.ts`（常數、關卡公式、11 關路徑長與脈衝預算對照原版、星星門檻） | 38 |
| 單元 | `tests/games/echo/state.test.ts`（開局、最短路徑過關、撞牆、脈衝、ending、照牆、時間戳早於脈衝） | 13 |
| 單元 | `tests/games/echo/save.test.ts`（讀檔檢查、過關紀錄） | 10 |
| adapter | `tests/games/echo/adapter.test.ts`（HUD、繪圖迴圈、鍵盤／按鈕／滑動、過關與 Enter、900 ms 失敗、殘留歸零、ResizeObserver、遷移、負半徑不中斷迴圈） | 17 |
| Playwright | `tests/games/echo/echo.spec.ts`（開局→脈衝→返回、按鈕與滑動、遷移與重載、滿版版面）× 3 viewport | 4 × 3 |

快照值（第 1 關與 8×8 種子 12345 的迷宮、11 關的路徑長）是直接執行原 repo `<CORE>` 區段算出的。

### 手動驗證項

- 實際用手機滑動走完一關（自動測試以滑鼠事件模擬滑動）。
- 失敗後的整張迷宮揭露、出口方塊與出口方向微光的外觀。

---

## jigsaw

### 搬移對照（原 `index.html` → 新位置）

| 原碼 | 新位置 |
| --- | --- |
| `LEVELS`（L122）、`rng`（L128）、`fmt`（L130）、歸位容差與各時序常數 | `src/games/jigsaw/engine/rules.ts` |
| `newGame` 的裁切、凹凸邊與洗牌（L288–L300）、`drop` 的歸位判定（L381–L382） | `src/games/jigsaw/engine/pieces.ts`（`cropFor`、`createPieces`、`trySnap`） |
| `layout`、`scatter`、`arrange`、`clampAll`、拖曳範圍限制（L245–L279、L374） | `src/games/jigsaw/engine/layout.ts`（純函式，另拆出 `arrangeOrder`、`arrangeSlots`） |
| `bestKey`、`finish`／`updateStats` 的紀錄比較（L311–L317） | `src/games/jigsaw/engine/save.ts` |
| `genSunset`、`genMosaic`、`balloon`、`genBalloons`、`IMAGES`（L134–L204） | `src/games/jigsaw/data/images.ts`（逐字搬移、補型別） |
| HTML 結構（L77–L115） | `src/games/jigsaw/views/dom.ts`（id 改 `data-ref`） |
| CSS（L13–L73） | `src/games/jigsaw/views/jigsaw.css`（加 `.jigsaw-root` 範圍） |
| `makeFelt`、`TAB`／`piecePath`、`renderPieces`、`draw`（L209–L242、L325–L355） | `src/games/jigsaw/views/render.ts` |
| `readColors`、`newGame` 流程、計時、指標操作、控制項、上傳、主題與縮放監聽 | `src/games/jigsaw/views/controller.ts` |
| 啟動（L428–L435） | `src/games/jigsaw/adapter.ts` |

### 決策

- **外部字型**：不載入 Google Fonts（Bricolage Grotesque、Noto Sans TC），字型清單照原碼保留，改由系統字型顯示（Windows 為微軟正黑體）。標題與數字字形和原版略有不同。
- **淺色／深色**：色彩變數改掛在 `.jigsaw-root`，仍跟隨系統 `prefers-color-scheme`；系統主題切換的監聽離開時解除。
- **選單進度**：顯示已完成的最難難度，例如「最佳 95 秒（48 片）」（秒數無條件捨去，同 `fmt`）；沒有紀錄顯示「尚未遊玩」。不需要改 hub。
- **上傳**：選檔與拖檔到桌面都保留；圖片暫存網址在換圖或離開遊戲時釋放（原碼成功載入後從不釋放）。上傳的圖片同原版不存檔。
- **計時與排程**：統計更新 500 ms（setInterval）、完成畫面延遲 450 ms、縮放防抖 60 ms 改走 TimerScope；單次 RAF 在離開時取消；`ResizeObserver` 離開時解除；畫布、按鈕、上傳的監聽以 `AbortController` 一次解除。
- **亂數**：凹凸邊、洗牌、散放改為注入（預設 `Math.random`）；內建圖片與絨布紋理照原碼用固定種子。
- **canvas 無法使用**時掛載失敗，由 hub 顯示錯誤訊息。
- 原碼掛在碎片物件上的 `pad`／`path`／`canvas` 改存在 `Map<Piece, Sprite>`，引擎資料保持純資料。

### 存檔遷移

- 舊鍵 `jigsaw-best-<cols>x<rows>`（4 個）→ `game-hub:jigsaw:best-<cols>x<rows>`：hub 首次讀取時各自原樣搬一次，舊鍵保留。

### 與 CLAUDE.md 紅線表不符（以原碼為準，待確認）

- 紅線表寫最佳紀錄「以秒數少者為佳」；原碼實際存的是**毫秒**（`String(Math.round(elapsed))`，例如 `"95234"`）。比較規則同為「少者為佳」。照原碼存毫秒，CLAUDE.md 與 GAME_INVENTORY 都未修改。

### 原碼行為紀錄（照舊保留，未修改）

1. 計時從第一次抓起碎片開始，不是開局。
2. 碎片只吸附到自己的正確位置（x、y 各自差 < 0.3 格），沒有片與片拼合；已歸位的碎片不能再拖。
3. 拼完後 450 ms 才顯示完成畫面；「欣賞成品」只關閉畫面，碎片仍不能拖，要按「重新打散」或換難度、換圖。
4. 桌面縮放時：橫直方向改變則未歸位碎片重新散放，否則只把超出畫面的碎片拉回。
5. 整理碎片：邊框片優先，再依列、欄，排在最前面的放最上層；全部歸位時按了沒反應。
6. 最佳紀錄只在「沒有舊紀錄或更快」時寫入；紀錄值壞掉時「本難度最佳」原碼會顯示 `NaN:NaN`，照舊。

### 未整併功能

- **`<html data-theme>` 手動主題**（L27–L31、L432）：原碼用 MutationObserver 監看這個屬性，可強制淺色或深色。hub 沒有這個開關，拿掉監看，只跟隨系統主題。
- **Google Fonts**（L8–L10）：見決策。

### 測試

| 層 | 檔案 | 數量 |
| --- | --- | --- |
| 單元 | `tests/games/jigsaw/rules.test.ts`（4 難度、3 張內建圖、容差與時序常數、`fmt`） | 11 |
| 單元 | `tests/games/jigsaw/pieces.test.ts`（凹凸邊與洗牌對照原版、相鄰互補、外框平邊、裁切、歸位容差邊界） | 20 |
| 單元 | `tests/games/jigsaw/layout.test.ts`（6 組排版、散放、整理位置與堆疊順序對照原版；托盤範圍、整理順序、邊界限制） | 17 |
| 單元 | `tests/games/jigsaw/save.test.ts`（鍵名、毫秒比較、顯示、選單用最難紀錄） | 9 |
| adapter | `tests/games/jigsaw/adapter.test.ts`（開局畫面、切換難度與圖片、拼完 12 片、完成畫面延遲、新舊紀錄文案、欣賞成品、上傳錯誤、殘留歸零、ResizeObserver 與主題監聽解除、遷移） | 13 |
| Playwright | `tests/games/jigsaw/jigsaw.spec.ts`（實際拖完 12 片→完成→選單紀錄、遷移與重載、版面）× 3 viewport | 3 × 3 |

對照值（4×3 切片、6 組排版、散放與整理位置）是直接執行原 repo 對應函式算出的。

### 手動驗證項

- 上傳自己的圖片（選檔與拖檔）實際拼一局。
- 深色系統主題下的外觀。
- 手機觸控拖曳的手感（自動測試以滑鼠事件模擬）。

## whack-a-mole

### 搬移對照（原 `index.html` → 新位置）

| 原碼 | 新位置 |
| --- | --- |
| `GAME_SECONDS`（L242）、`POINTS`（L306）、`progress`（L316–L318）、`pickKind`（L321–L332）、停留與間隔公式（L348–L352）、`whack` 與 `start` 的數值與時序 | `src/games/whack-a-mole/engine/rules.ts`（另拆出 `stayFor`、`gapFor`、`gainFor`） |
| `setScore`、`hide` 的連擊判定、`spawn` 選洞與抽角色、`whack` 計分、`start`、倒數、`end` 的最高分判定 | `src/games/whack-a-mole/engine/round.ts`（純函式，時間與亂數由呼叫端傳入） |
| HTML 結構與角色 SVG（L157–L238） | `src/games/whack-a-mole/views/dom.ts`（id 改 `data-ref`；`<template>` 改字串常數） |
| CSS（L11–L152） | `src/games/whack-a-mole/views/whack-a-mole.css`（加 `.wam-root` 範圍；草地背景從 body 移到根元素；keyframes 改名 `wam-pop`） |
| `tone`（L280–L290） | `src/games/whack-a-mole/views/sfx.ts`（走 hub audio channel，參數逐字保留） |
| `popText`、各函式的畫面與音效部分、洞的輸入、按鈕、`visibilitychange`、開局前探頭畫面（L297–L456） | `src/games/whack-a-mole/views/controller.ts` |
| 數字鍵 1–9（L400–L403） | `src/games/whack-a-mole/adapter.ts`（走 `common/keyboard`） |

### 決策

- **hub 音效加 `slide`**：原碼 `tone()` 的滑音參數（頻率指數滑到 `max(40, freq + slide)`）加進 `common/audio.ts` 的 `ToneOptions`，選填，不傳時行為不變。
- **靜音存檔**：照原碼存在 `game-hub:whack-a-mole:muted`；按鈕切換的是 whack-a-mole 自己的 audio channel。
- **玩到一半離開**：安靜結束這一局。分數較高仍存成最高分，但不出聲、不顯示結算畫面。切到背景分頁照原碼結束並顯示結算畫面。
- **計時**：原碼沒有暫停，所以不加暫停（回答 D-09 留下的問題）。開局 400 ms、每秒倒數、停留、間隔、打中後 180 ms、彈字 650 ms、音效延遲 70／80／150 ms 全部改走 TimerScope，離開時一次清光。
- **AudioContext**：原碼在按「開始」時建立；hub 由 audio 模組在第一次出聲時建立，時機相同（開始時會播開局音）。
- **外部字型**：不載入 Google Fonts（Lilita One、Noto Sans TC），字型清單照原碼保留，改由系統字型顯示；標題、分數的字形和原版不同。
- **選單進度**：有最高分時顯示「最佳 N 分」，否則「尚未遊玩」。不需要改 hub。

### 存檔遷移

- `wam-best` → `game-hub:whack-a-mole:best`、`wam-muted` → `game-hub:whack-a-mole:muted`：hub 首次讀取時各自原樣搬一次，舊鍵保留。

### 原碼行為紀錄（照舊保留，未修改）

1. 地鼠、金地鼠、頭盔地鼠、忍者地鼠沒被打到就縮回去時連擊歸零；炸彈、鬧鐘縮回去不影響連擊。頭盔只敲一下就逃走也會斷連擊。
2. 打到炸彈扣 20 分並讓連擊歸零，分數最低到 0。
3. 頭盔地鼠第一下只發出「叮！」並出現裂痕，不計分、不影響連擊。
4. 鬧鐘加時可以讓時間超過 30 秒；剩 ≤5 秒時數字變紅並滴答，加時後超過 5 秒才恢復。
5. 分數高於最高分才更新最高分（同分不算）；分數大於 0 才顯示「新紀錄！」。
6. 打中後 180 ms 洞才空出來，這段時間同一個洞不會冒出新角色。
7. 炸彈讓手機震動 80 ms（瀏覽器支援時）。
8. 回合結束時收起所有洞不會斷連擊；開局才把連擊歸零。

### 未整併功能

- **Google Fonts**（L7–L8）：見決策。

### 測試

| 層 | 檔案 | 數量 |
| --- | --- | --- |
| 單元 | `tests/games/whack-a-mole/rules.test.ts`（常數、`pickKind` 各區間邊界與抽樣比例、停留下限、間隔、進度、得分） | 43 |
| 單元 | `tests/games/whack-a-mole/round.test.ts`（開局、亂數取用順序、只選空洞、各角色計分、連擊加倍與歸零、倒數、最高分判定） | 25 |
| 單元 | `tests/hub/audio.test.ts` 新增 `slide` 兩項（滑音目標、最低 40 Hz）與「不傳時不滑音」 | 2（＋1 斷言） |
| adapter | `tests/games/whack-a-mole/adapter.test.ts`（探頭畫面、開局時序、點擊／數字鍵／Enter、連擊、炸彈震動、頭盔、鬧鐘與變紅、30 秒結算、背景分頁、音色、靜音存檔、中途離開、殘留歸零、遷移） | 20 |
| Playwright | `tests/games/whack-a-mole/whack-a-mole.spec.ts`（固定亂數與時鐘：點擊與數字鍵打中→30 秒→新紀錄→選單最高分、遷移與重載、版面）× 3 viewport | 3 × 3 |

### 手動驗證項

- 實際玩一局的節奏手感與音效（自動測試以假時鐘與假音訊驗證）。
- 手機上炸彈的震動。

## marbles

### 搬移對照（原 `index.html` → 新位置）

| 原碼 | 新位置 |
| --- | --- |
| 畫面尺寸（L162）、幾何與物理常數（L182–L188）、連擊／好運／金珠（L191–L194）、洞口與彈墊（L196–L206）、連擊倍率（L313）、蓄力與拉桿（L368、L697、L743）、`rankFor`（L761–L767）、`QUIPS`（L275） | `src/games/marbles/engine/rules.ts`（另拆出 `comboMult`、`launchSpeed`） |
| 釘陣產生與篩選（L207–L227） | `src/games/marbles/engine/board.ts`（`buildPins`、`DIVIDERS`） |
| `collideCircle`、`step`（L333–L431） | `src/games/marbles/engine/physics.ts`（出聲、粒子、計分改成在原位置呼叫 emit） |
| 狀態、`laneBall`／`loadBall`、`award` 與 `jackpot` 的數值部分、連擊與好運倒數、`press`／`release`、`startGame`／`endGame` | `src/games/marbles/engine/round.ts` |
| HTML 結構（L128–L158） | `src/games/marbles/views/dom.ts`（id 改 `data-ref`；外層加 `.marbles-layout`） |
| CSS（L11–L123） | `src/games/marbles/views/marbles.css`（加 `.marbles-root` 範圍；body 的背景與版面移到根元素與 `.marbles-layout`） |
| `beep`、`fanfare`（L242–L255） | `src/games/marbles/views/sfx.ts`（走 hub audio channel） |
| `fitCanvas`、`burst`、`roundTopPath`／`lantern`／`drawBoard`／`drawBall`／`drawBits`／`drawFlashes`／`drawScene`、特效推進 | `src/games/marbles/views/render.ts` |
| `hud`、`toast`／`quip`、`updateComboUI`／`updateFeverUI`、`frame`、輸入（L238–L758 的畫面部分） | `src/games/marbles/views/controller.ts` |
| 啟動（L790–L791） | `src/games/marbles/adapter.ts` |

### 決策

- **中途離開**：照原碼不存分（原碼只在 10 顆打完時寫最高分）。
- **版面**：手機直排與桌機（≥1000px）左側欄＋機台都保留。機台寬度的視窗高度算式多扣返回列高度（`--game-bar-h`），手機上整台仍落在一屏內。
- **音效**：原版沒有靜音按鈕，不另外加，跟隨 hub 總開關。原碼的 `unlockAudio` 由 hub audio 在第一次出聲時建立或恢復 AudioContext 取代。`fanfare` 原碼用 setTimeout 每 90 ms 一個音，改用音訊時鐘的 `when` 排程，間隔相同。
- **計時**：繪圖改用 `createLoop`（第一幀 dt 為 0，原碼是載入到第一幀的時間，之後同樣夾在 0.033 秒）；提示、連擊徽章、中大獎後的延遲提示改走 TimerScope；叮聲節流與提示時間改用注入的時間來源。
- **亂數**：碰撞偏移、卡住偵測、金珠、顏色、粒子、俏皮話、畫面震動全部改為注入（預設 `Math.random`），取用順序與原碼相同。
- **彈墊閃光**：原碼寫在模組層級的 `bumpers` 常數上，改成每局一份，常數本身不變。
- **外部字型**：不載入 Google Fonts（Bungee、Noto Sans TC），字型清單照原碼保留；分數與畫布上的格子數字改由系統字型顯示，字形和原版不同。
- **選單進度**：有最高分時顯示「最佳 N 分」，否則「尚未遊玩」。不需要改 hub。
- **canvas 無法使用**時掛載失敗，由 hub 顯示錯誤訊息。

### 存檔遷移

- `marble-best` → `game-hub:marbles:best`：hub 首次讀取時原樣搬一次，舊鍵保留。

### 原碼行為紀錄（照舊保留，未修改）

1. 彈珠一離開發射道就裝填下一顆，場上可以同時有好幾顆。
2. 力道不夠時彈珠滑回拉桿上，不少一顆；要等彈珠停在拉桿上才能再蓄力。
3. 每局保證至少一顆金珠：前面都沒出現時，最後一顆變「壓軸金珠」。中大獎送的 2 顆也算在「最後一顆」的判定裡。
4. 連擊倍率是 `1 + floor(combo/2)`：連擊 2 才 ×2、4 才 ×3，最高 ×5；5 秒內沒再得分就歸零。
5. 實際得分 = 格子分數 × 連擊 × 好運（×2）× 金珠（×3）。得分 ≥300 顯示大提示，≥800 為特大提示；其餘 30% 機率冒一句俏皮話（前一個提示還在時不冒）。
6. 物理每幀最多推進 0.033 秒（畫面卡頓時彈珠變慢，不會穿牆）；結果與幀率有關。彈珠幾乎靜止超過 1.2 秒會被推一下。
7. 分數高於最高分才更新（同分不算）。

### 未整併功能

- **Google Fonts**（L7–L8）：見決策。

### 測試

| 層 | 檔案 | 數量 |
| --- | --- | --- |
| 單元 | `tests/games/marbles/rules.test.ts`（紅線表常數、連擊倍率、發射速度、排名門檻、俏皮話） | 23 |
| 單元 | `tests/games/marbles/board.test.ts`（116 根釘子逐顆對照原版、隔板、間隙） | 4 |
| 單元 | `tests/games/marbles/physics.test.ts`（6 條軌跡逐步對照原版：全力／半力／力道不足發射、場上落下、彈墊、中央杯；卡住偵測；拉桿停靠點；碰撞） | 10 |
| 單元 | `tests/games/marbles/round.test.ts`（裝填與亂數順序、金珠機率與保底、計分倍率、中大獎、倒數、拉桿、結束） | 18 |
| adapter | `tests/games/marbles/adapter.test.ts`（開局、蓄力發射、滑回、畫面按住、裝填時機、空白鍵與 Enter、金珠提示、打完一局新紀錄與排名、未破紀錄、中途離開不存分、殘留歸零、canvas 失敗、遷移） | 17 |
| Playwright | `tests/games/marbles/marbles.spec.ts`（拉桿發射得分→中途返回不存分、空白鍵打完一局→新紀錄→選單最高分、遷移與重載、一屏版面與桌機側欄）× 3 viewport | 4 × 3 |

物理對照值是把原 repo 的 `step`／`collideCircle` 原樣執行、用同一個種子亂數與固定子步算出的。

### 手動驗證項

- 實際玩一局的手感、音效與聲光（自動測試以假時鐘、假音訊、假畫布驗證）。
- 手機觸控按住拉桿或畫面蓄力。

---

## neon-serpent

原 repo 是 React 18 + Vite + Tailwind v4（約 3000 行，沒有測試）。依 DECISIONS D-02 保留 React、掛載點隔離；Tailwind 隔離與卸載歸零都做到了，不需要改走 iframe。

### 新增依賴（2026-12-18 使用者同意）

| 套件 | 版本 | 位置 |
| --- | --- | --- |
| `react`、`react-dom` | ^18.3.1 | dependencies（與原版同一大版本） |
| `@types/react`、`@types/react-dom` | ^18.3.33、^18.3.7 | devDependencies |
| `tailwindcss`、`@tailwindcss/vite` | ^4.3.5 | devDependencies |

沒有加 `@vitejs/plugin-react`：Vite 本身就能編譯 TSX（`tsconfig` 加 `jsx: react-jsx`），只少了開發時的 React 熱更新。原版 `package.json` 其餘未使用的套件都不帶入。

### 搬移對照（原 `src/` → 新位置）

| 原檔案 | 新位置 |
| --- | --- |
| `game/engine.ts`、`compileLevel.ts`、`config.ts`、`grid.ts` | `src/games/neon-serpent/engine/`（逐字相同，只改 import 路徑） |
| `game/levels.ts` | `src/games/neon-serpent/data/levels.ts`（只改 import 路徑；`LEVEL_DEFINITIONS` 加上 `export` 給測試讀） |
| `types.ts` | `src/games/neon-serpent/types.ts`（逐字相同） |
| `App.tsx`、`components/*`、`hooks/*` | `src/games/neon-serpent/views/`（只改 import 路徑；`useSnakeGame` 的存檔鍵名改用命名空間內的鍵） |
| `audio/notes.ts`、`tracks.ts`、`sfx.ts` | `src/games/neon-serpent/views/audio/`（只改 import 路徑） |
| `audio/core.ts` | `views/audio/core.ts`（改接 hub audio channel，見決策） |
| `audio/music.ts` | `views/audio/music.ts`（加 `Music.dispose()`，見決策） |
| `utils/storage.ts` | `views/storage.ts`（函式簽名不變，改讀寫 hub 的 GameStorage） |
| `index.css` | `views/neon-serpent.css`（範圍化，見決策）＋ `views/preflight.scoped.css` |
| `main.tsx` | `views/mount.tsx`（`createRoot` 掛到 `.neon-root`，卸載時清理） |
| — | `src/games/neon-serpent/adapter.ts`（新寫：遷移、動態載入、卸載、選單進度） |

### 決策

- **動態載入**：React、畫面與 Tailwind 樣式都在 `views/mount.tsx` 的 chunk（JS 183 KB／gzip 60 KB、CSS 33 KB）；adapter 不 import 關卡資料（關卡數用 `LEVEL_COUNT = 8`，測試釘住等於 `LEVELS.length`），選單首頁的 JS 只多 3.6 KB。動態載入尚未完成就離開時，載入完成後不掛上。
- **Tailwind 隔離**：
  - 不用 `@import "tailwindcss"`，改成分別載入 theme、範圍化 preflight、utilities；utilities 加 `source(none)` 並以 `@source "../"` 只掃描 neon-serpent 自己的檔案。
  - `preflight.scoped.css` 由 Tailwind 4.3.5 的 `preflight.css` 機械轉換：`html`／`:host` → `.neon-root`，其餘選擇器加 `:where(.neon-root)` 前綴（特異度不變），內容沒有其他修改。
  - 原碼自訂的 class（`.glass`、`.neon-text`、`.neon-floor`、動畫 class 等）與捲軸樣式加 `.neon-root` 前綴；原碼對 `html`、`body`（禁止下拉重新整理、撐滿）與 `#root` 的設定改套在 `.neon-root`，高度扣掉返回列。
  - Tailwind 工具類本身沒有前綴，而動態載入的 CSS 離開遊戲後仍留在頁面上。目前和 hub、其他 5 款遊戲沒有同名 class，由 `style-isolation.test.ts` 用 Tailwind 編譯器算出實際產生的工具類來把關；後續接入的遊戲撞名也會被擋下。
- **音效**：原碼自建、永不關閉的 AudioContext 改接 hub 的 neon-serpent channel（`connect()`）；原碼的音量 master gain 保留在 channel 輸出之前。遊戲內的音效開關、配樂開關、音量滑桿照舊，疊在 hub 總開關之上。原碼在模組載入時讀設定，改成掛載時（舊存檔遷移之後）才讀。
- **配樂停止**：原碼 `Music.stop()` 淡出後留一個 400 ms 計時器才切斷 bus，卸載後仍在。新增 `Music.dispose()`：卸載時立刻清掉排程計時器與所有待切斷的 bus。遊戲中切換曲目仍走原本的淡出。
- **鍵盤**：保留原 hook（window keydown，卸載時移除），不改寫成 `common/keyboard`；殘留測試確認歸零。R 回到遊戲自己的關卡選單（照原碼），不是 hub 選單；Esc 與 P 暫停。
- **名稱與強調色**：hub 顯示名「貪吃蛇」（原碼畫面標題）；強調色 `#34d399`（第 1 關主題色）。
- **外部資源**：不載入 Google Fonts（Orbitron）；`--font-display` 的字型清單照原碼保留，標題與數字由系統字型顯示，字形與原版不同。原 `index.html` 的 Font Awesome（程式碼沒用到）、沙盒範本的主題切換與 iframe 錯誤回報腳本都不帶入。
- **選單進度**：有解鎖紀錄時顯示「第 N / 8 關」（N = 已解鎖關卡），有最高分時顯示「最佳 N 分」。
- **Vitest 設定**：Vitest 預設把 CSS 讀成空字串；`vite.config.ts` 的 `test.css.include` 只讓 `?raw` 讀原文，給樣式隔離測試用，一般 CSS import 照舊不處理。

### 存檔遷移

hub 首次讀取時各搬一次，舊鍵保留：

| 舊 key | 新 key |
| --- | --- |
| `snake-high-score` | `game-hub:neon-serpent:high-score` |
| `neon-serpent-unlocked-level` | `game-hub:neon-serpent:unlocked-level` |
| `neon-serpent-difficulty` | `game-hub:neon-serpent:difficulty` |
| `neon-serpent-sound-enabled` | `game-hub:neon-serpent:sound-enabled` |
| `neon-serpent-sound-volume` | `game-hub:neon-serpent:sound-volume` |
| `neon-serpent-music-enabled` | `game-hub:neon-serpent:music-enabled` |

### 原碼行為紀錄（照舊保留，未修改）

1. 最高分只在遊戲結束、過關或全破時寫入，而且要高於現有最高分；0 分不寫。中途離開或失去一條命都不寫。
2. 解鎖關卡只在過關時寫入。失去一條命後重來會保留分數與已吃蘋果數。
3. 分頁隱藏或手機鎖定時自動暫停。
4. Space／Enter 在焦點位於按鈕或輸入框時不觸發開始／繼續（讓按鈕自己的鍵盤行為優先）。
5. 虛擬方向鍵只在窄螢幕顯示，用 `touchstart` 觸發；桌機用鍵盤。
6. 棋盤大小用 `min(28rem, 44svh)`，沒有扣掉 hub 返回列：iPhone 13（390×664）頁面比視窗高 17px，虛擬方向鍵 ▼ 有一小截要捲動才看得到；棋盤本身完整在視窗內，360×740 剛好一屏。版面照原碼不改。

### 未整併功能

- **Google Fonts（Orbitron）、Font Awesome**：見決策。
- **原 `index.html` 的沙盒範本腳本**（主題切換、iframe 錯誤回報）：與玩法無關。

### 測試

| 層 | 檔案 | 數量 |
| --- | --- | --- |
| 單元 | `tests/games/neon-serpent/levels.test.ts`（8 關參數、地圖雜湊、圖例集合、起點唯一、傳送門成對、編譯結果、配樂代號；`compileLevel` 的地圖檢查） | 43 |
| 單元 | `tests/games/neon-serpent/engine.test.ts`（紅線常數；12 局固定亂數自動對局與原碼逐局比對；開局、轉向佇列、撞擊、穿越邊界、傳送門、連擊、三種特殊食物、倒數、過關獎勵、全破、速度、巡邏者） | 42 |
| adapter | `tests/games/neon-serpent/adapter.test.ts`（實際掛載 React：開局、方向鍵與 WASD、暫停、R 回關卡選單、遊戲結束寫最高分、音效接 hub channel、hub 關音效；6 個 key 遷移與套用；卸載後計時器、監聽、DOM 歸零與配樂 bus 切斷；載入中卸載；重新掛載） | 21 |
| 單元 | `tests/games/neon-serpent/style-isolation.test.ts`（Tailwind 實際產生的工具類與其他 class 無交集；CSS 只掃描 neon 檔案、無全域 preflight；每條規則都在 `.neon-root` 內） | 3 |
| Playwright | `tests/games/neon-serpent/neon-serpent.spec.ts`（轉向→撞牆失去一條命→再試→返回選單、暫停、6 個 key 遷移與重載、版面、離開後選單與打地鼠的計算樣式不變）× 3 viewport | 5 × 3 |

- 對局參考值：把原 repo 的 `src/game/*` 原樣執行（只補 `.ts` 副檔名與 `import type`），用 `tests/games/neon-serpent/replay.ts` 的同一個自動對局程式與種子亂數算出，存在 `replay.golden.ts`。
- 樣式測試的有效性已驗證：暫時把 CSS 改回原碼的 `@import "tailwindcss"` 時，Playwright 樣式測試失敗（選單 8 個元素的樣式都被改掉），還原後通過。

### 手動驗證項

- 實際玩一局的手感、配樂與音效（自動測試以假時鐘、假音訊驗證）。
- 手機上滑動轉向（原碼的 swipe；自動測試只點虛擬方向鍵）。
