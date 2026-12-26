import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo.png', 'icon-192.png', 'icon-512.png', 'manifest.json'],
      manifest: false,
      workbox: {
        // Precache app shell only so first visit does not download all 35 games at once
        globPatterns: [
          'index.html',
          'manifest.json',
          'logo.png',
          'icon-*.png',
          'assets/index-*.{js,css}',
          'assets/vendor-*.js',
          'assets/icons-*.js',
          'assets/confetti-*.js',
          'assets/firebase-*.js'
        ],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.firebasedatabase\.app\/.*$/,
            handler: 'NetworkOnly'
          },
          {
            urlPattern: /\/dochon-games-portal\/assets\/.*\.(?:js|css)$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'game-chunks',
              expiration: { maxEntries: 120, maxAgeSeconds: 2592000 }
            }
          },
          {
            urlPattern: /\/dochon-games-portal\/(?:thumbnails|assets)\/.*\.(?:png|webp|svg|jpg|jpeg)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'game-media',
              expiration: { maxEntries: 160, maxAgeSeconds: 2592000 }
            }
          },
          {
            urlPattern: /\/dochon-games-portal\/changelog\/.*\.json$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'changelog-archive',
              expiration: { maxEntries: 10, maxAgeSeconds: 2592000 }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*$/,
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts', expiration: { maxEntries: 20, maxAgeSeconds: 31536000 } }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*$/,
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts-webfonts', expiration: { maxEntries: 30, maxAgeSeconds: 31536000 } }
          },
          {
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/gh\/orioncactus\/pretendard.*$/,
            handler: 'CacheFirst',
            options: { cacheName: 'pretendard-font', expiration: { maxEntries: 30, maxAgeSeconds: 31536000 } }
          }
        ]
      },
      devOptions: { enabled: false }
    })
  ],
  base: '/dochon-games-portal/',
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          icons: ['lucide-react'],
          confetti: ['canvas-confetti'],
          firebase: ['firebase/app', 'firebase/auth']
        }
      }
    }
  },
  server: {
    port: 5173,
    host: true
  }
})
