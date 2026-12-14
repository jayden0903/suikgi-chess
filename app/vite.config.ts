import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';

// 설정 화면에 보여줄 빌드 버전
const commit = (() => {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return 'dev';
  }
})();
const date = new Date().toISOString().slice(0, 16).replace('T', ' ');

export default defineConfig({
  base: './',
  define: { __BUILD_DATE__: JSON.stringify(date), __BUILD_COMMIT__: JSON.stringify(commit) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // 새 버전은 대국이 아닐 때만 적용(src/pwa.ts)
      injectRegister: null, // src/pwa.ts에서 직접 등록(업데이트 확인 주기·대국 중 보호)
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon.svg', 'pieces/*.svg', 'engine/*'],
      manifest: {
        name: '수읽기 — 체스 코치',
        short_name: '수읽기',
        description: '봇과 대국하고, 내 게임을 무제한으로 리뷰받는 체스 코치',
        lang: 'ko',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'any',
        background_color: '#1b1a18',
        theme_color: '#1b1a18',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,webmanifest,txt,woff2,json}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: 'index.html',
        // Maia 신경망(봇당 1.2MB)은 설치 때 다 받지 않고, 처음 쓸 때 받아 저장
        runtimeCaching: [{ urlPattern: /\/maia\/.*\.bin$/, handler: 'CacheFirst', options: { cacheName: 'maia-v1' } }],
      },
    }),
  ],
  server: { host: true },
  preview: { host: true },
});
