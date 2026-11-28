import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

const root = import.meta.dirname;
const target = process.env.BUILD_TARGET;

// 所有产物使用固定文件名，manifest 引用稳定，规避 hash 文件名问题
const fixedOutput = {
  entryFileNames: '[name].js',
  chunkFileNames: '[name].js',
  assetFileNames: '[name].[ext]',
  // 单入口构建，禁止再拆出共享 chunk
  codeSplitting: false,
};

// popup / options：HTML 入口，每次只构建一个页面，避免共享 chunk
function pageConfig(name) {
  return {
    base: './',
    // 不整体复制 public：_locales 会被 Edge 判为系统保留名而拒绝加载，
    // manifest 与 icons 由 scripts/build.mjs 显式复制
    publicDir: false,
    plugins: [react()],
    // 库/IIFE 产物不会自动替换 NODE_ENV，显式写死为 production
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    build: {
      outDir: 'dist',
      // 清理由 npm run clean 统一完成，多趟构建不能互相清空
      emptyOutDir: false,
      target: 'chrome114',
      // 每趟只有一个页面入口，CSS 会按入口名输出为 popup.css / options.css
      cssCodeSplit: true,
      sourcemap: false,
      rollupOptions: {
        input: { [name]: resolve(root, `${name}.html`) },
        output: fixedOutput,
      },
    },
  };
}

// content / service worker：单文件 IIFE，无 chunk、无外部 CSS 资产
function scriptConfig(entry, fileName, globalName) {
  return {
    base: './',
    publicDir: false,
    plugins: [react()],
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    build: {
      outDir: 'dist',
      emptyOutDir: false,
      target: 'chrome114',
      sourcemap: false,
      // 库模式默认不压缩，这里显式开启（Vite 8 使用 oxc）
      minify: 'oxc',
      lib: {
        entry: resolve(root, entry),
        name: globalName,
        formats: ['iife'],
        fileName: () => `${fileName}.js`,
      },
      rollupOptions: {
        output: {
          assetFileNames: '[name].[ext]',
        },
      },
    },
  };
}

export default defineConfig(() => {
  if (target === 'popup') return pageConfig('popup');
  if (target === 'options') return pageConfig('options');
  if (target === 'content') {
    return scriptConfig('src/content/index.jsx', 'content', 'EdgeTranslateContent');
  }
  if (target === 'sw') {
    return scriptConfig('src/background/service-worker.js', 'service-worker', 'EdgeTranslateBackground');
  }
  throw new Error(`未知构建目标: ${target}，请通过 npm run build 构建`);
});
