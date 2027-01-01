import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, CheckCircle2, XCircle, Clock, ChevronLeft } from 'lucide-react';
import type { ActiveAttemptState, SubmitAnswerResponse } from '../types/contest.ts';
import { api } from '../utils/api.ts';
import {
  playCorrectSound,
  playIncorrectSound,
  playSessionCompleteSound,
  playTapSound,
  playTickWarningSound,
} from '../utils/audio.ts';
import {
  QUESTION_DURATION_SECONDS,
  calculateRaffleTickets,
  toPersianDigits,
} from '../utils/contestRules.ts';

interface GameViewProps {
  initialState: ActiveAttemptState;
  serverOffsetMs: number;
  onComplete: (summary: {
    sessionId: string;
    sessionTitleFa: string;
    score: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    cumulativeScore: number;
    raffleTickets: number;
  }) => void;
  onExit: () => void;
}

const OPTION_LETTERS_FA = ['الف', 'ب', 'ج', 'د'];
const QUESTION_DURATION = QUESTION_DURATION_SECONDS;

export function GameView({ initialState, serverOffsetMs, onComplete, onExit }: GameViewProps) {
  const [gameState, setGameState] = useState<ActiveAttemptState>(initialState);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(initialState.remainingSeconds);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<SubmitAnswerResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submittedForQuestionRef = useRef<string | null>(null);
  const lastWarnSecRef = useRef<number>(-1);
  const advanceTimerRef = useRef<number | null>(null);

  // Sync authoritative server state on reload/focus
  const refreshFromServer = useCallback(async () => {
    try {
      const fresh = await api.getSessionState(initialState.sessionId);
      setGameState(fresh);
      setRemainingSeconds(fresh.remainingSeconds);
      if (fresh.status === 'completed') {
        playSessionCompleteSound();
        onComplete({
          sessionId: fresh.sessionId,
          sessionTitleFa: fresh.sessionTitleFa,
          score: fresh.score,
          correctCount: fresh.correctCount,
          incorrectCount: fresh.incorrectCount,
          unansweredCount: fresh.unansweredCount,
          cumulativeScore: fresh.score,
          raffleTickets: calculateRaffleTickets(fresh.score),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در همگام‌سازی با سرور.');
    }
  }, [initialState.sessionId, onComplete]);

  const handleSubmit = useCallback(
    async (optionId: string | null) => {
      const q = gameState.question;
      if (!q || submitting || feedback) return;
      if (submittedForQuestionRef.current === q.id) return;

      submittedForQuestionRef.current = q.id;
      setSubmitting(true);
      setSelectedId(optionId);
      setError(null);
      if (optionId) playTapSound();

      try {
        const res = await api.submitAnswer(gameState.sessionId, q.id, optionId);
        setFeedback(res);

        if (res.isCorrect) {
          playCorrectSound();
        } else {
          playIncorrectSound();
        }

        // Wait briefly to show educational explanation + source, then advance
        advanceTimerRef.current = window.setTimeout(async () => {
          if (res.completed) {
            playSessionCompleteSound();
            onComplete({
              sessionId: gameState.sessionId,
              sessionTitleFa: gameState.sessionTitleFa,
              score: res.sessionScore,
              correctCount: res.correctCount,
              incorrectCount: res.incorrectCount,
              unansweredCount: res.unansweredCount,
              cumulativeScore: res.cumulativeScore ?? res.sessionScore,
              raffleTickets: res.raffleTickets ?? 0,
            });
            return;
          }

          setFeedback(null);
          setSelectedId(null);
          lastWarnSecRef.current = -1;
          await refreshFromServer();
        }, 2300);
      } catch (err) {
        submittedForQuestionRef.current = null;
        setError(err instanceof Error ? err.message : 'خطا در ثبت پاسخ.');
      } finally {
        setSubmitting(false);
      }
    },
    [feedback, gameState.question, gameState.sessionId, gameState.sessionTitleFa, onComplete, refreshFromServer, submitting],
  );

  // Authoritative server-timestamp countdown ticker
  useEffect(() => {
    if (gameState.status !== 'in_progress' || !gameState.questionExpiresAt || feedback) {
      return;
    }

    const tick = () => {
      const nowMs = Date.now() + serverOffsetMs;
      const expMs = new Date(gameState.questionExpiresAt!).getTime();
      const rem = Math.max(0, Math.ceil((expMs - nowMs) / 1000));
      setRemainingSeconds(rem);

      if (rem > 0 && rem <= 5 && rem !== lastWarnSecRef.current) {
        lastWarnSecRef.current = rem;
        playTickWarningSound();
      }

      if (rem <= 0 && !submitting && !feedback) {
        handleSubmit(null);
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [feedback, gameState.questionExpiresAt, gameState.status, handleSubmit, serverOffsetMs, submitting]);

  // Clear pending auto-advance timeout on unmount
  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  // Manual fast-forward after seeing explanation
  const handleNextNow = async () => {
    if (!feedback) return;
    if (advanceTimerRef.current) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (feedback.completed) {
      playSessionCompleteSound();
      onComplete({
        sessionId: gameState.sessionId,
        sessionTitleFa: gameState.sessionTitleFa,
        score: feedback.sessionScore,
        correctCount: feedback.correctCount,
        incorrectCount: feedback.incorrectCount,
        unansweredCount: feedback.unansweredCount,
        cumulativeScore: feedback.cumulativeScore ?? feedback.sessionScore,
        raffleTickets: feedback.raffleTickets ?? 0,
      });
      return;
    }
    setFeedback(null);
    setSelectedId(null);
    lastWarnSecRef.current = -1;
    await refreshFromServer();
  };

  const question = gameState.question;
  if (!question) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center space-y-4">
        <p className="text-sm text-[#436459]">در حال دریافت پرسش بعدی از سرور...</p>
      </div>
    );
  }

  const questionNum = gameState.currentIndex + 1;
  const totalQuestions = gameState.totalQuestions;
  const progressPct = Math.round(((questionNum - (feedback ? 0 : 1)) / totalQuestions) * 100);
  const timerRatio = Math.max(0, Math.min(1, remainingSeconds / QUESTION_DURATION));
  const ringCircumference = 2 * Math.PI * 26;
  const ringOffset = ringCircumference * (1 - timerRatio);
  const isUrgent = remainingSeconds <= 5 && !feedback;

  return (
    <div
      data-testid="quiz-game-screen"
      className="mx-auto max-w-3xl px-4 sm:px-6 py-5 sm:py-8 space-y-5"
    >
      {/* Top Game HUD */}
      <div className="glass-panel rounded-2xl px-3.5 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="text-[11px] sm:text-xs text-[#4C6B61] truncate">{gameState.sessionTitleFa}</div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm font-bold text-[#064638] tabular-nums">
            <span>
              پرسش {toPersianDigits(questionNum)} از {toPersianDigits(totalQuestions)}
            </span>
            <span aria-hidden="true" className="text-[#D4AF62]">·</span>
            <span className="text-[#075B4B]">
              امتیاز: {toPersianDigits(feedback ? feedback.sessionScore : gameState.score)}
            </span>
          </div>
        </div>

        {/* Circular Gold Server Timer */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative w-15 h-15 flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="w-14 h-14 -rotate-90">
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="#DDEFE7"
                strokeWidth="5"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke={isUrgent ? '#C0392B' : '#D4AF62'}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-200"
              />
            </svg>
            <div
              data-testid="question-timer"
              className={`absolute text-lg font-extrabold tabular-nums ${
                isUrgent ? 'text-red-700' : 'text-[#064638]'
              }`}
            >
              {toPersianDigits(remainingSeconds)}
            </div>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full rounded-full bg-[#DDEFE7] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-l from-[#075B4B] to-[#D4AF62] transition-all duration-300"
          style={{ width: `${Math.min(100, progressPct)}%` }}
        />
      </div>

      {/* Question Card */}
      <section className="glass-panel rounded-[2rem] p-5 sm:p-8 space-y-6">
        <div className="flex items-center justify-between text-xs text-[#4C6B61]">
          <span>{question.categoryTitleFa}</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#D4AF62]" />
            <span>{toPersianDigits(QUESTION_DURATION)} ثانیه</span>
          </span>
        </div>

        <h1 className="text-lg sm:text-2xl font-bold text-[#064638] leading-relaxed">
          {question.text}
        </h1>

        {/* 4 Large Answer Cards */}
        <div className="grid grid-cols-1 gap-3">
          {question.options.map((opt, idx) => {
            const isSelected = selectedId === opt.id;
            const isCorrectOpt = feedback && feedback.correctOptionId === opt.id;
            const isWrongSelected = feedback && isSelected && !feedback.isCorrect;

            let cardStyle =
              'bg-white/85 border-[#075B4B]/18 hover:border-[#D4AF62] hover:bg-[#DDEFE7]/45 text-[#0F2A22]';
            if (isCorrectOpt) {
              cardStyle = 'bg-emerald-50 border-emerald-600 text-emerald-950 shadow-sm';
            } else if (isWrongSelected) {
              cardStyle = 'bg-red-50 border-red-500 text-red-950';
            } else if (feedback) {
              cardStyle = 'bg-white/50 border-[#075B4B]/10 text-[#607A71]';
            } else if (isSelected) {
              cardStyle = 'bg-[#DDEFE7] border-[#075B4B] text-[#064638]';
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={submitting || Boolean(feedback)}
                onClick={() => handleSubmit(opt.id)}
                className={`w-full min-h-[58px] px-4 py-3.5 rounded-2xl border-2 text-right flex items-center justify-between gap-3 transition-all duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B4B] ${cardStyle}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-xl text-xs font-bold flex items-center justify-center shrink-0 ${
                      isCorrectOpt
                        ? 'bg-emerald-600 text-white'
                        : isWrongSelected
                          ? 'bg-red-600 text-white'
                          : 'bg-[#DDEFE7] text-[#075B4B]'
                    }`}
                  >
                    {OPTION_LETTERS_FA[idx]}
                  </span>
                  <span className="text-sm sm:text-base font-semibold leading-snug">
                    {opt.text}
                  </span>
                </div>
                {isCorrectOpt && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
                {isWrongSelected && <XCircle className="w-5 h-5 text-red-600 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Educational Feedback & Historical Source */}
        {feedback && (
          <div
            role="status"
            className={`rounded-2xl p-4 sm:p-5 border space-y-2.5 ${
              feedback.isCorrect
                ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
                : feedback.isUnanswered
                  ? 'bg-amber-50/90 border-amber-300 text-amber-950'
                  : 'bg-red-50/90 border-red-200 text-red-950'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-bold flex items-center gap-1.5">
                {feedback.isCorrect ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    <span>آفرین! پاسخ صحیح (+۱ امتیاز)</span>
                  </>
                ) : feedback.isUnanswered ? (
                  <>
                    <Clock className="w-4 h-4 text-amber-700" />
                    <span>زمان پاسخ‌گویی به پایان رسید (۰ امتیاز)</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-red-700" />
                    <span>پاسخ نادرست (۰ امتیاز)</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={handleNextNow}
                className="px-3.5 py-1.5 rounded-xl bg-[#075B4B] hover:bg-[#064638] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
              >
                <span>{feedback.completed ? 'مشاهده نتیجه' : 'پرسش بعد'}</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed">{feedback.explanation}</p>
            <div className="text-[11px] opacity-80 flex items-center gap-1.5 pt-1">
              <BookOpen className="w-3.5 h-3.5" />
              <span>منبع: {feedback.source}</span>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs sm:text-sm font-medium text-red-800"
          >
            {error}
          </div>
        )}
      </section>

      <div className="text-center">
        <button
          type="button"
          onClick={onExit}
          className="text-xs text-[#4C6B61] hover:text-[#075B4B] underline underline-offset-4"
        >
          بازگشت موقت به داشبورد (زمان پرسش جاری متوقف نمی‌شود)
        </button>
      </div>
    </div>
  );
}
