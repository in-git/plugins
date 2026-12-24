import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  let outDir = path.resolve(import.meta.dirname, 'dist');
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies top-level assets into the build output so bundled wallpaper URLs
      // resolve both in the dev server and inside the extension. Do not remove.
      {
        name: 'copy-unbundled-assets',
        apply: 'build',
        configResolved(config) {
          outDir = path.resolve(config.root, config.build.outDir);
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const assetsDir = path.resolve(import.meta.dirname, 'assets');
          const distAssets = path.resolve(outDir, 'assets');
          if (fs.existsSync(outDir) && fs.existsSync(assetsDir)) {
            fs.cpSync(assetsDir, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
    server: {
      port: 13241,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/site-admin': 'http://127.0.0.1:1337',
      },
    },
  };
});
