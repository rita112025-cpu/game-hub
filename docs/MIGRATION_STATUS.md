# MIGRATION_STATUS — 搬移進度

| 批次 | 遊戲 | 狀態 | 來源 commit |
| --- | --- | --- | --- |
| B1 | bingo | ✅ 已接入（2026-12-11） | `bf4ebd9` |
| B1 | echo | 未開始 | `faf7a7e` |
| B1 | jigsaw | 未開始 | `29e9d0e` |
| B2 | whack-a-mole | 未開始 | `0cb5e68` |
| B2 | marbles | 未開始 | `9beb2b2` |
| B3 | neon-serpent | 未開始 | `04d1acf` |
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
