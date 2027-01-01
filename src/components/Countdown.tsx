import { useEffect, useState } from 'react';
import { formatCountdownParts, toPersianDigits } from '../utils/contestRules.ts';

interface CountdownProps {
  targetIso: string;
  serverOffsetMs: number;
  label?: string;
  variant?: 'light' | 'dark';
}

export function Countdown({
  targetIso,
  serverOffsetMs,
  label,
  variant = 'light',
}: CountdownProps) {
  const [nowMs, setNowMs] = useState(() => Date.now() + serverOffsetMs);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now() + serverOffsetMs);
    }, 1000);
    return () => window.clearInterval(id);
  }, [serverOffsetMs]);

  const parts = formatCountdownParts(targetIso, nowMs);

  if (parts.expired) {
    return (
      <div
        className={`text-sm font-semibold ${
          variant === 'dark' ? 'text-[#EAD9A6]' : 'text-[#075B4B]'
        }`}
      >
        زمان آغاز فرا رسیده است
      </div>
    );
  }

  const pad = (n: number) => toPersianDigits(String(n).padStart(2, '0'));

  const unitBoxClass =
    variant === 'dark'
      ? 'bg-white/10 border border-[#EAD9A6]/30 text-white'
      : 'bg-[#DDEFE7]/60 border border-[#D4AF62]/35 text-[#064638]';

  const unitLabelClass =
    variant === 'dark' ? 'text-[#EAD9A6]/85' : 'text-[#396054]';

  return (
    <div className="space-y-2.5">
      {label && (
        <div
          className={`text-xs font-medium ${
            variant === 'dark' ? 'text-[#DDEFE7]/90' : 'text-[#396054]'
          }`}
        >
          {label}
        </div>
      )}
      <div className="flex items-center gap-2 sm:gap-3 justify-center sm:justify-end" dir="ltr">
        {[
          { value: pad(parts.days), label: 'روز' },
          { value: pad(parts.hours), label: 'ساعت' },
          { value: pad(parts.minutes), label: 'دقیقه' },
          { value: pad(parts.seconds), label: 'ثانیه' },
        ].map((item) => (
          <div
            key={item.label}
            className={`min-w-[54px] sm:min-w-[62px] py-2 px-2 rounded-2xl text-center ${unitBoxClass}`}
          >
            <div className="text-lg sm:text-xl font-bold tabular-nums leading-none">
              {item.value}
            </div>
            <div className={`text-[10px] mt-1 font-medium ${unitLabelClass}`}>{item.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
