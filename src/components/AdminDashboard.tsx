import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Download,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { api, getAdminToken, setAdminToken } from '../utils/api.ts';
import { formatPersianDateTime, toPersianDigits } from '../utils/contestRules.ts';
import { AdminQuestionsTab } from './admin/AdminQuestionsTab.tsx';
import { AdminRaffleTab, AdminScheduleTab } from './admin/AdminRaffleAndSchedule.tsx';

type AdminTab =
  | 'overview'
  | 'participants'
  | 'questions'
  | 'schedule'
  | 'scores'
  | 'raffle'
  | 'settings';

interface AdminDashboardProps {
  onBack: () => void;
  onSettingsUpdated: () => void;
}

export function AdminDashboard({ onBack, onSettingsUpdated }: AdminDashboardProps) {
  const [authStatus, setAuthStatus] = useState<'loading' | 'setup' | 'login' | 'authed'>('loading');
  const [password, setPassword] = useState('');
  const [setupName, setSetupName] = useState('مدیر فرهنگی موقوفه');
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>('overview');

  const [overview, setOverview] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [participantSearch, setParticipantSearch] = useState('');
  const [scoresData, setScoresData] = useState<{ scores: any[]; recentLedger: any[] }>({
    scores: [],
    recentLedger: [],
  });
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Correction modal state
  const [correctUserId, setCorrectUserId] = useState('');
  const [correctDelta, setCorrectDelta] = useState(1);
  const [correctReason, setCorrectReason] = useState('');
  const [scoreNotice, setScoreNotice] = useState<string | null>(null);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState({
    title: '',
    subtitle: '',
    mainMessage: '',
    contactInfo: '',
    feedbackFormUrl: '',
    rulesRaw: '',
  });
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const res = await api.adminOverview();
      setOverview(res);
      setSettingsForm({
        title: res.settings.title ?? '',
        subtitle: res.settings.subtitle ?? '',
        mainMessage: res.settings.mainMessage ?? '',
        contactInfo: res.settings.contactInfo ?? '',
        feedbackFormUrl: res.settings.feedbackFormUrl ?? '',
        rulesRaw: (res.settings.rulesText ?? []).join('\n'),
      });
    } catch {
      // Token may have expired
      setAdminToken(null);
      setAuthStatus('login');
    }
  }, []);

  useEffect(() => {
    if (getAdminToken()) {
      setAuthStatus('authed');
      loadOverview();
      return;
    }
    api
      .adminAuthStatus()
      .then((res) => {
        setAuthStatus(res.requiresSetup ? 'setup' : 'login');
      })
      .catch(() => {
        setAuthStatus('login');
      });
  }, [loadOverview]);

  useEffect(() => {
    if (authStatus !== 'authed') return;
    if (tab === 'participants') {
      api.adminParticipants(participantSearch).then((res) => setParticipants(res.participants ?? []));
    } else if (tab === 'scores') {
      api.adminScores().then((res) => setScoresData(res));
      api.adminAuditLogs().then((res) => setAuditLogs(res.logs ?? []));
    }
  }, [authStatus, participantSearch, tab]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await api.adminClaim(setupName, password);
      setAdminToken(res.token);
      setPassword('');
      setAuthStatus('authed');
      await loadOverview();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'راه‌اندازی مدیریت انجام نشد.');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await api.adminLogin(password);
      setAdminToken(res.token);
      setPassword('');
      setAuthStatus('authed');
      await loadOverview();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'رمز عبور نادرست است.');
    }
  };

  const handleLogout = async () => {
    await api.adminLogout().catch(() => {});
    setAdminToken(null);
    setAuthStatus('login');
  };

  if (authStatus === 'loading') {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-[#436459]">
        در حال بررسی دسترسی مدیریت...
      </div>
    );
  }

  if (authStatus === 'setup' || authStatus === 'login') {
    return (
      <div className="mx-auto max-w-md px-4 py-10 sm:py-16 space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#075B4B]"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت به مسابقه</span>
        </button>

        <section className="glass-panel rounded-[2rem] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#075B4B] text-[#EAD9A6] flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#064638]">
                {authStatus === 'setup' ? 'راه‌اندازی اولیه حساب مدیریت' : 'ورود به پنل مدیریت'}
              </h1>
              <p className="text-xs text-[#4C6B61] mt-0.5">
                موقوفه حاج محمود حوریه — کنترل کامل مسابقه مسیر نور
              </p>
            </div>
          </div>

          {authStatus === 'setup' && (
            <div className="rounded-xl bg-[#DDEFE7]/60 border border-[#D4AF62]/35 p-3.5 text-xs text-[#1F4439] leading-relaxed">
              هنوز رمز عبوری برای بخش مدیریت تعیین نشده است. یک رمز عبور امن (حداقل ۸ نویسه)
              تعریف کنید تا حساب مدیریت به‌صورت یک‌باره قفل و محافظت شود.
            </div>
          )}

          <form onSubmit={authStatus === 'setup' ? handleSetup : handleLogin} className="space-y-4">
            {authStatus === 'setup' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-[#064638]">نام مدیر</span>
                <input
                  type="text"
                  required
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#075B4B]/20 bg-white/90 text-sm"
                />
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[#064638]">رمز عبور مدیریت</span>
              <input
                type="password"
                required
                minLength={authStatus === 'setup' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="رمز عبور..."
                className="w-full h-11 px-3.5 rounded-xl border border-[#075B4B]/20 bg-white/90 text-sm"
              />
            </label>

            {authError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
                {authError}
              </div>
            )}

            <button
              type="submit"
              className="w-full h-12 rounded-2xl bg-[#075B4B] hover:bg-[#064638] text-white font-bold text-sm"
            >
              {authStatus === 'setup' ? 'ثبت رمز عبور و ورود به مدیریت' : 'ورود به پنل مدیریت'}
            </button>
          </form>
        </section>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: 'نمای کلی' },
    { id: 'participants', label: 'شرکت‌کنندگان' },
    { id: 'questions', label: 'بانک ۱۲۰ پرسش' },
    { id: 'schedule', label: 'زمان‌بندی' },
    { id: 'scores', label: 'امتیاز و ممیزی' },
    { id: 'raffle', label: 'قرعه‌کشی' },
    { id: 'settings', label: 'تنظیمات و خروجی‌ها' },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-[#B48C3B] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            <span>پنل مدیریت امن — مسیر نور</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#064638] mt-0.5">مدیریت جامع مسابقه مبعث</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl border border-[#075B4B]/20 bg-white/80 text-[#075B4B] text-xs font-semibold"
          >
            مشاهده سایت
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3.5 py-2 rounded-xl border border-red-200 bg-white/80 text-red-700 text-xs font-semibold inline-flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            خروج
          </button>
        </div>
      </div>

      {/* Segmented Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              tab === t.id
                ? 'bg-[#075B4B] text-white shadow-sm'
                : 'bg-white/75 border border-[#075B4B]/12 text-[#2A4C41] hover:bg-[#DDEFE7]/60'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <section className="glass-panel rounded-[2rem] p-5 sm:p-7">
        {/* OVERVIEW */}
        {tab === 'overview' && overview && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[
                { label: 'کل ثبت‌نامی‌ها', value: toPersianDigits(overview.metrics.totalRegisteredUsers) },
                { label: 'آزمون تکمیل‌شده', value: toPersianDigits(overview.metrics.completedSessionsTotal) },
                { label: 'فعال امروز', value: toPersianDigits(overview.metrics.activeTodayUsers) },
                { label: 'واجدین قرعه‌کشی (۳۰+)', value: toPersianDigits(overview.metrics.eligibleUsersCount) },
                { label: 'مجموع امتیازات', value: toPersianDigits(overview.metrics.totalAccumulatedScore) },
                { label: 'پرسش‌های فعال / ذخیره', value: `${toPersianDigits(overview.metrics.activeQuestions)} / ${toPersianDigits(overview.metrics.reserveQuestions)}` },
                { label: 'تأییدشده / در انتظار', value: `${toPersianDigits(overview.metrics.approvedQuestions)} / ${toPersianDigits(overview.metrics.pendingQuestions)}` },
                { label: 'قرعه‌کشی‌های انجام‌شده', value: toPersianDigits(overview.metrics.raffleDrawsCount) },
              ].map((m) => (
                <div key={m.label} className="rounded-2xl bg-white/85 border border-[#075B4B]/12 p-4">
                  <div className="text-[11px] text-[#4C6B61]">{m.label}</div>
                  <div className="text-2xl font-extrabold text-[#064638] tabular-nums mt-1">
                    {m.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-[#DDEFE7]/45 border border-[#D4AF62]/30 p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#064638]">خروجی‌های سریع و گزارش‌گیری</h2>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => api.downloadAdminExport('participants-csv', 'masire-noor-participants.csv')}
                  className="px-4 py-2 rounded-xl bg-white border border-[#075B4B]/20 text-[#075B4B] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  خروجی Excel / CSV شرکت‌کنندگان
                </button>
                <button
                  type="button"
                  onClick={() => api.downloadAdminExport('report-doc', 'masire-noor-report.html')}
                  className="px-4 py-2 rounded-xl bg-white border border-[#075B4B]/20 text-[#075B4B] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <FileText className="w-4 h-4" />
                  گزارش چاپی / Google Docs
                </button>
                <button
                  type="button"
                  onClick={() => api.downloadAdminExport('backup-json', 'masire-noor-backup.json')}
                  className="px-4 py-2 rounded-xl bg-white border border-[#075B4B]/20 text-[#075B4B] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <HardDrive className="w-4 h-4" />
                  پشتیبان کامل JSON (آپلود در Drive)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PARTICIPANTS */}
        {tab === 'participants' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-[#6B857C] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={participantSearch}
                  onChange={(e) => setParticipantSearch(e.target.value)}
                  placeholder="جستجو با نام، موبایل یا شناسه ایتا..."
                  className="w-full h-10 pr-9 pl-3 rounded-xl border border-[#075B4B]/20 bg-white/90 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => api.downloadAdminExport('participants-csv', 'masire-noor-participants.csv')}
                className="px-4 py-2 rounded-xl bg-[#075B4B] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                دانلود Excel / CSV
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#075B4B]/12 bg-white/85">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-[#DDEFE7]/70 text-[#064638]">
                  <tr>
                    <th className="py-3 px-4 text-right font-bold">نام و نام خانوادگی</th>
                    <th className="py-3 px-4 text-right font-bold">شماره تماس</th>
                    <th className="py-3 px-4 text-center font-bold">وضعیت</th>
                    <th className="py-3 px-4 text-center font-bold">امتیاز (از ۴۰)</th>
                    <th className="py-3 px-4 text-center font-bold">قرعه‌کشی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#075B4B]/8">
                  {participants.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#4C6B61]">
                        هنوز شرکت‌کننده‌ای ثبت‌نام نکرده است.
                      </td>
                    </tr>
                  ) : (
                    participants.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-semibold text-[#064638] whitespace-nowrap">
                          {p.fullName}
                        </td>
                        <td className="py-3 px-4 tabular-nums" dir="ltr">
                          {p.phoneNumber}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {p.hasCompletedContest ? 'تکمیل‌شده' : p.hasParticipated ? 'در حال انجام' : 'شروع نشده'}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-[#075B4B] tabular-nums">
                          {toPersianDigits(p.cumulativeScore)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {p.raffleEligible ? 'واجد شرایط' : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* QUESTIONS */}
        {tab === 'questions' && (
          <AdminQuestionsTab sessions={overview?.sessions ?? []} onRefreshOverview={loadOverview} />
        )}

        {/* SCHEDULE */}
        {tab === 'schedule' && <AdminScheduleTab onRefreshOverview={loadOverview} />}

        {/* SCORES & AUDIT */}
        {tab === 'scores' && (
          <div className="space-y-6">
            <div className="rounded-2xl bg-white/85 border border-[#075B4B]/12 p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#064638]">ثبت اصلاح مستند امتیاز (با ثبت در دفتر ممیزی)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                <select
                  value={correctUserId}
                  onChange={(e) => setCorrectUserId(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-[#075B4B]/20"
                >
                  <option value="">انتخاب شرکت‌کننده...</option>
                  {scoresData.scores.map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.fullName} ({toPersianDigits(s.cumulativeScore)})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={-10}
                  max={10}
                  value={correctDelta}
                  onChange={(e) => setCorrectDelta(Number(e.target.value))}
                  className="h-10 px-3 rounded-xl border border-[#075B4B]/20 tabular-nums"
                  placeholder="تغییر (+1 یا -1)"
                />
                <input
                  type="text"
                  value={correctReason}
                  onChange={(e) => setCorrectReason(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-[#075B4B]/20"
                  placeholder="دلیل مستند اصلاح..."
                />
                <button
                  type="button"
                  disabled={!correctUserId || correctReason.trim().length < 5}
                  onClick={async () => {
                    await api.adminCorrectScore({
                      userId: correctUserId,
                      delta: correctDelta,
                      reason: correctReason,
                    });
                    setScoreNotice('اصلاح امتیاز در دفتر کل و گزارش ممیزی ثبت شد.');
                    setCorrectReason('');
                    api.adminScores().then(setScoresData);
                    api.adminAuditLogs().then((r) => setAuditLogs(r.logs ?? []));
                    loadOverview();
                  }}
                  className="h-10 rounded-xl bg-[#075B4B] disabled:opacity-50 text-white font-bold"
                >
                  ثبت در دفتر کل
                </button>
              </div>
              {scoreNotice && <div className="text-xs text-emerald-700 font-medium">{scoreNotice}</div>}
            </div>

            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-[#064638]">تاریخچه ممیزی مدیران</h3>
              <div className="max-h-72 overflow-y-auto space-y-2">
                {auditLogs.length === 0 ? (
                  <div className="text-xs text-[#4C6B61]">هنوز رویداد مدیریتی ثبت نشده است.</div>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl bg-white/80 border border-[#075B4B]/10 p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                    >
                      <div>
                        <span className="font-bold text-[#064638]">{log.adminName}: </span>
                        <span>{log.details}</span>
                      </div>
                      <span className="text-[11px] text-[#6B857C] whitespace-nowrap">
                        {formatPersianDateTime(log.createdAt)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* RAFFLE */}
        {tab === 'raffle' && <AdminRaffleTab onRefreshOverview={loadOverview} />}

        {/* SETTINGS & WORKSPACE EXPORTS */}
        {tab === 'settings' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1.5">
                <span className="font-bold text-[#064638]">عنوان مسابقه</span>
                <input
                  type="text"
                  value={settingsForm.title}
                  onChange={(e) => setSettingsForm({ ...settingsForm, title: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#075B4B]/20 bg-white"
                />
              </label>
              <label className="space-y-1.5">
                <span className="font-bold text-[#064638]">زیرعنوان</span>
                <input
                  type="text"
                  value={settingsForm.subtitle}
                  onChange={(e) => setSettingsForm({ ...settingsForm, subtitle: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#075B4B]/20 bg-white"
                />
              </label>
              <label className="space-y-1.5 sm:col-span-2">
                <span className="font-bold text-[#064638]">پیام اصلی</span>
                <input
                  type="text"
                  value={settingsForm.mainMessage}
                  onChange={(e) => setSettingsForm({ ...settingsForm, mainMessage: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#075B4B]/20 bg-white"
                />
              </label>
              <label className="space-y-1.5">
                <span className="font-bold text-[#064638]">اطلاعات تماس / پشتیبانی</span>
                <input
                  type="text"
                  value={settingsForm.contactInfo}
                  onChange={(e) => setSettingsForm({ ...settingsForm, contactInfo: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#075B4B]/20 bg-white"
                />
              </label>
              <label className="space-y-1.5">
                <span className="font-bold text-[#064638]">لینک فرم نظرسنجی (Google Forms اختیاری)</span>
                <input
                  type="url"
                  dir="ltr"
                  value={settingsForm.feedbackFormUrl}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, feedbackFormUrl: e.target.value })
                  }
                  placeholder="https://docs.google.com/forms/..."
                  className="w-full h-10 px-3 rounded-xl border border-[#075B4B]/20 bg-white"
                />
              </label>
              <label className="space-y-1.5 sm:col-span-2">
                <span className="font-bold text-[#064638]">قوانین مسابقه (هر بند در یک خط)</span>
                <textarea
                  rows={5}
                  value={settingsForm.rulesRaw}
                  onChange={(e) => setSettingsForm({ ...settingsForm, rulesRaw: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#075B4B]/20 bg-white leading-relaxed"
                />
              </label>
            </div>

            {settingsNotice && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-900">
                {settingsNotice}
              </div>
            )}

            <button
              type="button"
              onClick={async () => {
                await api.adminUpdateSettings({
                  title: settingsForm.title,
                  subtitle: settingsForm.subtitle,
                  mainMessage: settingsForm.mainMessage,
                  contactInfo: settingsForm.contactInfo,
                  feedbackFormUrl: settingsForm.feedbackFormUrl,
                  rulesText: settingsForm.rulesRaw
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean),
                });
                setSettingsNotice('تنظیمات عمومی با موفقیت ذخیره شد.');
                onSettingsUpdated();
                loadOverview();
              }}
              className="px-6 py-2.5 rounded-xl bg-[#075B4B] hover:bg-[#064638] text-white text-xs font-bold"
            >
              ذخیره تنظیمات
            </button>

            {/* Google Workspace Integration Ready Card */}
            <div className="rounded-2xl border border-[#D4AF62]/35 bg-[#DDEFE7]/40 p-5 space-y-2 text-xs text-[#23473C] leading-relaxed">
              <div className="font-bold text-[#064638]">
                اتصال گزارش‌گیری Google Sheets، Drive، Docs و Forms
              </div>
              <p>
                هسته اصلی مسابقه مستقل از سرویس‌های گوگل اجرا می‌شود تا در محیط سرور ایران
                (پارس‌پک) نیز بدون وابستگی فعال بماند. تمامی خروجی‌های سازگار با Google Sheets
                (CSV UTF-8)، Google Docs (HTML رسمی) و پشتیبان Google Drive (JSON) از بخش نمای کلی
                قابل دریافت هستند و لینک Google Forms برای نظرسنجی در فرم بالا قابل تنظیم است.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
