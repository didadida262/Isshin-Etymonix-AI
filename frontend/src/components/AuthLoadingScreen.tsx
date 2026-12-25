import { useAppLanguage } from '../context/AppLanguageContext';
import { ParticleBackdrop } from './ParticleBackdrop';
import { UnitsGridLoading } from './UnitsGridLoading';

const COPY = {
  zh: {
    title: '正在进入词库',
    hint: '校验会话 · 同步偏好设置…',
  },
  en: {
    title: 'Entering arsenal',
    hint: 'Restoring session · syncing prefs…',
  },
} as const;

export function AuthLoadingScreen() {
  const { lang } = useAppLanguage();
  const t = COPY[lang];

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-100">
      <ParticleBackdrop />
      <UnitsGridLoading className="relative z-10 min-h-0" title={t.title} hint={t.hint} />
    </div>
  );
}
