import { defineConfig } from 'vite';
import { installSatisfaction } from './scripts/showroom-satisfaction';

export default defineConfig({
  plugins: [{
    name: 'showroom-satisfaction',
    configureServer: installSatisfaction,
    configurePreviewServer: installSatisfaction,
  }],
  server: {
    port: 5175,
    strictPort: true,
    // Keep active races running until the player manually refreshes.
    hmr: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Keep the UI light while the renderer loads; cache Three.js independently.
          if (id.includes('/node_modules/three/')) return 'three';
        },
      },
    },
  },
});
