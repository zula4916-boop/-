import React, { useEffect, useState } from 'react';
import { CheckCircle2, Phone, ShieldCheck, User, ArrowRight } from 'lucide-react';
import { api, setParticipantToken } from '../utils/api.ts';
import { initEitaaEnvironment } from '../utils/eitaaSdk.ts';
import { isValidIranPhone, normalizeIranPhone } from '../utils/contestRules.ts';
import type { UserPublicProfile } from '../types/contest.ts';
import { ASSETS } from '../utils/assets.ts';

interface RegisterViewProps {
  organizerName: string;
  onSuccess: (participant: UserPublicProfile) => void;
  onBack: () => void;
  onOpenRules: () => void;
}

export function RegisterView({
  organizerName,
  onSuccess,
  onBack,
  onOpenRules,
}: RegisterViewProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [eitaaInitData, setEitaaInitData] = useState('');
  const [eitaaStatus, setEitaaStatus] = useState<'checking' | 'verified' | 'fallback'>('checking');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const env = initEitaaEnvironment();
    if (env.hintFirstName) setFirstName((prev) => prev || env.hintFirstName);
    if (env.hintLastName) setLastName((prev) => prev || env.hintLastName);

    if (env.isInsideEitaa && env.initData) {
      setEitaaInitData(env.initData);
      api
        .authEitaa(env.initData)
        .then((res) => {
          if (!active) return;
          if (res.registered && res.token && res.participant) {
            setParticipantToken(res.token);
            onSuccess(res.participant);
            return;
          }
          if (res.verifiedEitaa) {
            setFirstName((prev) => prev || res.verifiedEitaa!.firstName);
            setLastName((prev) => prev || res.verifiedEitaa!.lastName);
            setEitaaStatus('verified');
          } else {
            setEitaaStatus('fallback');
          }
        })
        .catch(() => {
          if (active) setEitaaStatus('fallback');
        });
    } else {
      setEitaaStatus('fallback');
    }

    return () => {
      active = false;
    };
  }, [onSuccess]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      setError('لطفاً نام و نام خانوادگی خود را به‌صورت کامل وارد کنید.');
      return;
    }
    const normalized = normalizeIranPhone(phoneNumber);
    if (!isValidIranPhone(normalized)) {
      setError('لطفاً یک شماره موبایل معتبر ایرانی وارد کنید (مثال: ۰۹۱۲۳۴۵۶۷۸۹).');
      return;
    }
    if (!consentAccepted) {
      setError('لطفاً موافقت خود را با شرایط مسابقه و حفظ حریم خصوصی تأیید کنید.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.registerParticipant({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneNumber: normalized,
        consentAccepted: true,
        initData: eitaaStatus === 'verified' ? eitaaInitData : undefined,
      });
      setParticipantToken(res.token);
      onSuccess(res.participant);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت‌نام انجام نشد. دوباره تلاش کنید.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#075B4B] hover:text-[#064638] transition-colors"
      >
        <ArrowRight className="w-4 h-4" />
        <span>بازگشت به صفحه معرفی</span>
      </button>

      <section className="glass-panel rounded-[2rem] p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl overflow-hidden border border-[#D4AF62]/50 shrink-0 shadow-sm bg-[#064638]">
            <img
              src={ASSETS.emblem}
              alt="مسیر نور"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#064638]">ثبت‌نام در مسابقه</h1>
            <p className="text-xs sm:text-sm text-[#436459] mt-0.5">
              ورود یک‌باره برای شرکت در مسابقه «مسیر نور» — {organizerName}
            </p>
          </div>
        </div>

        {/* Eitaa Verification Status */}
        <div className="rounded-2xl border border-[#D4AF62]/30 bg-[#DDEFE7]/45 p-4 flex items-start gap-3">
          {eitaaStatus === 'verified' ? (
            <CheckCircle2 className="w-5 h-5 text-[#075B4B] shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-[#075B4B] shrink-0 mt-0.5" />
          )}
          <div className="space-y-1 text-xs leading-relaxed text-[#1F4439]">
            <div className="font-bold text-[#064638]">
              {eitaaStatus === 'checking'
                ? 'در حال بررسی نشست ایتا...'
                : eitaaStatus === 'verified'
                  ? 'حساب ایتا با موفقیت احراز هویت شد'
                  : 'ثبت‌نام مستقیم با شماره موبایل (سازگار با ایتا و مرورگر)'}
            </div>
            <p>
              {eitaaStatus === 'verified'
                ? 'امضای دیجیتال پیام‌رسان ایتا در سرور تأیید شد. لطفاً شماره تماس را برای ثبت نهایی در قرعه‌کشی وارد کنید.'
                : 'هنگام اجرا داخل پیام‌رسان ایتا، احراز هویت به‌صورت خودکار انجام می‌شود. در مرورگر نیز می‌توانید با شماره موبایل خود ثبت‌نام کنید و تمام امتیازها ذخیره خواهد شد.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-first-name" className="block text-sm font-semibold text-[#064638]">
                نام
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#638479] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reg-first-name"
                  type="text"
                  required
                  autoComplete="given-name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="مثلاً: محمد"
                  className="w-full h-12 pr-10 pl-4 rounded-xl border border-[#075B4B]/20 bg-white/90 text-[#0F2A22] placeholder:text-[#86A097] text-sm focus:outline-none focus:ring-2 focus:ring-[#075B4B] focus:border-[#075B4B]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-last-name" className="block text-sm font-semibold text-[#064638]">
                نام خانوادگی
              </label>
              <input
                id="reg-last-name"
                type="text"
                required
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="مثلاً: رضایی"
                className="w-full h-12 px-4 rounded-xl border border-[#075B4B]/20 bg-white/90 text-[#0F2A22] placeholder:text-[#86A097] text-sm focus:outline-none focus:ring-2 focus:ring-[#075B4B] focus:border-[#075B4B]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-phone" className="block text-sm font-semibold text-[#064638]">
              شماره تلفن همراه
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[#638479] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reg-phone"
                type="tel"
                dir="ltr"
                required
                autoComplete="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="09123456789"
                className="w-full h-12 pr-10 pl-4 rounded-xl border border-[#075B4B]/20 bg-white/90 text-[#0F2A22] placeholder:text-[#86A097] text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-[#075B4B] focus:border-[#075B4B]"
              />
            </div>
            <p className="text-[11px] text-[#4C6B61]">
              شماره تماس شما کاملاً محرمانه باقی می‌ماند و فقط برای مالک حساب و بخش مدیریت نمایش داده می‌شود.
            </p>
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[#075B4B]/12 bg-white/60 cursor-pointer">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 w-5 h-5 rounded accent-[#075B4B] shrink-0"
            />
            <span className="text-xs leading-relaxed text-[#2C4E43]">
              با{' '}
              <button
                type="button"
                onClick={onOpenRules}
                className="font-bold text-[#075B4B] underline underline-offset-4 hover:text-[#064638]"
              >
                قوانین و شرایط مسابقه
              </button>{' '}
              و پردازش امن اطلاعات ثبت‌نام جهت محاسبه امتیاز و قرعه‌کشی موافقت می‌کنم.
            </span>
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs sm:text-sm font-medium text-red-800"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-13 rounded-2xl bg-[#075B4B] hover:bg-[#064638] disabled:opacity-60 text-white font-bold text-sm sm:text-base shadow-lg shadow-[#075B4B]/20 transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF62]"
          >
            {submitting ? 'در حال ثبت اطلاعات...' : 'تکمیل ثبت‌نام و ورود به داشبورد'}
          </button>
        </form>
      </section>
    </div>
  );
}
