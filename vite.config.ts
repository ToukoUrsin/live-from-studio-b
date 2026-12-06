import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], base: './', build: { outDir: 'site', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 } });
