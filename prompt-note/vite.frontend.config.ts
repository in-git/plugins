import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

// 前端静态包（history 模式）：输出 index.html + assets 到 releases/frontend。
// 部署在 /prompt-note/ 子目录，静态资源与路由基址统一使用该前缀。
// 部署时需由静态服务器把未命中的路径回退到 index.html。
export default defineConfig({
  base: '/prompt-note/',
  build: {
    outDir: 'releases/frontend',
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, 'index.html'),
    },
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
