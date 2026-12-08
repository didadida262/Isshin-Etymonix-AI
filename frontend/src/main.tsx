import { config } from '@fortawesome/fontawesome-svg-core';
import '@fortawesome/fontawesome-svg-core/styles.css';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AppLanguageProvider } from './context/AppLanguageContext';
import { AuthProvider } from './context/AuthContext';
import './index.css';

config.autoAddCss = false;

// 不使用 StrictMode：开发态双跑 effect 会并发 refresh，轮换吊销旧 refresh 后误清登录态
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <AppLanguageProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </AppLanguageProvider>
  </BrowserRouter>,
);
