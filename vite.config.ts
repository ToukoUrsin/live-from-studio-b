import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], base: './', build: { target: ['es2020', 'chrome87', 'safari14', 'firefox90'], outDir: 'site', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 } });
