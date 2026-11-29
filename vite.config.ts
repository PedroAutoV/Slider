import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    base: env.VITE_BASE_PATH || '/',
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('/node_modules/recharts/')) return 'recharts';
            if (id.includes('/node_modules/victory-vendor/')) return 'chart-core';
            if (id.includes('/node_modules/d3-')) return 'd3';
          },
        },
      },
    },
  };
});
