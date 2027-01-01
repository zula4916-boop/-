/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import type { ActiveAttemptState, DashboardPayload, SessionView, UserPublicProfile } from './types/contest.ts';
import { api, setParticipantToken } from './utils/api.ts';
import { isAudioMuted, setAudioMuted } from './utils/audio.ts';
import { LayoutShell, type AppRoute } from './components/LayoutShell.tsx';
import { WelcomeView } from './components/WelcomeView.tsx';
import { RegisterView } from './components/RegisterView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { SessionIntroView } from './components/SessionIntroView.tsx';
import { GameView } from './components/GameView.tsx';
import { SessionResultView } from './components/SessionResultView.tsx';
import { FinalResultView } from './components/FinalResultView.tsx';
import { RulesView } from './components/RulesView.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('welcome');
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  const [selectedSession, setSelectedSession] = useState<SessionView | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<ActiveAttemptState | null>(null);
  const [sessionStartLoading, setSessionStartLoading] = useState(false);
  const [sessionStartError, setSessionStartError] = useState<string | null>(null);

  const [lastResult, setLastResult] = useState<{
    sessionId: string;
    sessionTitleFa: string;
    score: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    cumulativeScore: number;
    raffleTickets: number;
  } | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const data = await api.getDashboard();
      const serverMs = new Date(data.serverTimeIso).getTime();
      setServerOffsetMs(serverMs - Date.now());
      setDashboard(data);
      setError(null);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات مسابقه.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setMuted(isAudioMuted());
    loadDashboard().then((data) => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' && data) {
        setRoute(data.participant ? 'dashboard' : 'register');
      }
      if (params.get('admin') === '1') {
        setRoute('admin');
      }
    });
  }, [loadDashboard]);

  // Mirror state for automated checks
  useEffect(() => {
    document.body.dataset.state =
      route === 'game' ? 'playing' : route === 'welcome' ? 'title' : route;
  }, [route]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setAudioMuted(next);
  };

  const handleEnterContest = () => {
    if (dashboard?.participant) {
      setRoute('dashboard');
    } else {
      setRoute('register');
    }
  };

  const handleRegistrationSuccess = async (_participant: UserPublicProfile) => {
    await loadDashboard();
    setRoute('dashboard');
  };

  const handleOpenSession = (session: SessionView) => {
    if (session.participation?.completed) {
      setLastResult({
        sessionId: session.id,
        sessionTitleFa: session.titleFa,
        score: session.participation.score,
        correctCount: session.participation.correctCount,
        incorrectCount: session.participation.incorrectCount,
        unansweredCount: session.participation.unansweredCount,
        cumulativeScore: dashboard?.stats.cumulativeScore ?? session.participation.score,
        raffleTickets: dashboard?.stats.raffleTickets ?? 0,
      });
      setRoute('session_result');
      return;
    }
    setSelectedSession(session);
    setSessionStartError(null);
    setRoute('session_intro');
  };

  const handleStartSession = async () => {
    if (!selectedSession) return;
    setSessionStartLoading(true);
    setSessionStartError(null);
    try {
      const state = await api.startSession(selectedSession.id);
      if (state.status === 'completed') {
        const freshDash = await loadDashboard();
        setLastResult({
          sessionId: state.sessionId,
          sessionTitleFa: state.sessionTitleFa,
          score: state.score,
          correctCount: state.correctCount,
          incorrectCount: state.incorrectCount,
          unansweredCount: state.unansweredCount,
          cumulativeScore: freshDash?.stats.cumulativeScore ?? state.score,
          raffleTickets: freshDash?.stats.raffleTickets ?? 0,
        });
        setRoute('session_result');
        return;
      }
      setActiveAttempt(state);
      setRoute('game');
    } catch (err) {
      setSessionStartError(
        err instanceof Error ? err.message : 'امکان شروع این مرحله در حال حاضر وجود ندارد.',
      );
    } finally {
      setSessionStartLoading(false);
    }
  };

  const handleGameComplete = async (summary: {
    sessionId: string;
    sessionTitleFa: string;
    score: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    cumulativeScore: number;
    raffleTickets: number;
  }) => {
    const freshDash = await loadDashboard();
    setLastResult({
      ...summary,
      cumulativeScore: freshDash?.stats.cumulativeScore ?? summary.cumulativeScore,
      raffleTickets: freshDash?.stats.raffleTickets ?? summary.raffleTickets,
    });
    setActiveAttempt(null);
    setRoute('session_result');
  };

  const handleLogout = async () => {
    await api.logoutParticipant().catch(() => {});
    setParticipantToken(null);
    await loadDashboard();
    setRoute('welcome');
  };

  const organizerName = dashboard?.settings.organizerName ?? 'موقوفه حاج محمود حوریه';
  const organizerSubtitle =
    dashboard?.settings.organizerSubtitle ?? 'برگزارکننده برنامه‌های دینی، فرهنگی و اجتماعی';
  const isRegistered = Boolean(dashboard?.participant);

  if (loading && !dashboard) {
    return (
      <div className="min-h-screen flex items-center justify-center islamic-lattice bg-[#F3F6F2] text-[#075B4B] p-6">
        <div className="glass-panel rounded-3xl px-8 py-6 text-center space-y-2">
          <div className="text-lg font-extrabold">مسیر نور</div>
          <div className="text-xs text-[#4C6B61]">در حال بارگذاری اطلاعات مسابقه...</div>
        </div>
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F6F2] p-6">
        <div className="glass-panel rounded-3xl p-6 max-w-md text-center space-y-4">
          <h1 className="text-lg font-bold text-[#064638]">خطا در دریافت اطلاعات</h1>
          <p className="text-xs text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              loadDashboard();
            }}
            className="px-5 py-2.5 rounded-xl bg-[#075B4B] text-white text-sm font-bold"
          >
            تلاش مجدد
          </button>
        </div>
      </div>
    );
  }

  return (
    <LayoutShell
      route={route}
      onNavigate={(next) => {
        if (next === 'dashboard' && !isRegistered) {
          setRoute('register');
        } else {
          setRoute(next);
        }
      }}
      organizerName={organizerName}
      organizerSubtitle={organizerSubtitle}
      isRegistered={isRegistered}
      muted={muted}
      onToggleMute={handleToggleMute}
    >
      {dashboard && route === 'welcome' && (
        <WelcomeView
          dashboard={dashboard}
          serverOffsetMs={serverOffsetMs}
          onEnterContest={handleEnterContest}
          onOpenRules={() => setRoute('rules')}
        />
      )}

      {dashboard && route === 'register' && (
        <RegisterView
          organizerName={organizerName}
          onSuccess={handleRegistrationSuccess}
          onBack={() => setRoute('welcome')}
          onOpenRules={() => setRoute('rules')}
        />
      )}

      {dashboard && route === 'dashboard' && (
        <DashboardView
          dashboard={dashboard}
          serverOffsetMs={serverOffsetMs}
          onOpenSession={handleOpenSession}
          onOpenFinalResult={() => setRoute('final_result')}
          onOpenProfile={() => setRoute('profile')}
        />
      )}

      {selectedSession && route === 'session_intro' && (
        <SessionIntroView
          session={selectedSession}
          loading={sessionStartLoading}
          error={sessionStartError}
          onStart={handleStartSession}
          onBack={() => setRoute('dashboard')}
        />
      )}

      {activeAttempt && route === 'game' && (
        <GameView
          initialState={activeAttempt}
          serverOffsetMs={serverOffsetMs}
          onComplete={handleGameComplete}
          onExit={() => {
            loadDashboard();
            setRoute('dashboard');
          }}
        />
      )}

      {lastResult && route === 'session_result' && (
        <SessionResultView
          result={lastResult}
          onReturnDashboard={() => {
            loadDashboard();
            setRoute('dashboard');
          }}
          onViewFinalResult={() => setRoute('final_result')}
        />
      )}

      {dashboard && route === 'final_result' && (
        <FinalResultView dashboard={dashboard} onBack={() => setRoute('dashboard')} />
      )}

      {dashboard && route === 'rules' && (
        <RulesView
          settings={dashboard.settings}
          onBack={() => setRoute(isRegistered ? 'dashboard' : 'welcome')}
          onEnterContest={handleEnterContest}
        />
      )}

      {route === 'profile' && (
        <ProfileView onBack={() => setRoute('dashboard')} onLogout={handleLogout} />
      )}

      {route === 'admin' && (
        <AdminDashboard
          onBack={() => {
            loadDashboard();
            setRoute(isRegistered ? 'dashboard' : 'welcome');
          }}
          onSettingsUpdated={() => {
            loadDashboard();
          }}
        />
      )}
    </LayoutShell>
  );
}
