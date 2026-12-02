import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import cesiumModule from 'vite-plugin-cesium';
import path from 'node:path';

const cesium = cesiumModule as unknown as () => Plugin;

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), cesium()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@app': path.resolve(__dirname, './src/app'),
      '@components': path.resolve(__dirname, './src/components'),
      '@config': path.resolve(__dirname, './src/config'),
      '@core': path.resolve(__dirname, './src/core'),
      '@dock': path.resolve(__dirname, './src/dock'),
      '@hooks': path.resolve(__dirname, './src/hooks'),
      '@layout': path.resolve(__dirname, './src/layout'),
      '@modules': path.resolve(__dirname, './src/modules'),
      '@notifications': path.resolve(__dirname, './src/notifications'),
      '@persistence': path.resolve(__dirname, './src/persistence'),
      '@services': path.resolve(__dirname, './src/services'),
      '@shortcuts': path.resolve(__dirname, './src/shortcuts'),
      '@status': path.resolve(__dirname, './src/status'),
      '@command-palette': path.resolve(__dirname, './src/command-palette'),
      '@styles': path.resolve(__dirname, './src/styles'),
      '@theme': path.resolve(__dirname, './src/theme'),
      '@types': path.resolve(__dirname, './src/types'),
      '@utils': path.resolve(__dirname, './src/utils'),
      '@windows': path.resolve(__dirname, './src/windows'),
    },
  },
});
