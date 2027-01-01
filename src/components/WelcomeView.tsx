import { Award, BookOpen, CalendarClock, ChevronLeft, Clock, Lock, ShieldCheck, Ticket } from 'lucide-react';
import type { DashboardPayload } from '../types/contest.ts';
import { ASSETS } from '../utils/assets.ts';
import { formatPersianDate, toPersianDigits } from '../utils/contestRules.ts';
import { Countdown } from './Countdown.tsx';

interface WelcomeViewProps {
  dashboard: DashboardPayload;
  serverOffsetMs: number;
  onEnterContest: () => void;
  onOpenRules: () => void;
}

export function WelcomeView({
  dashboard,
  serverOffsetMs,
  onEnterContest,
  onOpenRules,
}: WelcomeViewProps) {
  const { settings, participant, stats } = dashboard;
  const endDateFa = formatPersianDate(settings.endDate);
  const closeTimeFa = toPersianDigits(settings.closeTime);
  const hasCompleted = Boolean(stats.hasCompletedContest);

  return (
    <div className="mx-auto max-w-6xl px-3.5 sm:px-6 py-4 sm:py-10 space-y-6 sm:space-y-12">
      {/* Hero Split — Illuminated Islamic Arch + Title & Primary CTA */}
      <section className="relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[#D4AF62]/35 bg-[#064638] shadow-2xl">
        {/* Background Artwork (mirrored so the illuminated arch frames the left side opposite RTL headline) */}
        <img
          src={ASSETS.archHero}
          alt="طاق نورانی ایرانی اسلامی مسیر نور"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center -scale-x-100 opacity-80"
        />
        {/* Measured contrast scrim for crisp RTL readability on mobile and desktop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#064638]/95 via-[#064638]/82 to-[#064638]/55 lg:bg-gradient-to-l lg:from-[#064638]/92 lg:via-[#064638]/76 lg:to-[#064638]/30"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 p-5 sm:p-10 lg:p-14 items-center">
          <div className="lg:col-span-7 space-y-5 sm:space-y-6 text-white">
            {/* Organizer Lockup inside Welcome Hero */}
            <div className="flex items-center gap-3 pb-3.5 border-b border-[#EAD9A6]/25 max-w-md">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden border border-[#EAD9A6]/60 shrink-0 shadow-md">
                <img
                  src={ASSETS.emblem}
                  alt="شمسه مسیر نور"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-bold text-[#EAD9A6] leading-snug">
                  {settings.organizerName}
                </p>
                <p className="text-[11px] sm:text-xs text-[#DDEFE7]/90 mt-0.5 leading-snug font-normal">
                  {settings.organizerSubtitle}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 sm:space-y-3">
              <h1 className="text-3xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-white leading-[1.2] text-balance">
                {settings.title}
              </h1>
              <p className="text-base sm:text-xl font-semibold text-[#EAD9A6] leading-relaxed max-w-xl">
                {settings.subtitle}
              </p>
              <p className="text-xs sm:text-base text-[#DDEFE7]/90 leading-relaxed max-w-lg">
                {settings.mainMessage}
              </p>
            </div>

            {/* Key Facts inline — END TIME ONLY */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-[#DDEFE7]/95">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#EAD9A6]">
                <CalendarClock className="w-4 h-4 shrink-0" />
                <span>
                  مهلت شرکت تا سه‌شنبه {endDateFa} ساعت {closeTimeFa}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#D4AF62] shrink-0" />
                <span>
                  {toPersianDigits(settings.questionsPerSession)} پرسش ·{' '}
                  {toPersianDigits(settings.questionDurationSeconds)} ثانیه
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-[#D4AF62] shrink-0" />
                <span>یک‌بار شرکت برای هر حساب</span>
              </span>
            </div>

            {/* Countdown to END time ONLY */}
            <div className="pt-1">
              <Countdown
                targetIso={settings.closesAtIso}
                serverOffsetMs={serverOffsetMs}
                label="زمان باقی‌مانده تا پایان مهلت شرکت"
                variant="dark"
              />
            </div>

            {/* Primary & Secondary CTAs (mobile full-width friendly) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                data-start="true"
                onClick={onEnterContest}
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-[#D4AF62] hover:bg-[#EAD9A6] text-[#064638] font-bold text-sm sm:text-base shadow-lg shadow-black/25 inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAD9A6]"
              >
                <span>
                  {hasCompleted
                    ? 'مشاهده نتیجه نهایی'
                    : participant
                      ? 'ورود به داشبورد مسابقه'
                      : 'شروع ثبت‌نام و مسابقه'}
                </span>
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenRules}
                className="w-full sm:w-auto px-6 py-3.5 rounded-2xl border border-[#EAD9A6]/45 bg-white/10 hover:bg-white/18 text-white font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAD9A6]"
              >
                <BookOpen className="w-4 h-4 text-[#EAD9A6]" />
                <span>قوانین مسابقه</span>
              </button>
            </div>
          </div>

          {/* Trophy & Raffle Accent Card — visible on mobile too with balanced sizing */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="w-full max-w-sm lg:max-w-xs rounded-3xl p-4 sm:p-5 bg-white/12 backdrop-blur-md border border-[#EAD9A6]/35 shadow-2xl space-y-3.5 text-center text-white">
              <div className="flex lg:flex-col items-center gap-4 lg:gap-3.5 text-right lg:text-center">
                <div className="w-20 h-20 sm:w-24 sm:h-24 lg:w-28 lg:h-28 lg:mx-auto rounded-2xl overflow-hidden border border-[#EAD9A6]/50 shadow-lg shrink-0">
                  <img
                    src={ASSETS.trophy}
                    alt="جوایز و فانوس زرین مسیر نور"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-1 flex-1">
                  <h2 className="text-sm sm:text-base font-bold text-[#EAD9A6]">
                    شرط ورود به قرعه‌کشی
                  </h2>
                  <p className="text-[11px] sm:text-xs text-[#DDEFE7]/90 leading-relaxed">
                    هر شرکت‌کننده‌ای که از {toPersianDigits(settings.questionsPerSession)} پرسش،
                    حداقل {toPersianDigits(settings.raffleMinScore)} پاسخ صحیح ثبت کند، وارد
                    قرعه‌کشی می‌شود.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/15 text-xs tabular-nums">
                <div>
                  <div className="font-bold text-[#EAD9A6] text-base">
                    {toPersianDigits(settings.questionsPerSession)}
                  </div>
                  <div className="text-[#DDEFE7]/80 text-[10px] sm:text-[11px]">پرسش کل</div>
                </div>
                <div>
                  <div className="font-bold text-[#EAD9A6] text-base">
                    {toPersianDigits(settings.raffleMinScore)}+
                  </div>
                  <div className="text-[#DDEFE7]/80 text-[10px] sm:text-[11px]">حد نصاب</div>
                </div>
                <div>
                  <div className="font-bold text-[#EAD9A6] text-base">
                    {toPersianDigits(settings.questionDurationSeconds)}ث
                  </div>
                  <div className="text-[#DDEFE7]/80 text-[10px] sm:text-[11px]">هر پرسش</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Simple 3-Step Contest Highlights (replaces old 4-day morning/night slots) */}
      <section className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#064638]">شیوه شرکت در مسابقه</h2>
            <p className="text-xs sm:text-sm text-[#436459] mt-1">
              ساده، سریع و مناسب شرکت از طریق تلفن همراه تا پایان مهلت اعلام‌شده
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
          <article className="glass-panel rounded-3xl p-5 flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[#DDEFE7] text-[#075B4B] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-[#064638]">
                {toPersianDigits(40)} پرسش معتبر شیعی
              </h3>
              <p className="text-xs text-[#3C5C52] leading-relaxed">
                طراحی‌شده بر اساس احادیث و منابع معتبر شیعی همچون بحارالانوار، اصول کافی،
                الارشاد شیخ مفید و فروغ ابدیت.
              </p>
            </div>
          </article>

          <article className="glass-panel rounded-3xl p-5 flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[#EAD9A6]/50 text-[#7A5B18] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-[#064638]">
                {toPersianDigits(25)} ثانیه · یک‌بار شرکت
              </h3>
              <p className="text-xs text-[#3C5C52] leading-relaxed">
                هر حساب کاربری تنها یک‌بار مجاز به شرکت در مسابقه است و برای هر پرسش دقیقا ۲۵ ثانیه
                فرصت پاسخ‌گویی دارید.
              </p>
            </div>
          </article>

          <article className="glass-panel rounded-3xl p-5 flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[#DDEFE7] text-[#075B4B] flex items-center justify-center shrink-0">
              <Ticket className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-[#064638]">
                ورود به قرعه‌کشی با {toPersianDigits(30)}+ صحیح
              </h3>
              <p className="text-xs text-[#3C5C52] leading-relaxed">
                کسب حداقل {toPersianDigits(30)} امتیاز از {toPersianDigits(40)}، نام شما را به
                فهرست رسمی قرعه‌کشی اضافه می‌کند.
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* Dedicated Organizer Section («برگزارکننده» — explicitly required) */}
      <section className="glass-panel rounded-3xl p-5 sm:p-8 flex flex-col md:flex-row items-center gap-5 sm:gap-8">
        <div className="w-18 h-18 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 border-[#D4AF62]/60 shadow-md shrink-0 bg-[#064638]">
          <img
            src={ASSETS.emblem}
            alt={settings.organizerName}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1 text-center md:text-right space-y-1.5 sm:space-y-2">
          <div className="text-xs font-semibold text-[#B48C3B]">برگزارکننده</div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#064638]">{settings.organizerName}</h2>
          <p className="text-xs sm:text-sm font-medium text-[#3C5C52]">{settings.organizerSubtitle}</p>
          <p className="text-xs sm:text-sm text-[#4A6B60] leading-relaxed max-w-2xl">
            این رویداد فرهنگی با هدف ترویج معارف نبوی، بازخوانی سیره اخلاقی پیامبر مهربانی (ص) و
            ایجاد فضای رقابت معنوی و دانش‌محور برای خانواده‌ها و جوانان برگزار می‌شود.
          </p>
        </div>
        <div className="shrink-0 flex items-center gap-2 text-xs text-[#075B4B] font-medium">
          <ShieldCheck className="w-5 h-5 text-[#D4AF62] shrink-0" />
          <span>داوری و زمان‌بندی کاملاً شفاف و سروری</span>
        </div>
      </section>
    </div>
  );
}
