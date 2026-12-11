import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: ['es2020', 'chrome87', 'safari14', 'firefox90'], outDir: 'site', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 } });
