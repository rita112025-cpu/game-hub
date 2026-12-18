import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // 相對路徑，dist 可直接部署到 GitHub Pages 子路徑
  base: './',
  // Tailwind 只處理有 Tailwind 指令的 CSS（目前只有 neon-serpent），其他遊戲的 CSS 不受影響
  plugins: [tailwindcss()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
    // Vitest 預設把 CSS 讀成空字串；只讓 ?raw 讀原文（neon-serpent 樣式隔離測試用），一般 CSS import 照舊不處理
    css: { include: [/[?&]raw\b/] },
  },
});
