import { NavLink, Navigate, Route, Routes } from 'react-router-dom';

import { GalleryPage } from './pages/GalleryPage';
import { PlayPage } from './pages/PlayPage';
import { RunStateProvider } from './state/run-state';

export default function App() {
  return (
    <RunStateProvider>
      <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(8,145,178,0.18),_transparent_42%),linear-gradient(180deg,_#020617_0%,_#0f172a_45%,_#111827_100%)] text-slate-100">
        <div className="mx-auto max-w-7xl px-4 py-6 md:px-6">
          <header className="mb-6 flex flex-col gap-4 rounded-[28px] border border-white/10 bg-slate-950/70 px-5 py-5 shadow-xl shadow-black/20 backdrop-blur md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">
                IS3 Encounter Simulator
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
                미즈키 로그라이크 비전투 인카운터
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
                도감 확인과 실제 플레이 런을 React Router 기반으로 분리한 구조입니다.
              </p>
            </div>

            <nav className="flex flex-wrap gap-2">
              <AppNavLink to="/gallery">/gallery</AppNavLink>
              <AppNavLink to="/play">/play</AppNavLink>
            </nav>
          </header>

          <Routes>
            <Route path="/" element={<Navigate to="/gallery" replace />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/play" element={<PlayPage />} />
          </Routes>
        </div>
      </div>
    </RunStateProvider>
  );
}

function AppNavLink({
  to,
  children,
}: {
  to: string;
  children: string;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          'rounded-2xl border px-4 py-3 text-sm font-medium transition',
          isActive
            ? 'border-cyan-300/30 bg-cyan-400/10 text-cyan-100'
            : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10',
        ].join(' ')
      }
    >
      {children}
    </NavLink>
  );
}
