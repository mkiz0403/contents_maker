import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 화면은 5173, 로컬 서버(API·업로드·PNG)는 5174
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:5174', '/uploads': 'http://127.0.0.1:5174', '/exports': 'http://127.0.0.1:5174' },
  },
});
