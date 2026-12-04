import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const projectRoot = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(projectRoot, 'src/frontend');
const dashboardOutput = resolve(projectRoot, 'dist/dashboard');

const pages = {
  index: resolve(frontendRoot, 'index.html'),
  setup: resolve(frontendRoot, 'setup.html'),
  stats: resolve(frontendRoot, 'stats.html'),
};

export default defineConfig({
  root: frontendRoot,
  base: '/dashboard/',
  publicDir: resolve(frontendRoot, 'public'),
  resolve: {
    alias: {
      '@': resolve(projectRoot, 'src'),
    },
  },
  build: {
    outDir: dashboardOutput,
    emptyOutDir: true,
    assetsDir: 'assets',
    rollupOptions: {
      input: pages,
      onwarn(warning, warn) {
        if (warning.code === 'INVALID_ANNOTATION' && warning.id?.includes('node_modules')) return;
        warn(warning);
      },
    },
  },
});
