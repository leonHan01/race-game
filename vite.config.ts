import { defineConfig } from 'vite';

export default defineConfig({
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
