import { Github, Moon, Sun, Trophy } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';

interface TournamentLayoutProps {
  children: React.ReactNode;
  isDarkMode: boolean;
  setIsDarkMode: (isDark: boolean) => void;
}

export function TournamentLayout({ children, isDarkMode, setIsDarkMode }: TournamentLayoutProps) {
  const { language, setLanguage, t } = useLanguage();
  const location = useLocation();
  const isTournamentRoute = location.pathname.startsWith('/tournaments') || location.pathname === '/';

  return (
    <div className="min-h-[100dvh] bg-slate-100 text-slate-950 transition-colors dark:bg-slate-950 dark:text-slate-50 flex flex-col">
      <div className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 flex-grow pb-28 lg:pb-8">
        <header className="flex h-16 sm:h-[72px] items-center justify-between gap-3">
          <Link to="/" className="shrink-0 text-xl sm:text-2xl font-bold tracking-tight hover:text-blue-700 dark:hover:text-blue-300 transition-colors">
            <span className="flex items-center gap-2"><Trophy size={22} />{t.tournament.title}</span>
          </Link>
          <div className="flex items-center gap-2">
            {isTournamentRoute && <Link to="/" className="h-10 px-3 flex items-center bg-blue-700 text-white font-medium">{t.tournament.title}</Link>}
            <button type="button" onClick={() => setLanguage(language === 'en' ? 'vi' : 'en')} className="h-10 min-w-10 px-2.5 bg-white text-sm font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-200">
              {language === 'en' ? 'VI' : 'EN'}
            </button>
            <button type="button" onClick={() => setIsDarkMode(!isDarkMode)} aria-label={isDarkMode ? 'Use light theme' : 'Use dark theme'} className="h-10 w-10 bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-200 flex items-center justify-center">
              {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
        </header>
        {children}
      </div>
      <footer className="mt-8 text-center">
        <div className="py-4 text-sm text-slate-600 dark:text-slate-400">
          <a href="https://github.com/vnt87/chiabill-tournaments" className="inline-flex items-center gap-1 hover:text-blue-700 dark:hover:text-blue-300" target="_blank" rel="noopener noreferrer">
            <Github size={14} /> Source code
          </a>
        </div>
      </footer>
    </div>
  );
}
