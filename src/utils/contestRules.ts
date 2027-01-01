import type {
  CategoryMeta,
  ContestDayRecord,
  ContestSettings,
  SessionRecord,
  SessionStatus,
} from '../types/contest.ts';

export const TEHRAN_OFFSET_MINUTES = 210; // UTC+03:30 (Iran Standard Time)
export const QUESTION_DURATION_SECONDS = 25;
export const QUESTIONS_PER_SESSION = 40;
export const TOTAL_SESSIONS = 1;
export const TOTAL_DAYS = 4;
export const MAX_TOTAL_SCORE = 40;
export const RAFFLE_MIN_SCORE = 30;
export const MAX_RAFFLE_TICKETS = 1;
export const MAIN_SESSION_ID = 'main-contest';

export const CONTEST_OPEN_TIME = '01:00'; // Saturday 01:00 AM Asia/Tehran
export const CONTEST_CLOSE_TIME = '23:59'; // Tuesday 23:59 Asia/Tehran

export const SESSION_STATUS_MESSAGES: Record<SessionStatus, string> = {
  upcoming: 'مهلت شرکت در مسابقه هنوز آغاز نشده است.',
  active: 'مسابقه فعال است؛ هر کاربر فقط یک‌بار مجاز به شرکت است.',
  closed: 'مهلت شرکت در این مسابقه به پایان رسیده است.',
  paused: 'مسابقه به صورت موقت متوقف شده است.',
};

export const WEEKDAYS_FA = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه'] as const;

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'birth_childhood',
    titleFa: 'ولادت و کودکی پیامبر (ص)',
    shortFa: 'ولادت و کودکی',
    descriptionFa: 'سال عام‌الفیل، تولد مبارک، دوران رضاع و سرپرستی عبدالمطلب و ابوطالب',
    sessionIndex: 0,
  },
  {
    id: 'family_ancestry',
    titleFa: 'خاندان، نسب و بستگان',
    shortFa: 'خاندان و نسب',
    descriptionFa: 'نسب شریف، اهل بیت، پدر و مادر، حضرت خدیجه (س) و خاندان بنی‌هاشم',
    sessionIndex: 1,
  },
  {
    id: 'youth_before_prophethood',
    titleFa: 'جوانی و پیش از بعثت',
    shortFa: 'جوانی و پیش از بعثت',
    descriptionFa: 'امانت‌داری، حلف‌الفضول، سفرهای تجاری و زندگی با حضرت خدیجه (س)',
    sessionIndex: 2,
  },
  {
    id: 'revelation_mabaath',
    titleFa: 'آغاز وحی و واقعه مبعث',
    shortFa: 'وحی و مبعث',
    descriptionFa: 'غار حرا، نزول اولین آیات، دعوت آغازین و پیام رسالت در منابع شیعی',
    sessionIndex: 3,
  },
  {
    id: 'early_mission',
    titleFa: 'آغاز دعوت اسلامی در مکه',
    shortFa: 'دعوت آغازین',
    descriptionFa: 'یوم‌الدار، دعوت پنهانی و آشکار، شعب ابی‌طالب و هجرت به حبشه',
    sessionIndex: 4,
  },
  {
    id: 'companions_events',
    titleFa: 'یاران و رویدادهای مهم',
    shortFa: 'یاران و رویدادها',
    descriptionFa: 'سابقون در ایمان، حضرت امیرالمؤمنین (ع)، سلمان، ابوذر و رویدادهای تاریخ اسلام',
    sessionIndex: 5,
  },
  {
    id: 'ethics_character',
    titleFa: 'اخلاق، سیره و مهربانی پیامبر (ص)',
    shortFa: 'اخلاق و سیره',
    descriptionFa: 'احادیث معتبر اخلاقی، ساده‌زیستی، عدالت، رفتار با کودکان و کرامت انسانی',
    sessionIndex: 6,
  },
  {
    id: 'hijrah_final_years',
    titleFa: 'هجرت، جامعه اسلامی و سال‌های پایانی',
    shortFa: 'هجرت و سال‌های پایانی',
    descriptionFa: 'لیلة‌المبیت، مسجدالنبی، مباهله، غدیر خم، حجةالوداع و رحلت پیامبر (ص)',
    sessionIndex: 7,
  },
];

export const CATEGORY_MAP = new Map<string, CategoryMeta>(
  CATEGORIES.map((c) => [c.id, c]),
);

export const DIFFICULTY_LABELS_FA: Record<'easy' | 'medium' | 'challenging', string> = {
  easy: 'آسان',
  medium: 'متوسط',
  challenging: 'چالشی',
};

export const REVIEW_STATUS_LABELS_FA: Record<'approved' | 'pending' | 'draft', string> = {
  approved: 'تأیید شده',
  pending: 'در انتظار بررسی',
  draft: 'پیش‌نویس',
};

/**
 * Raffle eligibility rule:
 * Out of 40 total questions, anyone answering at least 30 correctly qualifies (1 raffle entry).
 */
export function calculateRaffleTickets(score: number): number {
  const safeScore = Math.max(0, Math.min(MAX_TOTAL_SCORE, Math.floor(Number.isFinite(score) ? score : 0)));
  return safeScore >= RAFFLE_MIN_SCORE ? 1 : 0;
}

export function isRaffleEligible(score: number): boolean {
  return calculateRaffleTickets(score) > 0;
}

export function toEnglishDigits(input: string): string {
  const persian = '۰۱۲۳۴۵۶۷۸۹';
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  return input
    .replace(/[۰-۹]/g, (ch) => String(persian.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(arabic.indexOf(ch)));
}

export function toPersianDigits(input: string | number): string {
  const persian = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(input).replace(/\d/g, (d) => persian[Number(d)]);
}

export function normalizeIranPhone(raw: string): string {
  const cleaned = toEnglishDigits(raw).replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+989') && cleaned.length === 13) {
    return '0' + cleaned.slice(3);
  }
  if (cleaned.startsWith('00989') && cleaned.length === 14) {
    return '0' + cleaned.slice(4);
  }
  if (cleaned.startsWith('989') && cleaned.length === 12) {
    return '0' + cleaned.slice(2);
  }
  if (cleaned.startsWith('9') && cleaned.length === 10) {
    return '0' + cleaned;
  }
  return cleaned;
}

export function isValidIranPhone(raw: string): boolean {
  const normalized = normalizeIranPhone(raw);
  return /^09\d{9}$/.test(normalized);
}

export function maskPhoneNumber(phone: string): string {
  const normalized = normalizeIranPhone(phone);
  if (normalized.length !== 11) return '۰۹********';
  return toPersianDigits(`${normalized.slice(0, 4)}***${normalized.slice(7)}`);
}

export function tehranDateTimeToIso(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0, 0) - TEHRAN_OFFSET_MINUTES * 60_000;
  return new Date(utcMs).toISOString();
}

export function addDaysToIsoDate(dateStr: string, daysToAdd: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysToAdd));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getIranWeekdayIndex(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
  return (jsDay + 1) % 7; // 0=Sat, 1=Sun, ..., 6=Fri
}

/**
 * Returns the Saturday starting the current or upcoming contest window.
 * If today is Saturday (0), Sunday (1), Monday (2), or Tuesday (3), returns the current week's Saturday
 * so the contest window is immediately active when participants visit on any of those days.
 */
export function getActiveOrUpcomingSaturday(dateStr: string): string {
  const idx = getIranWeekdayIndex(dateStr);
  if (idx >= 0 && idx <= 3) {
    return addDaysToIsoDate(dateStr, -idx);
  }
  return addDaysToIsoDate(dateStr, 7 - idx);
}

export function ensureSaturdayDate(dateStr: string): string {
  const idx = getIranWeekdayIndex(dateStr);
  if (idx === 0) return dateStr;
  return addDaysToIsoDate(dateStr, 7 - idx);
}

export function formatPersianDate(dateStr: string): string {
  try {
    const iso = tehranDateTimeToIso(dateStr, '12:00');
    const formatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      timeZone: 'Asia/Tehran',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return formatter.format(new Date(iso));
  } catch {
    return toPersianDigits(dateStr);
  }
}

export function formatPersianDateTime(iso: string): string {
  try {
    const formatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      timeZone: 'Asia/Tehran',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
    return formatter.format(new Date(iso));
  } catch {
    return toPersianDigits(iso);
  }
}

export function buildContestDays(startDate: string): ContestDayRecord[] {
  const dayThemes = [
    'آغاز نور: ولادت و ریشه‌های رسالت',
    'راه امانت: جوانی تا طلیعه وحی',
    'صبر و ایمان: دعوت نخستین و یاران صادق',
    'اخلاق نبوی: هجرت، غدیر و میراث مهربانی',
  ];

  return WEEKDAYS_FA.map((weekdayFa, i) => ({
    id: `day-${i + 1}`,
    dayNumber: i + 1,
    weekdayFa,
    date: addDaysToIsoDate(startDate, i),
    titleFa: `روز ${toPersianDigits(i + 1)} — ${weekdayFa}`,
    themeFa: dayThemes[i],
  }));
}

/**
 * Builds the single continuous contest session spanning Saturday 01:00 AM
 * through Tuesday 23:59 PM (Asia/Tehran). Every participant answers all 40 questions ONCE.
 */
export function buildMainContestSession(
  startDate: string,
  openTime = CONTEST_OPEN_TIME,
  closeTime = CONTEST_CLOSE_TIME,
  existingSession?: SessionRecord,
): SessionRecord {
  const endDate = addDaysToIsoDate(startDate, 3); // Tuesday
  const nowIso = new Date().toISOString();
  const effectiveOpen = existingSession?.openTime ?? openTime;
  const effectiveClose = existingSession?.closeTime ?? closeTime;
  const extensionMinutes = existingSession?.extensionMinutes ?? 0;

  const opensAtIso = tehranDateTimeToIso(startDate, effectiveOpen);
  const baseCloseMs = new Date(tehranDateTimeToIso(endDate, effectiveClose)).getTime();
  const closesAtIso = new Date(baseCloseMs + extensionMinutes * 60_000).toISOString();

  return {
    id: MAIN_SESSION_ID,
    dayId: 'day-1',
    dayNumber: 4,
    sessionIndex: 0,
    slot: 'morning',
    titleFa: 'مسابقه جامع مسیر نور (۴۰ پرسش)',
    weekdayFa: 'سه‌شنبه',
    date: endDate,
    openTime: effectiveOpen,
    closeTime: effectiveClose,
    extensionMinutes,
    opensAtIso,
    closesAtIso,
    manualStatus: existingSession?.manualStatus ?? 'auto',
    questionIds: existingSession?.questionIds ?? [],
    updatedAt: existingSession?.updatedAt ?? nowIso,
  };
}

export function computeSessionStatus(
  session: SessionRecord,
  serverNowMs: number,
  emergencyPause: boolean,
): SessionStatus {
  if (emergencyPause || session.manualStatus === 'paused') {
    return 'paused';
  }
  if (session.manualStatus === 'active') {
    return 'active';
  }
  if (session.manualStatus === 'closed') {
    return 'closed';
  }

  const opensMs = new Date(session.opensAtIso).getTime();
  const closesMs = new Date(session.closesAtIso).getTime();

  if (serverNowMs < opensMs) {
    return 'upcoming';
  }
  if (serverNowMs <= closesMs) {
    return 'active';
  }
  return 'closed';
}

export function getSessionStatusMessage(status: SessionStatus): string {
  return SESSION_STATUS_MESSAGES[status];
}

export function calculateRemainingSeconds(expiresAtIso: string | null, serverNowMs: number): number {
  if (!expiresAtIso) return 0;
  const diff = new Date(expiresAtIso).getTime() - serverNowMs;
  if (diff <= 0) return 0;
  return Math.ceil(diff / 1000);
}

export function formatCountdownParts(targetIso: string, nowMs: number): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
} {
  const diff = Math.max(0, new Date(targetIso).getTime() - nowMs);
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, expired: false };
}

export function hashStringToSeed(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

export function createSeededRng(seedStr: string): () => number {
  let a = hashStringToSeed(seedStr);
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithSeed<T>(items: T[], seedStr: string): T[] {
  const copy = [...items];
  const rand = createSeededRng(seedStr);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createDefaultSettings(startDate: string): ContestSettings {
  const endDate = addDaysToIsoDate(startDate, 3);
  return {
    id: 'mabaath-main-contest',
    title: 'مسیر نور',
    subtitle: 'مسابقه بزرگ دانستنی‌های مبعث و سیره پیامبر اکرم (ص)',
    mainMessage: 'همراهی با زندگی و بعثت پیامبر مهربانی بر اساس احادیث و منابع معتبر شیعی',
    organizerName: 'موقوفه حاج محمود حوریه',
    organizerSubtitle: 'برگزارکننده برنامه‌های دینی، فرهنگی و اجتماعی',
    startDate,
    endDate,
    openTime: CONTEST_OPEN_TIME,
    closeTime: CONTEST_CLOSE_TIME,
    opensAtIso: tehranDateTimeToIso(startDate, CONTEST_OPEN_TIME),
    closesAtIso: tehranDateTimeToIso(endDate, CONTEST_CLOSE_TIME),
    extensionMinutes: 0,
    timezone: 'Asia/Tehran',
    questionDurationSeconds: QUESTION_DURATION_SECONDS,
    questionsPerSession: QUESTIONS_PER_SESSION,
    maxScore: MAX_TOTAL_SCORE,
    raffleMinScore: RAFFLE_MIN_SCORE,
    maxRaffleTickets: MAX_RAFFLE_TICKETS,
    emergencyPause: false,
    defaultSessionCloseMinutes: null,
    contactInfo: 'پشتیبانی مسابقه: واحد فرهنگی موقوفه حاج محمود حوریه (در پیام‌رسان ایتا)',
    rulesText: [
      'هر حساب کاربری (شماره موبایل یا شناسه ایتا) فقط یک‌بار مجاز به شرکت در مسابقه است و امکان شرکت مجدد وجود ندارد.',
      'مسابقه شامل ۴۰ پرسش چهارگزینه‌ای از سیره، ولادت، بعثت و احادیث معتبر پیامبر اکرم (ص) است که بر پایه منابع معتبر شیعی طراحی شده‌اند.',
      'زمان پاسخ‌گویی به هر پرسش دقیقاً ۲۵ ثانیه بر اساس زمان رسمی سرور است. تازه‌سازی صفحه یا بستن مرورگر موجب ریست شدن زمان نمی‌شود.',
      'هر پاسخ صحیح ۱ امتیاز دارد و پاسخ نادرست یا بی‌پاسخ امتیاز منفی ندارد.',
      'شرکت‌کنندگانی که حداقل به ۳۰ پرسش از ۴۰ پرسش پاسخ صحیح دهند، به صورت خودکار وارد قرعه‌کشی خواهند شد.',
      'مهلت شرکت در مسابقه تا پایان سه‌شنبه ساعت ۲۳:۵۹ به وقت تهران است.',
      'اطلاعات تماس و شماره تلفن شرکت‌کنندگان کاملاً محرمانه نگهداری شده و صرفاً برای احراز هویت و اطلاع‌رسانی به برگزیدگان استفاده می‌شود.',
    ],
    feedbackFormUrl: '',
    accentTheme: 'jade-gold',
    raffleFinalized: false,
    raffleFinalizedAt: null,
  };
}
