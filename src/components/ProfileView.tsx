import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, LogOut, Phone, ShieldCheck, User } from 'lucide-react';
import { api } from '../utils/api.ts';
import { MAX_TOTAL_SCORE, formatPersianDateTime, toPersianDigits } from '../utils/contestRules.ts';

interface ProfileViewProps {
  onBack: () => void;
  onLogout: () => void;
}

export function ProfileView({ onBack, onLogout }: ProfileViewProps) {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.getProfile>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getProfile()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'خطا در دریافت پروفایل.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-sm text-[#436459]">
        در حال دریافت اطلاعات حساب کاربری...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 space-y-4 text-center">
        <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          {error ?? 'حساب کاربری یافت نشد.'}
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-xl bg-[#075B4B] text-white text-sm font-bold"
        >
          بازگشت
        </button>
      </div>
    );
  }

  const { participant, stats, history } = data;
  const attempt = history[0];

  return (
    <div className="mx-auto max-w-2xl px-3.5 sm:px-6 py-5 sm:py-10 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#075B4B] hover:text-[#064638]"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت به داشبورد</span>
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 bg-white/80 text-red-700 hover:bg-red-50 text-xs font-semibold transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>خروج از حساب</span>
        </button>
      </div>

      <section className="glass-panel rounded-[1.75rem] sm:rounded-[2rem] p-5 sm:p-8 space-y-5 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#075B4B]/10">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-[#075B4B] text-[#EAD9A6] flex items-center justify-center shrink-0">
              <User className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#064638] truncate">
                {participant.firstName} {participant.lastName}
              </h1>
              <div className="text-xs text-[#4C6B61] mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1" dir="ltr">
                  <Phone className="w-3.5 h-3.5" />
                  {participant.phoneNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#075B4B]" />
                  {participant.eitaaVerified ? 'تأیید‌شده با ایتا' : 'احراز هویت شماره همراه'}
                </span>
              </div>
            </div>
          </div>

          <div className="text-right sm:text-left">
            <div className="text-2xl sm:text-3xl font-extrabold text-[#075B4B] tabular-nums">
              {toPersianDigits(stats.cumulativeScore)}
              <span className="text-sm text-[#4C6B61] font-medium">
                {' '}/ {toPersianDigits(MAX_TOTAL_SCORE)}
              </span>
            </div>
            <div className="text-xs text-[#4C6B61]">
              {stats.raffleEligible ? 'واجد شرایط قرعه‌کشی' : 'غیر واجد شرایط قرعه‌کشی'}
            </div>
          </div>
        </div>

        <div className="text-xs text-[#4C6B61] grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white/60 rounded-2xl p-4 border border-[#075B4B]/10">
          <div className="break-all">
            <span className="font-semibold text-[#064638]">شناسه حساب: </span>
            <span dir="ltr" className="font-mono text-[11px]">{participant.eitaaUserId}</span>
          </div>
          <div>
            <span className="font-semibold text-[#064638]">تاریخ ثبت‌نام: </span>
            <span>{formatPersianDateTime(participant.registeredAt)}</span>
          </div>
        </div>

        {/* Single Attempt Summary */}
        <div className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[#064638]">وضعیت شرکت در مسابقه</h2>
          <div className="rounded-2xl border border-[#075B4B]/12 bg-white/80 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="font-bold text-sm sm:text-base text-[#064638]">
                {attempt?.titleFa ?? 'مسابقه جامع مسیر نور (۴۰ پرسش)'}
              </div>
              {attempt?.completed ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  تکمیل‌شده
                </span>
              ) : attempt?.participated ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 shrink-0">
                  <Clock className="w-4 h-4" />
                  در حال انجام
                </span>
              ) : (
                <span className="text-xs font-medium text-[#7E928B] shrink-0">شرکت نشده</span>
              )}
            </div>

            {attempt?.participated ? (
              <div className="grid grid-cols-3 gap-2.5 text-center text-xs pt-2 border-t border-[#075B4B]/8">
                <div className="rounded-xl bg-emerald-50 p-2.5">
                  <div className="font-bold text-emerald-900 text-base tabular-nums">
                    {toPersianDigits(attempt.correctCount)}
                  </div>
                  <div className="text-emerald-800 text-[11px]">صحیح</div>
                </div>
                <div className="rounded-xl bg-red-50 p-2.5">
                  <div className="font-bold text-red-900 text-base tabular-nums">
                    {toPersianDigits(attempt.incorrectCount)}
                  </div>
                  <div className="text-red-800 text-[11px]">نادرست</div>
                </div>
                <div className="rounded-xl bg-amber-50 p-2.5">
                  <div className="font-bold text-amber-900 text-base tabular-nums">
                    {toPersianDigits(attempt.unansweredCount)}
                  </div>
                  <div className="text-amber-800 text-[11px]">بی‌پاسخ</div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#4C6B61]">
                شما هنوز در مسابقه شرکت نکرده‌اید. هر حساب تنها یک‌بار فرصت شرکت دارد.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
