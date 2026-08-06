import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import { TournamentLayout } from './components/Layout';

const TournamentLanding = lazy(() => import('./features/tournaments/pages/TournamentLanding'));
const TournamentMigration = lazy(() => import('./features/tournaments/pages/TournamentMigration'));
const TournamentAdmin = lazy(() => import('./features/tournaments/pages/TournamentAdmin'));
const TournamentPublic = lazy(() => import('./features/tournaments/pages/TournamentPublic'));
const MatchScoreboardPage = lazy(() => import('./features/tournaments/pages/MatchScoreboardPage'));

function TournamentPublicRoute() {
  return <TournamentPublic />;
}

function TournamentAdminRoute() {
  return <TournamentAdmin />;
}

function TournamentScoreboardRoute({ mode }: { mode: 'admin' | 'public' }) {
  return <MatchScoreboardPage mode={mode} />;
}

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedMode = localStorage.getItem('tournament-darkMode');
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false;
    const isDark = savedMode ? savedMode === 'true' : prefersDark;
    document.documentElement.classList.toggle('dark', isDark);
    return isDark;
  });

  const handleDarkModeChange = (dark: boolean) => {
    setIsDarkMode(dark);
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('tournament-darkMode', String(dark));
  };

  return (
    <BrowserRouter>
      <TournamentLayout isDarkMode={isDarkMode} setIsDarkMode={handleDarkModeChange}>
        <Suspense fallback={<div className="py-12 text-center text-slate-500 text-sm">Loading...</div>}>
          <Routes>
            <Route path="/" element={<TournamentLanding />} />
            <Route path="/tournaments" element={<TournamentLanding />} />
            <Route path="/tournaments/migrate/:legacyToken" element={<TournamentMigration />} />
            <Route path="/tournaments/manage/:adminToken" element={<TournamentAdminRoute />} />
            <Route path="/tournaments/manage/:adminToken/matches/:matchId" element={<TournamentScoreboardRoute mode="admin" />} />
            <Route path="/tournaments/view/:publicToken" element={<TournamentPublicRoute />} />
            <Route path="/tournaments/view/:publicToken/matches/:matchId" element={<TournamentScoreboardRoute mode="public" />} />
          </Routes>
        </Suspense>
      </TournamentLayout>
    </BrowserRouter>
  );
}
