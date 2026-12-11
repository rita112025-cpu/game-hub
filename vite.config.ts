import { defineConfig } from 'vitest/config';

export default defineConfig({
  // 相對路徑，dist 可直接部署到 GitHub Pages 子路徑
  base: './',
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
});
