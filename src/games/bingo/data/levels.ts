// 搬移自 bingo-game index.html（bf4ebd9）L296–L327，數值與文字逐字保留。

interface LevelBase {
  readonly name: string;
  readonly desc: string;
  /** 抽號次數上限。 */
  readonly limit: number;
}

/** type 'lines' 需完成 need 條線；type 'pattern' 需圈滿 cells 指定格。 */
export type Level =
  | (LevelBase & { readonly type: 'lines'; readonly need: number })
  | (LevelBase & { readonly type: 'pattern'; readonly cells: readonly number[] });

export const LEVELS: readonly Level[] = [
  { name: '暖身賽', desc: '完成任意 1 條連線', type: 'lines', need: 1, limit: 35 },
  { name: '四角落', desc: '圈滿卡片的 4 個角', type: 'pattern', cells: [0, 4, 20, 24], limit: 40 },
  { name: '雙線', desc: '完成任意 2 條連線', type: 'lines', need: 2, limit: 40 },
  { name: '三線', desc: '完成任意 3 條連線', type: 'lines', need: 3, limit: 45 },
  { name: '大十字', desc: '圈滿中間的橫線和直線', type: 'pattern', cells: [10, 11, 12, 13, 14, 2, 7, 17, 22], limit: 50 },
  { name: '大叉叉', desc: '圈滿兩條對角線', type: 'pattern', cells: [0, 6, 12, 18, 24, 4, 8, 16, 20], limit: 50 },
  { name: '外框', desc: '圈滿最外圈 16 格', type: 'pattern', cells: [0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24], limit: 62 },
  // 圖形挑戰（第 8 關起），最後一關為全滿王
  { name: '笑臉', desc: '畫出一張笑臉 😊（眼睛＋嘴巴）', type: 'pattern', cells: [6, 8, 15, 19, 21, 22, 23], limit: 45 },
  { name: '四線', desc: '完成任意 4 條連線', type: 'lines', need: 4, limit: 48 },
  { name: '菱形', desc: '圈出一個菱形 ◇', type: 'pattern', cells: [2, 6, 8, 10, 14, 16, 18, 22], limit: 46 },
  { name: 'T 字', desc: '最上排＋中間直線', type: 'pattern', cells: [0, 1, 2, 3, 4, 7, 12, 17, 22], limit: 46 },
  { name: 'L 字', desc: '最左直線＋最下排', type: 'pattern', cells: [0, 5, 10, 15, 20, 21, 22, 23, 24], limit: 48 },
  { name: 'H 字', desc: '左右兩條直線＋中間橫線', type: 'pattern', cells: [0, 5, 10, 15, 20, 4, 9, 14, 19, 24, 11, 12, 13], limit: 56 },
  { name: '棋盤', desc: '圈滿西洋棋盤的 13 格', type: 'pattern', cells: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24], limit: 55 },
  { name: '愛心', desc: '圈出一顆愛心 ❤️', type: 'pattern', cells: [1, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 22], limit: 58 },
  // 第 16 關起：進階圖形
  { name: '閃電', desc: '圈出一道閃電 ⚡', type: 'pattern', cells: [3, 7, 11, 12, 13, 17, 21], limit: 40 },
  { name: '中心方塊', desc: '圈滿正中央的 3×3 方塊', type: 'pattern', cells: [6, 7, 8, 11, 12, 13, 16, 17, 18], limit: 46 },
  { name: '箭頭', desc: '圈出一支往上的箭頭 ⬆️', type: 'pattern', cells: [2, 6, 7, 8, 10, 12, 14, 17, 22], limit: 46 },
  { name: '五線', desc: '完成任意 5 條連線', type: 'lines', need: 5, limit: 50 },
  { name: 'Z 字', desc: '最上排＋斜線＋最下排', type: 'pattern', cells: [0, 1, 2, 3, 4, 8, 12, 16, 20, 21, 22, 23, 24], limit: 54 },
  { name: '斑馬紋', desc: '圈滿第 1、3、5 排', type: 'pattern', cells: [0, 1, 2, 3, 4, 10, 11, 12, 13, 14, 20, 21, 22, 23, 24], limit: 58 },
  { name: '王字', desc: '三條橫線＋中間直線', type: 'pattern', cells: [0, 1, 2, 3, 4, 10, 11, 12, 13, 14, 20, 21, 22, 23, 24, 7, 17], limit: 60 },
  { name: '米字', desc: '十字＋兩條對角線', type: 'pattern', cells: [10, 11, 12, 13, 14, 2, 7, 17, 22, 0, 6, 18, 24, 4, 8, 16, 20], limit: 60 },
  { name: '全滿王', desc: '最終關：整張卡片全部圈滿！', type: 'pattern', cells: Array.from({ length: 25 }, (_, i) => i), limit: 66 },
];

export const CHEER_MISS: readonly string[] = ['號碼飄走了～下一顆吧 🎈', '還沒輪到你的數字 🌈', '沒關係，耐心等等 ☁️', '別急，好戲在後頭 🎬', '這顆不是你的菜 🥬'];
export const CHEER_HIT: readonly string[] = ['命中！🎯', '好耶！圈起來啦 ✨', '手氣超棒！🍀', '就是你了！💥', '漂亮！👏'];
export const WIN_TITLES: readonly string[] = ['過關啦！🏆', '太神啦！🎊', '手氣爆棚！💎', '你是賓果王！👑'];
