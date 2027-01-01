import { ArrowRight, CalendarClock, CheckCircle2, Ticket, Trophy } from 'lucide-react';
import type { DashboardPayload } from '../types/contest.ts';
import { ASSETS } from '../utils/assets.ts';
import {
  MAX_TOTAL_SCORE,
  RAFFLE_MIN_SCORE,
  formatPersianDate,
  toPersianDigits,
} from '../utils/contestRules.ts';

interface FinalResultViewProps {
  dashboard: DashboardPayload;
  onBack: () => void;
}

const RAFFLE_ROWS = [
  { range: 'کمتر از ۳۰ پاسخ صحیح', label: 'عدم احراز شرایط', min: 0, max: 29 },
  { range: '۳۰ تا ۴۰ پاسخ صحیح', label: 'واجد شرایط ورود به قرعه‌کشی', min: 30, max: 40 },
];

export function FinalResultView({ dashboard, onBack }: FinalResultViewProps) {
  const { stats, participant, settings } = dashboard;
  const eligible = stats.raffleEligible;
  const hasCompleted = Boolean(stats.hasCompletedContest);
  const endDateFa = formatPersianDate(settings.endDate);
  const closeTimeFa = toPersianDigits(settings.closeTime);

  return (
    <div className="mx-auto max-w-2xl px-3.5 sm:px-6 py-6 sm:py-10 space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#075B4B] hover:text-[#064638]"
      >
        <ArrowRight className="w-4 h-4" />
        <span>بازگشت به داشبورد</span>
      </button>

      <section className="relative overflow-hidden glass-panel rounded-[1.75rem] sm:rounded-[2rem] p-5 sm:p-10 text-center space-y-5 sm:space-y-6">
        {eligible && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 inset-x-0 h-56 bg-[radial-gradient(circle_at_center,rgba(212,175,98,0.28),transparent_68%)] animate-gold-pulse"
          />
        )}

        <div className="relative z-10 w-24 h-24 sm:w-30 sm:h-30 mx-auto rounded-3xl overflow-hidden border-2 border-[#D4AF62] shadow-xl bg-[#064638]">
          <img
            src={ASSETS.trophy}
            alt="تندیس زرین مسیر نور"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="relative z-10 space-y-2">
          <div className="text-xs font-semibold text-[#B48C3B]">
            {settings.title} · کارنامه و وضعیت قرعه‌کشی
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-[#064638]">
            {eligible
              ? 'تبریک! شما واجد شرایط قرعه‌کشی هستید'
              : hasCompleted
                ? 'سپاس از همراهی شما در مسابقه مسیر نور'
                : 'وضعیت فعلی قرعه‌کشی شما'}
          </h1>
          <p className="text-xs sm:text-sm text-[#436459] leading-relaxed">
            {participant
              ? `${participant.firstName} ${participant.lastName} گرامی، شرکت‌کنندگانی که حداقل به ${toPersianDigits(RAFFLE_MIN_SCORE)} پرسش از ${toPersianDigits(MAX_TOTAL_SCORE)} پرسش پاسخ صحیح دهند در قرعه‌کشی رسمی شرکت داده می‌شوند.`
              : 'برای مشاهده وضعیت نهایی خود وارد حساب کاربری شوید.'}
          </p>
        </div>

        {/* Main Score & Eligibility */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
          <div className="rounded-3xl bg-[#064638] text-white p-5 border border-[#D4AF62]/40">
            <Trophy className="w-5 h-5 text-[#EAD9A6] mx-auto mb-1.5" />
            <div className="text-3xl sm:text-4xl font-extrabold tabular-nums">
              {toPersianDigits(stats.cumulativeScore)}
              <span className="text-sm sm:text-base text-[#DDEFE7]/75 font-medium">
                {' '}/ {toPersianDigits(MAX_TOTAL_SCORE)}
              </span>
            </div>
            <div className="text-xs text-[#DDEFE7]/85 mt-1">امتیاز کل ثبت‌شده</div>
          </div>

          <div
            className={`rounded-3xl p-5 border ${
              eligible
                ? 'bg-[#EAD9A6]/35 border-[#D4AF62] text-[#064638]'
                : 'bg-[#DDEFE7]/45 border-[#075B4B]/15 text-[#2C4E43]'
            }`}
          >
            <Ticket className="w-5 h-5 text-[#B48C3B] mx-auto mb-1.5" />
            <div className="text-2xl sm:text-3xl font-extrabold">
              {eligible ? 'واجد شرایط' : 'عدم احراز'}
            </div>
            <div className="text-xs mt-1.5 font-medium">
              {eligible ? '۱ سهمیه رسمی قرعه‌کشی' : `نیازمند حداقل ${toPersianDigits(RAFFLE_MIN_SCORE)} پاسخ صحیح`}
            </div>
          </div>
        </div>

        {/* End time only */}
        <div className="relative z-10 inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-[#3C5C52]">
          <CalendarClock className="w-4 h-4 text-[#D4AF62]" />
          <span>
            مهلت پایان مسابقه: سه‌شنبه {endDateFa} ساعت {closeTimeFa}
          </span>
          <span aria-hidden="true" className="text-[#D4AF62]">·</span>
          <span>{settings.raffleFinalized ? 'قرعه‌کشی نهایی شده' : 'در حال برگزاری'}</span>
        </div>

        {/* 2-row Raffle Eligibility Table */}
        <div className="relative z-10 pt-1 text-right space-y-2.5">
          <h2 className="text-sm sm:text-base font-bold text-[#064638]">معیار شرکت در قرعه‌کشی</h2>
          <div className="overflow-hidden rounded-2xl border border-[#075B4B]/12 bg-white/75">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-[#DDEFE7]/70 text-[#064638]">
                <tr>
                  <th className="py-2.5 px-3.5 text-right font-bold">تعداد پاسخ صحیح</th>
                  <th className="py-2.5 px-3.5 text-center font-bold">وضعیت قرعه‌کشی</th>
                  <th className="py-2.5 px-3.5 text-left font-bold">شما</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#075B4B]/8">
                {RAFFLE_ROWS.map((row) => {
                  const isCurrent =
                    stats.cumulativeScore >= row.min && stats.cumulativeScore <= row.max;
                  return (
                    <tr
                      key={row.range}
                      className={isCurrent ? 'bg-[#EAD9A6]/30 font-bold text-[#064638]' : ''}
                    >
                      <td className="py-3 px-3.5 tabular-nums">{row.range}</td>
                      <td className="py-3 px-3.5 text-center">{row.label}</td>
                      <td className="py-3 px-3.5 text-left whitespace-nowrap">
                        {isCurrent ? (
                          <span className="inline-flex items-center gap-1 text-xs text-[#075B4B]">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            فعلی
                          </span>
                        ) : (
                          <span className="text-xs text-[#8FA19A]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
