import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // 默认走阿里云 Nginx:80（:8000 仅服务器本机监听，外网不可达）
  // 本地自起后端 + Postgres：VITE_API_PROXY_TARGET=http://127.0.0.1:8000
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://47.98.156.56';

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
          // 阅卷 SSE：避免代理过早掐断；上游空闲由前后端超时兜底
          timeout: 120_000,
          proxyTimeout: 120_000,
        },
      },
    },
  };
});
