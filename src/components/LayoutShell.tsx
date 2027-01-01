import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../utils/assets.ts';

export type AppRoute =
  | 'welcome'
  | 'register'
  | 'dashboard'
  | 'session_intro'
  | 'game'
  | 'session_result'
  | 'final_result'
  | 'rules'
  | 'profile'
  | 'admin';

interface LayoutShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  organizerName: string;
  organizerSubtitle: string;
  isRegistered: boolean;
  muted: boolean;
  onToggleMute: () => void;
  children: React.ReactNode;
  hideChrome?: boolean;
}

export function LayoutShell({
  route,
  onNavigate,
  organizerName,
  organizerSubtitle,
  isRegistered,
  muted,
  onToggleMute,
  children,
  hideChrome = false,
}: LayoutShellProps) {
  return (
    <div className="min-h-screen flex flex-col islamic-lattice bg-[#F3F6F2] text-[#0F2A22]">
      {/* Soft top ambient jade glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-[#DDEFE7]/75 via-[#DDEFE7]/20 to-transparent -z-10"
      />

      {!hideChrome && (
        <header className="sticky top-0 z-30 border-b border-[#D4AF62]/25 bg-white/85 backdrop-blur-md">
          <div className="mx-auto max-w-6xl px-3 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-4">
            {/* Brand + Organizer lockup (explicitly required by prompt) */}
            <button
              type="button"
              onClick={() => onNavigate(isRegistered ? 'dashboard' : 'welcome')}
              className="flex items-center gap-2.5 sm:gap-3 text-right min-w-0 flex-1 sm:flex-initial focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B4B] rounded-xl p-1 transition-transform active:scale-[0.98]"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden border border-[#D4AF62]/60 shadow-sm shrink-0 bg-[#064638]">
                <img
                  src={ASSETS.emblem}
                  alt="نشان مسیر نور"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-[13px] sm:text-[15px] font-bold text-[#075B4B] leading-snug">
                  {organizerName}
                </div>
                <div className="text-[9.5px] sm:text-[11px] font-normal text-[#436459] leading-snug">
                  {organizerSubtitle}
                </div>
              </div>
            </button>

            {/* Primary navigation */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#2A4C41]">
              <button
                type="button"
                onClick={() => onNavigate('welcome')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  route === 'welcome'
                    ? 'border-[#D4AF62] text-[#075B4B] font-semibold'
                    : 'border-transparent hover:text-[#075B4B]'
                }`}
              >
                معرفی
              </button>
              <button
                type="button"
                onClick={() => onNavigate(isRegistered ? 'dashboard' : 'register')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  route === 'dashboard' || route === 'session_intro' || route === 'final_result'
                    ? 'border-[#D4AF62] text-[#075B4B] font-semibold'
                    : 'border-transparent hover:text-[#075B4B]'
                }`}
              >
                داشبورد مسابقه
              </button>
              <button
                type="button"
                onClick={() => onNavigate('rules')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  route === 'rules'
                    ? 'border-[#D4AF62] text-[#075B4B] font-semibold'
                    : 'border-transparent hover:text-[#075B4B]'
                }`}
              >
                قوانین
              </button>
              {isRegistered && (
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    route === 'profile'
                      ? 'border-[#D4AF62] text-[#075B4B] font-semibold'
                      : 'border-transparent hover:text-[#075B4B]'
                  }`}
                >
                  حساب کاربری
                </button>
              )}
            </nav>

            {/* Right action zone */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'فعال‌سازی صدا' : 'قطع صدا'}
                className="w-9 h-9 rounded-xl border border-[#075B4B]/15 bg-white/70 text-[#075B4B] flex items-center justify-center hover:bg-[#DDEFE7] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B4B]"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`px-3 py-2 text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B4B] ${
                  route === 'admin'
                    ? 'bg-[#075B4B] text-white border-[#075B4B]'
                    : 'bg-white/80 text-[#075B4B] border-[#D4AF62]/45 hover:bg-[#DDEFE7]/70'
                }`}
              >
                مدیریت
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full">
        {children}
      </main>

      {/* Mobile Bottom Nav (only when registered and not inside active timed quiz) */}
      {!hideChrome && route !== 'game' && (
        <nav
          aria-label="منوی اصلی موبایل"
          className="md:hidden sticky bottom-0 z-30 border-t border-[#D4AF62]/30 bg-white/92 backdrop-blur-md"
        >
          <div className="grid grid-cols-4 h-14">
            <button
              type="button"
              onClick={() => onNavigate('welcome')}
              className={`text-xs font-medium flex items-center justify-center transition-colors ${
                route === 'welcome' ? 'text-[#075B4B] font-bold bg-[#DDEFE7]/50' : 'text-[#4C6B61]'
              }`}
            >
              معرفی
            </button>
            <button
              type="button"
              onClick={() => onNavigate(isRegistered ? 'dashboard' : 'register')}
              className={`text-xs font-medium flex items-center justify-center transition-colors ${
                route === 'dashboard' || route === 'session_intro' || route === 'register'
                  ? 'text-[#075B4B] font-bold bg-[#DDEFE7]/50'
                  : 'text-[#4C6B61]'
              }`}
            >
              مسابقه
            </button>
            <button
              type="button"
              onClick={() => onNavigate('rules')}
              className={`text-xs font-medium flex items-center justify-center transition-colors ${
                route === 'rules' ? 'text-[#075B4B] font-bold bg-[#DDEFE7]/50' : 'text-[#4C6B61]'
              }`}
            >
              قوانین
            </button>
            <button
              type="button"
              onClick={() => onNavigate(isRegistered ? 'profile' : 'admin')}
              className={`text-xs font-medium flex items-center justify-center transition-colors ${
                route === 'profile' || route === 'admin'
                  ? 'text-[#075B4B] font-bold bg-[#DDEFE7]/50'
                  : 'text-[#4C6B61]'
              }`}
            >
              {isRegistered ? 'پروفایل' : 'مدیریت'}
            </button>
          </div>
        </nav>
      )}

      {/* Refined Minimalist Footer on ALL pages (required by prompt) */}
      <footer className="border-t border-[#D4AF62]/30 bg-[#064638] text-white mt-auto">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-right">
          <div>
            <div className="text-sm sm:text-base font-bold text-[#EAD9A6]">
              {organizerName}
            </div>
            <div className="text-xs text-[#DDEFE7]/85 mt-0.5 font-normal">
              {organizerSubtitle}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-[#DDEFE7]/80">
            <button
              type="button"
              onClick={() => onNavigate('rules')}
              className="hover:text-[#EAD9A6] transition-colors whitespace-nowrap"
            >
              قوانین مسابقه
            </button>
            <span aria-hidden="true" className="text-[#D4AF62]/50">·</span>
            <button
              type="button"
              onClick={() => onNavigate(isRegistered ? 'dashboard' : 'register')}
              className="hover:text-[#EAD9A6] transition-colors whitespace-nowrap"
            >
              شرکت در مسابقه
            </button>
            <span aria-hidden="true" className="text-[#D4AF62]/50">·</span>
            <span className="whitespace-nowrap">مسیر نور — ویژه عید مبعث</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
