import { useCallback, useEffect, useState } from 'react';
import { Calendar, Download, PauseCircle, PlayCircle, Ticket, Trophy } from 'lucide-react';
import type { SessionView } from '../../types/contest.ts';
import { api } from '../../utils/api.ts';
import { formatPersianDate, formatPersianDateTime, toPersianDigits } from '../../utils/contestRules.ts';

interface AdminScheduleTabProps {
  onRefreshOverview: () => void;
}

export function AdminScheduleTab({ onRefreshOverview }: AdminScheduleTabProps) {
  const [startDate, setStartDate] = useState('');
  const [emergencyPause, setEmergencyPause] = useState(false);
  const [sessions, setSessions] = useState<SessionView[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.adminSchedule();
      setStartDate(res.startDate);
      setEmergencyPause(res.emergencyPause);
      setSessions(res.sessions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری زمان‌بندی.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveStartAndPause = async (nextPause = emergencyPause, nextStart = startDate) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminUpdateSchedule({
        startDate: nextStart,
        emergencyPause: nextPause,
      });
      setStartDate(res.startDate);
      setEmergencyPause(res.emergencyPause);
      setSessions(res.sessions ?? []);
      setNotice('زمان‌بندی مسابقه با موفقیت ذخیره شد (تاریخ شروع به نزدیک‌ترین شنبه تنظیم می‌شود).');
      onRefreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ذخیره زمان‌بندی.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSession = async (
    s: SessionView,
    patch: { openTime?: string; closeTime?: string; extensionMinutes?: number; manualStatus?: string },
  ) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminUpdateSchedule({
        sessionsUpdate: [{ id: s.id, ...patch }],
      });
      setSessions(res.sessions ?? []);
      setNotice(`مرحله «${s.titleFa}» به‌روزرسانی شد.`);
      onRefreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در به‌روزرسانی مرحله.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white/85 border border-[#075B4B]/12 p-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <label htmlFor="admin-start-date" className="text-xs font-bold text-[#064638] flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#075B4B]" />
            <span>تاریخ شروع بازه (شنبه ۰۱:۰۰ تا سه‌شنبه ۲۳:۵۹ به وقت تهران)</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              id="admin-start-date"
              type="date"
              dir="ltr"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-10 px-3 rounded-xl border border-[#075B4B]/20 text-xs"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveStartAndPause(emergencyPause, startDate)}
              className="h-10 px-4 rounded-xl bg-[#075B4B] text-white text-xs font-bold hover:bg-[#064638]"
            >
              اعمال تاریخ
            </button>
          </div>
          {startDate && (
            <div className="text-[11px] text-[#4C6B61]">معادل شمسی: {formatPersianDate(startDate)}</div>
          )}
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => handleSaveStartAndPause(!emergencyPause, startDate)}
          className={`h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
            emergencyPause
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : 'bg-amber-600 hover:bg-amber-700 text-white'
          }`}
        >
          {emergencyPause ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
          <span>{emergencyPause ? 'لغو توقف اضطراری مسابقه' : 'توقف اضطراری کل مسابقه'}</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-900">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sessions.map((s) => (
          <div
            key={s.id}
            className="rounded-2xl bg-white/85 border border-[#075B4B]/12 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#064638]">{s.titleFa}</h3>
                <div className="text-[11px] text-[#4C6B61]">{formatPersianDate(s.date)}</div>
              </div>
              <span
                className={`text-xs font-bold ${
                  s.computedStatus === 'active'
                    ? 'text-emerald-700'
                    : s.computedStatus === 'paused'
                      ? 'text-amber-700'
                      : 'text-[#5C756D]'
                }`}
              >
                {s.computedStatus === 'active'
                  ? 'فعال'
                  : s.computedStatus === 'paused'
                    ? 'متوقف'
                    : s.computedStatus === 'closed'
                      ? 'بسته'
                      : 'در انتظار'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-[#4C6B61]">ساعت باز شدن</span>
                <input
                  type="time"
                  dir="ltr"
                  defaultValue={s.openTime}
                  onBlur={(e) => handleUpdateSession(s, { openTime: e.target.value })}
                  className="w-full h-9 px-2 rounded-lg border border-[#075B4B]/20 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#4C6B61]">ساعت بسته شدن</span>
                <input
                  type="time"
                  dir="ltr"
                  defaultValue={s.closeTime}
                  onBlur={(e) => handleUpdateSession(s, { closeTime: e.target.value })}
                  className="w-full h-9 px-2 rounded-lg border border-[#075B4B]/20 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#4C6B61]">تمدید (دقیقه)</span>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  defaultValue={s.extensionMinutes}
                  onBlur={(e) =>
                    handleUpdateSession(s, { extensionMinutes: Number(e.target.value) || 0 })
                  }
                  className="w-full h-9 px-2 rounded-lg border border-[#075B4B]/20 text-xs tabular-nums"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {(
                [
                  { id: 'auto', label: 'خودکار' },
                  { id: 'active', label: 'فعال‌سازی دستی' },
                  { id: 'paused', label: 'توقف' },
                  { id: 'closed', label: 'بستن' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleUpdateSession(s, { manualStatus: opt.id })}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                    s.manualStatus === opt.id
                      ? 'bg-[#075B4B] text-white'
                      : 'bg-[#DDEFE7]/60 text-[#075B4B] hover:bg-[#DDEFE7]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminRaffleTab({ onRefreshOverview }: { onRefreshOverview: () => void }) {
  const [summary, setSummary] = useState<any>(null);
  const [winnerCount, setWinnerCount] = useState(3);
  const [forceFinalize, setForceFinalize] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.adminRaffleSummary();
      setSummary(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات قرعه‌کشی.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleGenerate = async () => {
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminRaffleGenerate(forceFinalize);
      setNotice(
        `بلیت‌های قرعه‌کشی با موفقیت صادر شد (${toPersianDigits(res.eligibleCount)} نفر · مجموع ${toPersianDigits(res.totalTickets)} سهمیه).`,
      );
      await load();
      onRefreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'صدور بلیت‌ها ناموفق بود.');
    }
  };

  const handleDraw = async () => {
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminRaffleDraw(winnerCount);
      setNotice(`قرعه‌کشی با موفقیت انجام شد. شناسه ثبت‌شده: ${res.draw.seedHash}`);
      await load();
      onRefreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'اجرای قرعه‌کشی ناموفق بود.');
    }
  };

  if (!summary) {
    return <div className="py-10 text-center text-xs text-[#4C6B61]">در حال بارگذاری...</div>;
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'واجدین شرایط (۳۰+)', value: toPersianDigits(summary.eligibleCount) },
          { label: 'کل سهمیه‌های استخر', value: toPersianDigits(summary.totalTickets) },
          { label: 'بلیت‌های صادرشده', value: toPersianDigits(summary.generatedTicketsCount) },
          { label: 'وضعیت نهایی', value: summary.raffleFinalized ? 'نهایی شده' : 'آماده بررسی' },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl bg-white/85 border border-[#075B4B]/12 p-4">
            <div className="text-[11px] text-[#4C6B61]">{item.label}</div>
            <div className="text-xl font-bold text-[#064638] tabular-nums mt-1">{item.value}</div>
          </div>
        ))}
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-900">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Actions */}
      <div className="rounded-2xl bg-white/85 border border-[#D4AF62]/35 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#064638] flex items-center gap-2">
              <Ticket className="w-4 h-4 text-[#B48C3B]" />
              <span>مرحله اول: صدور بلیت‌های قرعه‌کشی</span>
            </h3>
            <p className="text-xs text-[#4C6B61]">
              هر شرکت‌کننده با حداقل ۳۰ پاسخ صحیح از ۴۰ پرسش، دقیقاً ۱ سهمیه قرعه‌کشی دریافت می‌کند.
            </p>
            {!summary.allSessionsClosed && !summary.raffleFinalized && (
              <label className="inline-flex items-center gap-2 text-xs text-amber-800 pt-1">
                <input
                  type="checkbox"
                  checked={forceFinalize}
                  onChange={(e) => setForceFinalize(e.target.checked)}
                  className="accent-amber-600"
                />
                <span>تأیید نهایی‌سازی مدیریتی پیش از پایان مهلت مسابقه</span>
              </label>
            )}
          </div>
          <button
            type="button"
            disabled={summary.raffleFinalized}
            onClick={handleGenerate}
            className="px-5 py-2.5 rounded-xl bg-[#075B4B] hover:bg-[#064638] disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap"
          >
            {summary.raffleFinalized ? 'سهمیه‌ها صادر شده‌اند' : 'تولید سهمیه‌های قرعه‌کشی'}
          </button>
        </div>

        <div className="border-t border-[#075B4B]/10 pt-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#064638] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#B48C3B]" />
              <span>مرحله دوم: اجرای قرعه‌کشی شفاف</span>
            </h3>
            <p className="text-xs text-[#4C6B61]">
              انتخاب تصادفی رمزنگاری‌شده با ثبت هش تصادفی‌سازی و فهرست کامل برگزیدگان
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-[#4C6B61] flex items-center gap-1.5">
              <span>تعداد برنده:</span>
              <input
                type="number"
                min={1}
                max={50}
                value={winnerCount}
                onChange={(e) => setWinnerCount(Number(e.target.value) || 1)}
                className="w-16 h-10 px-2 rounded-xl border border-[#075B4B]/20 text-center tabular-nums"
              />
            </label>
            <button
              type="button"
              disabled={!summary.raffleFinalized}
              onClick={handleDraw}
              className="px-5 py-2.5 rounded-xl bg-[#D4AF62] hover:bg-[#EAD9A6] disabled:opacity-50 text-[#064638] text-xs font-bold whitespace-nowrap"
            >
              اجرای قرعه‌کشی
            </button>
            {summary.draws?.length > 0 && (
              <button
                type="button"
                onClick={() => api.downloadAdminExport('winners-csv', 'masire-noor-winners.csv')}
                className="px-3.5 py-2.5 rounded-xl border border-[#075B4B]/20 bg-white text-[#075B4B] text-xs font-bold inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Draw History */}
      {summary.draws?.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[#064638]">نتایج قرعه‌کشی‌های ثبت‌شده</h3>
          {summary.draws.map((draw: any) => (
            <div
              key={draw.id}
              className="rounded-2xl bg-white/90 border border-[#D4AF62]/45 p-4 space-y-3"
            >
              <div className="text-xs text-[#4C6B61] flex flex-wrap gap-x-3 gap-y-1">
                <span>زمان: {formatPersianDateTime(draw.drawnAt)}</span>
                <span>·</span>
                <span>مجری: {draw.actorAdminName}</span>
                <span>·</span>
                <span className="font-mono">هش راستی‌آزمایی: {draw.seedHash}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {draw.winners.map((w: any) => (
                  <div
                    key={w.ticketNumber}
                    className="rounded-xl bg-[#DDEFE7]/55 border border-[#075B4B]/15 p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#064638]">
                        رتبه {toPersianDigits(w.rank)}: {w.fullName}
                      </div>
                      <div className="text-[#4C6B61] mt-0.5 tabular-nums">{w.maskedPhone}</div>
                    </div>
                    <div className="text-left font-mono text-[11px] text-[#075B4B] font-bold">
                      {w.ticketNumber}
                      <div className="text-[#4C6B61] font-sans">
                        {toPersianDigits(w.finalScore)} امتیاز
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
