import { useEffect, useState } from 'react';
import { ChatPanel } from './components/ChatPanel';
import { AuthLoadingScreen } from './components/AuthLoadingScreen';
import { MonthSummaryGate } from './components/MonthSummaryGate';
import { useAuth } from './context/AuthContext';
import { GameSessionProvider } from './context/GameSessionContext';
import { LlmSettingsProvider } from './context/LlmSettingsContext';
import { SettingsModalProvider } from './context/SettingsModalContext';
import type { VocabLibrary } from './lib/contentApi';
import { AuthPage } from './pages/AuthPage';
import { BombardPage } from './pages/BombardPage';
import { HomePage } from './pages/HomePage';
import { IeltsUnitsPage } from './pages/IeltsUnitsPage';
import { RootBombardPage } from './pages/RootBombardPage';
import { preloadBrainLogo } from './lib/preloadBrainLogo';

type AppPage = 'home' | 'weixiaolv' | 'bombard' | 'ielts';

function getPageFromHash(): AppPage {
  const raw = window.location.hash.replace(/^#/, '');
  const path = raw.split('?')[0] || '';
  if (path.startsWith('bombard')) return 'bombard';
  if (path === 'weixiaolv' || path === 'roots') return 'weixiaolv';
  if (path === 'ielts') return 'ielts';
  return 'home';
}

function getUnitIdFromHash(): number {
  const hash = window.location.hash;
  const match = hash.match(/unit=(\d+)/);
  return match ? parseInt(match[1], 10) : 1;
}

function getLibraryFromHash(): VocabLibrary {
  const hash = window.location.hash;
  if (/[?&]lib=ielts\b/.test(hash) || /[?&]library=ielts\b/.test(hash)) {
    return 'ielts';
  }
  return 'weixiaolv';
}

function getWrongRoundFromHash(): string | null {
  const hash = window.location.hash;
  const match = hash.match(/[?&]wrong=([^&]+)/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function navigateTo(
  page: AppPage,
  unitId?: number,
  library: VocabLibrary = 'weixiaolv'
) {
  if (page === 'bombard' && unitId) {
    const libQs = library === 'ielts' ? `&lib=ielts` : '';
    window.location.hash = `bombard?unit=${unitId}${libQs}`;
  } else if (page === 'bombard') {
    window.location.hash = 'bombard';
  } else if (page === 'weixiaolv') {
    window.location.hash = 'weixiaolv';
  } else if (page === 'ielts') {
    window.location.hash = 'ielts';
  } else {
    window.location.hash = '';
  }
}

export default function App() {
  const { session, loading } = useAuth();
  const [page, setPage] = useState<AppPage>(() => getPageFromHash());
  const [unitId, setUnitId] = useState<number>(() => getUnitIdFromHash());
  const [library, setLibrary] = useState<VocabLibrary>(() => getLibraryFromHash());
  const [wrongRoundId, setWrongRoundId] = useState<string | null>(() =>
    getWrongRoundFromHash()
  );

  useEffect(() => {
    const handleHashChange = () => {
      setPage(getPageFromHash());
      setUnitId(getUnitIdFromHash());
      setLibrary(getLibraryFromHash());
      setWrongRoundId(getWrongRoundFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (session) preloadBrainLogo();
  }, [session]);

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (!session) {
    return <AuthPage />;
  }

  return (
    <LlmSettingsProvider>
      <SettingsModalProvider>
        {/* 判官面板跨页面常驻，避免挑战结束后重建导致收起/清空对话 */}
        <GameSessionProvider>
          {page === 'bombard' ? (
            <BombardPage
              onBack={() =>
                navigateTo(library === 'ielts' ? 'ielts' : 'weixiaolv')
              }
              unitId={unitId}
              library={library}
              wrongRoundId={wrongRoundId}
            />
          ) : page === 'weixiaolv' ? (
            <RootBombardPage
              onBack={() => navigateTo('home')}
              onStartBombard={(id) => {
                setUnitId(id);
                setLibrary('weixiaolv');
                navigateTo('bombard', id, 'weixiaolv');
              }}
            />
          ) : page === 'ielts' ? (
            <IeltsUnitsPage
              onBack={() => navigateTo('home')}
              onOpenUnit={(no) => {
                setUnitId(no);
                setLibrary('ielts');
                navigateTo('bombard', no, 'ielts');
              }}
            />
          ) : (
            <HomePage
              onOpenWeixiaolv={() => navigateTo('weixiaolv')}
              onOpenIelts={() => navigateTo('ielts')}
            />
          )}
          <ChatPanel />
          <MonthSummaryGate />
        </GameSessionProvider>
      </SettingsModalProvider>
    </LlmSettingsProvider>
  );
}
