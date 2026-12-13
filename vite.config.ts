/// <reference types="vitest" />

import legacy from '@vitejs/plugin-legacy'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    legacy()
  ],
  server: {
    proxy: {
      '/api/transactions': { target: 'http://localhost:3001', changeOrigin: true },
      '/api/positions': { target: 'http://localhost:3001', changeOrigin: true },
      '/api/alerts': { target: 'http://localhost:3001', changeOrigin: true },
      '/api/watchlist': { target: 'http://localhost:3001', changeOrigin: true },
      '/api/yahoo': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: true,
      },
      '/api/auth': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/api/portfolio': { target: 'http://localhost:3001', changeOrigin: true },
      '/api/data': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/api/ipo': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  test: {
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
  }
})
