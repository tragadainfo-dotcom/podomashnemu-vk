import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' — чтобы сборку можно было загрузить в хостинг VK как архив
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 10888 },
});
