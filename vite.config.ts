import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({ plugins: [react(), tailwindcss()], base: '/unop2p/', test: { environment: 'node', exclude: ['tests/**', 'node_modules/**'] } });
