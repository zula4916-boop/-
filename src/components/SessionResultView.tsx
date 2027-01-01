import { ArrowRight, CheckCircle2, Clock, Ticket, Trophy, XCircle } from 'lucide-react';
import {
  MAX_TOTAL_SCORE,
  RAFFLE_MIN_SCORE,
  isRaffleEligible,
  toPersianDigits,
} from '../utils/contestRules.ts';

interface SessionResultViewProps {
  result: {
    sessionTitleFa: string;
    score: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    cumulativeScore: number;
    raffleTickets: number;
  };
  onReturnDashboard: () => void;
  onViewFinalResult: () => void;
}

export function SessionResultView({
  result,
  onReturnDashboard,
  onViewFinalResult,
}: SessionResultViewProps) {
  const eligible = isRaffleEligible(result.cumulativeScore);

  return (
    <div className="mx-auto max-w-xl px-3.5 sm:px-6 py-6 sm:py-12 space-y-5">
      <section className="glass-panel rounded-[1.75rem] sm:rounded-[2rem] p-5 sm:p-8 text-center space-y-5 sm:space-y-6">
        <div className="w-16 h-16 mx-auto rounded-full bg-[#DDEFE7] border-2 border-[#D4AF62] flex items-center justify-center text-[#075B4B]">
          <Trophy className="w-8 h-8" />
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#B48C3B]">پایان مسابقه</div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-[#064638]">
            {result.sessionTitleFa}
          </h1>
          <p className="text-xs sm:text-sm text-[#436459]">
            پاسخ‌های شما با موفقیت در سرور ثبت شد. هر حساب فقط یک‌بار مجاز به شرکت است.
          </p>
        </div>

        {/* Final Score Highlight */}
        <div className="rounded-3xl bg-[#064638] text-white p-5 sm:p-6 space-y-1 border border-[#D4AF62]/40">
          <div className="text-xs text-[#EAD9A6]">امتیاز نهایی شما</div>
          <div className="text-4xl sm:text-5xl font-extrabold tabular-nums">
            {toPersianDigits(result.score)}
            <span className="text-lg sm:text-xl text-[#DDEFE7]/75 font-medium">
              {' '}/ {toPersianDigits(MAX_TOTAL_SCORE)}
            </span>
          </div>
        </div>

        {/* Breakdown Grid */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 text-center">
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 mx-auto mb-1" />
            <div className="text-lg sm:text-xl font-bold text-emerald-900 tabular-nums">
              {toPersianDigits(result.correctCount)}
            </div>
            <div className="text-[11px] text-emerald-800">صحیح</div>
          </div>
          <div className="rounded-2xl bg-red-50 border border-red-200 p-3">
            <XCircle className="w-5 h-5 text-red-700 mx-auto mb-1" />
            <div className="text-lg sm:text-xl font-bold text-red-900 tabular-nums">
              {toPersianDigits(result.incorrectCount)}
            </div>
            <div className="text-[11px] text-red-800">نادرست</div>
          </div>
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3">
            <Clock className="w-5 h-5 text-amber-700 mx-auto mb-1" />
            <div className="text-lg sm:text-xl font-bold text-amber-900 tabular-nums">
              {toPersianDigits(result.unansweredCount)}
            </div>
            <div className="text-[11px] text-amber-800">بی‌پاسخ</div>
          </div>
        </div>

        {/* Raffle Eligibility Banner */}
        <div
          className={`rounded-2xl border p-4 flex items-center justify-between gap-3 text-sm ${
            eligible
              ? 'border-[#D4AF62] bg-[#EAD9A6]/30 text-[#064638]'
              : 'border-[#075B4B]/15 bg-[#DDEFE7]/45 text-[#2C4E43]'
          }`}
        >
          <div className="text-right">
            <div className="text-xs opacity-80">وضعیت قرعه‌کشی</div>
            <div className="text-sm sm:text-base font-extrabold">
              {eligible ? 'تبریک! واجد شرایط قرعه‌کشی' : 'امتیاز به حد نصاب نرسید'}
            </div>
          </div>
          <div className="text-left shrink-0">
            <div className="text-[11px] opacity-80 flex items-center gap-1 justify-end">
              <Ticket className="w-3.5 h-3.5 text-[#B48C3B]" />
              <span>حد نصاب</span>
            </div>
            <div className="text-sm font-bold tabular-nums">
              {toPersianDigits(RAFFLE_MIN_SCORE)} از {toPersianDigits(MAX_TOTAL_SCORE)}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            onClick={onViewFinalResult}
            className="flex-1 h-12 rounded-2xl bg-[#075B4B] hover:bg-[#064638] text-white font-bold text-sm transition-colors"
          >
            کارنامه و جزئیات قرعه‌کشی
          </button>
          <button
            type="button"
            onClick={onReturnDashboard}
            className="flex-1 h-12 rounded-2xl border border-[#D4AF62] bg-white/80 hover:bg-[#EAD9A6]/25 text-[#064638] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به داشبورد</span>
          </button>
        </div>
      </section>
    </div>
  );
}
