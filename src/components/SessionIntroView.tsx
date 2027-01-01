import { ArrowRight, CalendarClock, Clock, HelpCircle, Lock, ShieldCheck, Trophy } from 'lucide-react';
import type { SessionView } from '../types/contest.ts';
import { ASSETS } from '../utils/assets.ts';
import {
  MAX_TOTAL_SCORE,
  QUESTIONS_PER_SESSION,
  QUESTION_DURATION_SECONDS,
  RAFFLE_MIN_SCORE,
  formatPersianDate,
  toPersianDigits,
} from '../utils/contestRules.ts';

interface SessionIntroViewProps {
  session: SessionView;
  loading: boolean;
  error: string | null;
  onStart: () => void;
  onBack: () => void;
}

export function SessionIntroView({
  session,
  loading,
  error,
  onStart,
  onBack,
}: SessionIntroViewProps) {
  const isResume = Boolean(session.participation && !session.participation.completed);
  const endDateFa = formatPersianDate(session.date);
  const closeTimeFa = toPersianDigits(session.closeTime);

  return (
    <div className="mx-auto max-w-xl px-3.5 sm:px-6 py-5 sm:py-10 space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#075B4B] hover:text-[#064638]"
      >
        <ArrowRight className="w-4 h-4" />
        <span>بازگشت به داشبورد</span>
      </button>

      <section className="glass-panel rounded-[1.75rem] sm:rounded-[2rem] overflow-hidden">
        <div className="relative h-36 sm:h-42 bg-[#064638] overflow-hidden">
          <img
            src={ASSETS.archHero}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#064638] via-[#064638]/55 to-transparent" />
          <div className="absolute bottom-4 right-5 left-5 text-white space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-[#EAD9A6] font-medium">
              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
              <span>
                مهلت شرکت تا سه‌شنبه {endDateFa} ساعت {closeTimeFa}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold">{session.titleFa}</h1>
          </div>
        </div>

        <div className="p-5 sm:p-8 space-y-5 sm:space-y-6">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 text-center">
            <div className="rounded-2xl bg-[#DDEFE7]/55 border border-[#075B4B]/10 p-3">
              <HelpCircle className="w-5 h-5 text-[#075B4B] mx-auto mb-1" />
              <div className="text-base sm:text-lg font-extrabold text-[#064638] tabular-nums">
                {toPersianDigits(QUESTIONS_PER_SESSION)}
              </div>
              <div className="text-[10px] sm:text-[11px] text-[#4C6B61]">پرسش چهارگزینه‌ای</div>
            </div>
            <div className="rounded-2xl bg-[#DDEFE7]/55 border border-[#075B4B]/10 p-3">
              <Clock className="w-5 h-5 text-[#075B4B] mx-auto mb-1" />
              <div className="text-base sm:text-lg font-extrabold text-[#064638] tabular-nums">
                {toPersianDigits(QUESTION_DURATION_SECONDS)} ثانیه
              </div>
              <div className="text-[10px] sm:text-[11px] text-[#4C6B61]">زمان هر پرسش</div>
            </div>
            <div className="rounded-2xl bg-[#DDEFE7]/55 border border-[#075B4B]/10 p-3">
              <Trophy className="w-5 h-5 text-[#B48C3B] mx-auto mb-1" />
              <div className="text-base sm:text-lg font-extrabold text-[#064638] tabular-nums">
                {toPersianDigits(MAX_TOTAL_SCORE)}
              </div>
              <div className="text-[10px] sm:text-[11px] text-[#4C6B61]">حداکثر امتیاز</div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#D4AF62]/50 bg-[#EAD9A6]/20 p-3.5 flex items-start gap-2.5 text-xs font-semibold text-[#5C4410] leading-relaxed">
            <Lock className="w-4 h-4 text-[#B48C3B] shrink-0 mt-0.5" />
            <span>
              هر حساب کاربری تنها یک‌بار مجاز به شرکت در مسابقه است؛ لطفاً پیش از شروع از پایداری
              اینترنت خود اطمینان حاصل کنید.
            </span>
          </div>

          <div className="rounded-2xl border border-[#D4AF62]/30 bg-white/70 p-4 space-y-2 text-xs text-[#2C4E43] leading-relaxed">
            <div className="flex items-center gap-2 font-bold text-[#064638]">
              <ShieldCheck className="w-4 h-4 text-[#075B4B]" />
              <span>نکات پیش از شروع مسابقه</span>
            </div>
            <ul className="space-y-1.5 list-disc pr-4">
              <li>
                کسب حداقل {toPersianDigits(RAFFLE_MIN_SCORE)} پاسخ صحیح از{' '}
                {toPersianDigits(QUESTIONS_PER_SESSION)} پرسش شرط ورود به قرعه‌کشی است.
              </li>
              <li>هر پاسخ صحیح ۱ امتیاز دارد و پاسخ نادرست یا بی‌پاسخ امتیاز منفی ندارد.</li>
              <li>تایمر ۲۵ ثانیه‌ای بر اساس زمان سرور ثبت می‌شود و با تازه‌سازی صفحه ریست نمی‌گردد.</li>
              <li>پس از انتخاب و ثبت پاسخ، امکان تغییر گزینه وجود ندارد.</li>
            </ul>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs sm:text-sm font-medium text-red-800"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={onStart}
            className="w-full h-13 rounded-2xl bg-[#075B4B] hover:bg-[#064638] disabled:opacity-60 text-white font-bold text-base shadow-lg shadow-[#075B4B]/20 transition-all active:scale-[0.98]"
          >
            {loading ? 'در حال آماده‌سازی پرسش‌ها...' : isResume ? 'ادامه مسابقه' : 'شروع مسابقه'}
          </button>
        </div>
      </section>
    </div>
  );
}
