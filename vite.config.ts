import { rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const projectRoot = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(projectRoot, 'src/frontend');
const dashboardOutput = resolve(projectRoot, 'dist/dashboard');
const frontendAssetsDirectory = 'assets';

const pages = {
  app: resolve(frontendRoot, 'app.html'),
  setup: resolve(frontendRoot, 'setup.html'),
  stats: resolve(frontendRoot, 'stats.html'),
};

export default defineConfig({
  root: frontendRoot,
  base: '/dashboard/',
  publicDir: false,
  resolve: {
    alias: {
      '@': resolve(projectRoot, 'src'),
    },
  },
  plugins: [
    {
      name: 'clean-frontend-assets',
      apply: 'build',
      buildStart() {
        rmSync(resolve(dashboardOutput, frontendAssetsDirectory), { recursive: true, force: true });
      },
    },
  ],
  build: {
    outDir: dashboardOutput,
    emptyOutDir: false,
    assetsDir: frontendAssetsDirectory,
    rollupOptions: {
      input: pages,
      onwarn(warning, warn) {
        if (warning.code === 'INVALID_ANNOTATION' && warning.id?.includes('node_modules')) return;
        warn(warning);
      },
    },
  },
});
