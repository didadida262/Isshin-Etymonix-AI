import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // 本机前端默认代理到阿里云 API；本地自起后端时设 VITE_API_PROXY_TARGET=http://127.0.0.1:8000
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://47.98.156.56:8000';

  return {
    plugins: [react()],
    base: '/',
    build: {
      outDir: 'dist',
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
