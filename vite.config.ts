/// <reference types="vitest" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The OpenStreetMap API sends no CORS header, so live map loads go through this proxy.
const osmProxy = () => ({
  target: 'https://api.openstreetmap.org',
  changeOrigin: true,
  rewrite: (p: string) => p.replace(/^\/osmapi/, ''),
  headers: { 'User-Agent': 'Evac-flood-game/0.1 (hackathon demo)' },
});

export default defineConfig({
  // Relative paths: the build runs from any static host or sub-path.
  base: './',
  plugins: [react()],
  server: {
    port: 5180,
    host: true,
    // node_modules may be a junction to a sibling folder; let Vite serve files from it.
    fs: { allow: ['..'] },
    proxy: { '/osmapi': osmProxy() },
  },
  preview: { proxy: { '/osmapi': osmProxy() } },
  build: {
    chunkSizeWarningLimit: 750,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
