import { visualPreview, visualPreviewPlugin } from './scripts/visualPreview.mjs';
import { socialPages } from './scripts/socialPages.mjs';
import { sitemapPlugin } from './scripts/catalogSitemap.mjs';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'path';

export default defineConfig({
  plugins: [visualPreview(process.env) && visualPreviewPlugin(), vue(), sitemapPlugin(process.env.VERCEL_ENV), socialPages(process.env.VERCEL_ENV)],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['vue', 'vue-router', 'axios', 'swiper'],
        },
      },
    },
  },
});
// Configuração do Vite para o projeto Vue.js