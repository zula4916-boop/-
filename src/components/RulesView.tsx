import { ArrowRight, BookOpen, ShieldCheck, ExternalLink } from 'lucide-react';
import type { ContestSettings } from '../types/contest.ts';
import { toPersianDigits } from '../utils/contestRules.ts';

interface RulesViewProps {
  settings: ContestSettings;
  onBack: () => void;
  onEnterContest: () => void;
}

export function RulesView({ settings, onBack, onEnterContest }: RulesViewProps) {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#075B4B] hover:text-[#064638]"
      >
        <ArrowRight className="w-4 h-4" />
        <span>بازگشت</span>
      </button>

      <section className="glass-panel rounded-[2rem] p-6 sm:p-10 space-y-8">
        <div className="flex items-start gap-4 border-b border-[#D4AF62]/30 pb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#DDEFE7] text-[#075B4B] flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#064638]">
              قوانین و ضوابط مسابقه «{settings.title}»
            </h1>
            <p className="text-sm text-[#436459] mt-1">{settings.subtitle}</p>
          </div>
        </div>

        <ol className="space-y-4">
          {settings.rulesText.map((rule, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3.5 rounded-2xl bg-white/75 border border-[#075B4B]/10 p-4"
            >
              <span className="w-7 h-7 rounded-lg bg-[#075B4B] text-[#EAD9A6] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                {toPersianDigits(idx + 1)}
              </span>
              <p className="text-sm leading-relaxed text-[#1A3B31]">{rule}</p>
            </li>
          ))}
        </ol>

        <div className="rounded-2xl bg-[#DDEFE7]/55 border border-[#D4AF62]/35 p-5 space-y-2 text-sm text-[#1A3B31]">
          <div className="flex items-center gap-2 font-bold text-[#064638]">
            <ShieldCheck className="w-5 h-5 text-[#075B4B]" />
            <span>حفظ حریم خصوصی و عدالت مسابقه</span>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed">
            برگزارکننده: <strong>{settings.organizerName}</strong> ({settings.organizerSubtitle}).
            پاسخ‌های صحیح تا پیش از ثبت نهایی توسط سرور فاش نمی‌شوند و امتیازدهی به صورت کاملاً
            شفاف و قابل ممیزی انجام می‌پذیرد.
          </p>
          {settings.contactInfo && (
            <p className="text-xs text-[#436459] pt-1">{settings.contactInfo}</p>
          )}
          {settings.feedbackFormUrl && (
            <a
              href={settings.feedbackFormUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#075B4B] underline underline-offset-4 pt-2"
            >
              <span>شرکت در نظرسنجی اختیاری مسابقه</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={onEnterContest}
          className="w-full h-12 rounded-2xl bg-[#075B4B] hover:bg-[#064638] text-white font-bold text-sm transition-colors"
        >
          ورود به مسابقه
        </button>
      </section>
    </div>
  );
}
