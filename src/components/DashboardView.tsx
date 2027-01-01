import {
  AlertCircle,
  Award,
  CalendarClock,
  CheckCircle2,
  Clock,
  Lock,
  Play,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import type { DashboardPayload, SessionView } from '../types/contest.ts';
import { ASSETS } from '../utils/assets.ts';
import { formatPersianDate, toPersianDigits } from '../utils/contestRules.ts';
import { Countdown } from './Countdown.tsx';

interface DashboardViewProps {
  dashboard: DashboardPayload;
  serverOffsetMs: number;
  onOpenSession: (session: SessionView) => void;
  onOpenFinalResult: () => void;
  onOpenProfile: () => void;
}

export function DashboardView({
  dashboard,
  serverOffsetMs,
  onOpenSession,
  onOpenFinalResult,
  onOpenProfile,
}: DashboardViewProps) {
  const { participant, stats, sessions, settings } = dashboard;
  const mainSession = sessions[0];
  const maxScore = settings.maxScore; // 40
  const raffleMin = settings.raffleMinScore; // 30
  const progressPercent = Math.round((stats.cumulativeScore / maxScore) * 100);
  const thresholdPercent = Math.round((raffleMin / maxScore) * 100); // 75%
  const scoreNeededForRaffle = Math.max(0, raffleMin - stats.cumulativeScore);

  const isCompleted = Boolean(mainSession?.participation?.completed || stats.hasCompletedContest);
  const isInProgress = Boolean(mainSession?.participation && !mainSession.participation.completed);
  const isActive = mainSession?.computedStatus === 'active';
  const isPaused = mainSession?.computedStatus === 'paused';
  const isClosed = mainSession?.computedStatus === 'closed';
  const endDateFa = formatPersianDate(settings.endDate);
  const closeTimeFa = toPersianDigits(settings.closeTime);

  return (
    <div className="mx-auto max-w-4xl px-3.5 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-7">
      {/* Top Participant Banner */}
      <section className="relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] glass-panel-deep text-white p-5 sm:p-8">
        <img
          src={ASSETS.banner}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity pointer-events-none"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="text-[11px] sm:text-xs text-[#EAD9A6] font-medium">
              {settings.title} · ویژه عید سعید مبعث
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold">
              سلام {participant ? `${participant.firstName} ${participant.lastName}` : 'همراه گرامی'}
            </h1>
            <p className="text-xs sm:text-sm text-[#DDEFE7]/90 leading-relaxed">
              {isCompleted
                ? stats.raffleEligible
                  ? `آزمون شما تکمیل شد! با ${toPersianDigits(stats.cumulativeScore)} پاسخ صحیح واجد شرایط قرعه‌کشی هستید.`
                  : `آزمون شما تکمیل شد. امتیاز ثبت‌شده: ${toPersianDigits(stats.cumulativeScore)} از ${toPersianDigits(maxScore)}.`
                : isInProgress
                  ? 'آزمون شما در حال اجراست؛ لطفاً تا پایان زمان هر پرسش ادامه دهید.'
                  : `تنها یک‌بار فرصت شرکت دارید؛ حداقل ${toPersianDigits(raffleMin)} پاسخ صحیح برای ورود به قرعه‌کشی لازم است.`}
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <div className="rounded-2xl bg-white/10 border border-[#EAD9A6]/35 px-4 sm:px-5 py-3 text-center min-w-[108px]">
              <div className="text-2xl sm:text-3xl font-extrabold text-[#EAD9A6] tabular-nums leading-none">
                {toPersianDigits(stats.cumulativeScore)}
                <span className="text-xs sm:text-sm text-[#DDEFE7]/80 font-medium">
                  {' '}/ {toPersianDigits(maxScore)}
                </span>
              </div>
              <div className="text-[10px] sm:text-[11px] text-[#DDEFE7]/85 mt-1">پاسخ صحیح</div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onOpenFinalResult}
                className="px-3.5 py-2 rounded-xl bg-[#D4AF62] hover:bg-[#EAD9A6] text-[#064638] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>نتیجه و قرعه‌کشی</span>
              </button>
              <button
                type="button"
                onClick={onOpenProfile}
                className="px-3.5 py-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white font-medium text-xs transition-colors whitespace-nowrap"
              >
                حساب کاربری
              </button>
            </div>
          </div>
        </div>

        {/* Score Progress Bar with 30/40 (75%) marker */}
        <div className="relative z-10 mt-5 sm:mt-6 space-y-2">
          <div className="flex items-center justify-between text-[11px] sm:text-xs text-[#DDEFE7]/90 tabular-nums">
            <span>پیشرفت تا حد نصاب قرعه‌کشی ({toPersianDigits(raffleMin)} پاسخ صحیح)</span>
            <span>{toPersianDigits(progressPercent)}٪</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden relative">
            <div
              className="h-full rounded-full bg-gradient-to-l from-[#EAD9A6] to-[#D4AF62] transition-all duration-500"
              style={{ width: `${Math.min(100, progressPercent)}%` }}
            />
            <div
              title={`حد نصاب قرعه‌کشی (${toPersianDigits(raffleMin)} از ${toPersianDigits(maxScore)})`}
              className="absolute top-0 bottom-0 w-0.5 bg-white/90"
              style={{ right: `${thresholdPercent}%` }}
            />
          </div>
          <div className="relative h-4 text-[10px] sm:text-[11px] text-[#DDEFE7]/80">
            <span className="absolute right-0 top-0">شروع (۰)</span>
            <span
              className="absolute top-0 translate-x-1/2 whitespace-nowrap font-semibold text-[#EAD9A6]"
              style={{ right: `${thresholdPercent}%` }}
            >
              حد نصاب: {toPersianDigits(raffleMin)}
            </span>
            <span className="absolute left-0 top-0">سقف: {toPersianDigits(maxScore)}</span>
          </div>
        </div>
      </section>

      {/* Quick KPI Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: 'وضعیت شرکت',
            value: isCompleted ? 'انجام شد' : isInProgress ? 'در حال اجرا' : 'آماده شروع',
            icon: isCompleted ? CheckCircle2 : Play,
          },
          {
            label: 'پاسخ صحیح',
            value: `${toPersianDigits(stats.totalCorrect)} از ${toPersianDigits(maxScore)}`,
            icon: Award,
          },
          {
            label: 'وضعیت قرعه‌کشی',
            value: stats.raffleEligible
              ? 'واجد شرایط'
              : isCompleted
                ? 'عدم احراز'
                : `${toPersianDigits(scoreNeededForRaffle)} تا نصاب`,
            icon: Trophy,
          },
          {
            label: 'زمان هر پرسش',
            value: `${toPersianDigits(settings.questionDurationSeconds)} ثانیه`,
            icon: Clock,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="glass-panel rounded-2xl p-3.5 sm:p-4 flex items-center gap-2.5 sm:gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#DDEFE7] text-[#075B4B] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] sm:text-[11px] text-[#4C6B61] truncate">{item.label}</div>
                <div className="text-sm sm:text-base font-bold text-[#064638] tabular-nums leading-tight mt-0.5 truncate">
                  {item.value}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Unified Single Contest Card — END TIME ONLY */}
      {mainSession && (
        <section
          className={`glass-panel rounded-[1.75rem] sm:rounded-[2rem] p-5 sm:p-8 space-y-5 sm:space-y-6 border-2 ${
            isCompleted
              ? 'border-[#D4AF62]/50'
              : isActive
                ? 'border-[#075B4B]/40'
                : 'border-[#075B4B]/15'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold">
                {isCompleted ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    <span className="text-emerald-800">مشارکت این حساب با موفقیت ثبت شده است</span>
                  </>
                ) : isPaused ? (
                  <>
                    <AlertCircle className="w-4 h-4 text-amber-700" />
                    <span className="text-amber-800">مسابقه موقتاً متوقف شده است</span>
                  </>
                ) : isClosed ? (
                  <>
                    <Lock className="w-4 h-4 text-[#6B7E77]" />
                    <span className="text-[#5C7069]">مهلت شرکت به پایان رسیده است</span>
                  </>
                ) : mainSession.computedStatus === 'upcoming' ? (
                  <>
                    <Clock className="w-4 h-4 text-[#7A5B18]" />
                    <span className="text-[#7A5B18]">مسابقه به‌زودی فعال خواهد شد</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 text-[#075B4B] fill-current" />
                    <span className="text-[#075B4B]">
                      {isInProgress ? 'آزمون شما در حال اجراست' : 'آماده برای شروع مسابقه'}
                    </span>
                  </>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-[#064638]">
                {mainSession.titleFa}
              </h2>

              <p className="text-xs sm:text-sm text-[#436459] leading-relaxed">
                شامل {toPersianDigits(settings.questionsPerSession)} پرسش چهارگزینه‌ای از منابع
                معتبر شیعی · {toPersianDigits(settings.questionDurationSeconds)} ثانیه فرصت برای هر
                پرسش · بدون نمره منفی.
              </p>

              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A5B18] pt-1">
                <CalendarClock className="w-4 h-4 text-[#D4AF62] shrink-0" />
                <span>
                  مهلت پایان: سه‌شنبه {endDateFa} ساعت {closeTimeFa} به وقت تهران
                </span>
              </div>
            </div>

            {/* Countdown to END time ONLY */}
            <div className="shrink-0">
              <Countdown
                targetIso={mainSession.closesAtIso}
                serverOffsetMs={serverOffsetMs}
                label="باقی‌مانده تا پایان مهلت"
              />
            </div>
          </div>

          {/* One-attempt notice */}
          <div className="rounded-2xl bg-[#DDEFE7]/55 border border-[#D4AF62]/35 px-4 py-3 flex items-start gap-2.5 text-xs text-[#1F4237] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#075B4B] shrink-0 mt-0.5" />
            <span>
              {isCompleted
                ? 'هر حساب کاربری تنها یک‌بار مجاز به شرکت در مسابقه است. امکان شروع مجدد وجود ندارد اما می‌توانید کارنامه نهایی خود را مشاهده کنید.'
                : 'توجه: هر حساب کاربری تنها یک‌بار مجاز به شرکت در مسابقه است. با فشردن دکمه شروع، شمارش معکوس سرور برای پرسش اول آغاز می‌شود.'}
            </span>
          </div>

          {/* Action button */}
          <div className="flex flex-col sm:flex-row gap-3">
            {isCompleted ? (
              <button
                type="button"
                onClick={onOpenFinalResult}
                className="w-full sm:flex-1 h-13 rounded-2xl bg-[#075B4B] hover:bg-[#064638] text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Trophy className="w-4 h-4 text-[#EAD9A6]" />
                <span>مشاهده کارنامه و وضعیت قرعه‌کشی</span>
              </button>
            ) : isActive || isInProgress ? (
              <button
                type="button"
                onClick={() => onOpenSession(mainSession)}
                className="w-full sm:flex-1 h-13 rounded-2xl bg-[#075B4B] hover:bg-[#064638] text-white font-bold text-sm sm:text-base shadow-lg shadow-[#075B4B]/20 inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isInProgress ? 'ادامه آزمون جاری' : 'شروع مسابقه (۴۰ پرسش)'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="w-full sm:flex-1 h-13 rounded-2xl bg-[#E5EAE6] text-[#7D8F88] font-bold text-sm cursor-not-allowed inline-flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>{mainSession.statusMessageFa}</span>
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
