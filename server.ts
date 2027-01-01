import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  ActiveAttemptState,
  AttemptRecord,
  DashboardPayload,
  PublicQuestion,
  QuestionCategory,
  QuestionRecord,
  RaffleWinnerRecord,
  SessionRecord,
  SessionView,
  SubmitAnswerResponse,
} from './src/types/contest.ts';
import {
  CATEGORY_MAP,
  CONTEST_CLOSE_TIME,
  CONTEST_OPEN_TIME,
  MAIN_SESSION_ID,
  addDaysToIsoDate,
  buildContestDays,
  buildMainContestSession,
  calculateRaffleTickets,
  calculateRemainingSeconds,
  computeSessionStatus,
  ensureSaturdayDate,
  getSessionStatusMessage,
  isValidIranPhone,
  maskPhoneNumber,
  normalizeIranPhone,
  shuffleWithSeed,
  tehranDateTimeToIso,
  toPersianDigits,
} from './src/utils/contestRules.ts';
import { verifyEitaaInitData } from './server/eitaaAuth.ts';
import {
  appendAuditLog,
  computeUserScoreBreakdown,
  createUuid,
  hashPassword,
  loadDatabase,
  readDbSnapshot,
  verifyPassword,
  withDbTransaction,
  type ContestDatabase,
} from './server/store.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// In-memory opaque session maps (safe bearer tokens; never stored in localStorage)
interface TokenSession {
  token: string;
  userId?: string;
  adminId?: string;
  adminName?: string;
  role?: 'super_admin' | 'editor';
  expiresAt: number;
}

const participantSessions = new Map<string, TokenSession>();
const adminSessions = new Map<string, TokenSession>();
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

// Lightweight per-IP rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

function issueToken(map: Map<string, TokenSession>, payload: Omit<TokenSession, 'token' | 'expiresAt'>): string {
  const token = crypto.randomBytes(32).toString('hex');
  map.set(token, {
    ...payload,
    token,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  });
  return token;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

interface AuthedRequest extends Request {
  participantId?: string;
  adminSession?: TokenSession;
}

function requireParticipant(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'لطفاً ابتدا وارد حساب کاربری خود شوید.' });
    return;
  }
  const session = participantSessions.get(token);
  if (!session || !session.userId || Date.now() > session.expiresAt) {
    res.status(401).json({ error: 'نشست کاربری شما منقضی شده است. لطفاً دوباره وارد شوید.' });
    return;
  }
  req.participantId = session.userId;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'دسترسی نیازمند ورود مدیر است.' });
    return;
  }
  const session = adminSessions.get(token);
  if (!session || !session.adminId || Date.now() > session.expiresAt) {
    res.status(401).json({ error: 'نشست مدیریت منقضی شده است.' });
    return;
  }
  req.adminSession = session;
  next();
}

function buildSessionView(
  db: ContestDatabase,
  session: SessionRecord,
  serverNowMs: number,
  userId?: string,
): SessionView {
  const computedStatus = computeSessionStatus(session, serverNowMs, db.settings.emergencyPause);
  let participation: SessionView['participation'] = null;
  if (userId) {
    const p = db.participations.find((x) => x.userId === userId && x.sessionId === session.id);
    if (p) {
      const attempt = db.attempts.find((a) => a.id === p.attemptId);
      participation = {
        completed: p.completedAt !== null,
        startedAt: p.startedAt,
        completedAt: p.completedAt,
        score: p.score,
        correctCount: p.correctCount,
        incorrectCount: p.incorrectCount,
        unansweredCount: p.unansweredCount,
        answeredCount: attempt ? attempt.answers.length : 0,
      };
    }
  }
  return {
    ...session,
    computedStatus,
    statusMessageFa: getSessionStatusMessage(computedStatus),
    participation,
  };
}

function buildPublicQuestion(
  question: QuestionRecord,
  orderIndex: number,
  optionOrder: string[],
): PublicQuestion {
  const categoryMeta = CATEGORY_MAP.get(question.category);
  const optionMap = new Map(question.options.map((o) => [o.id, o]));
  const orderedOptions = optionOrder
    .map((id) => optionMap.get(id))
    .filter((o): o is { id: string; text: string } => Boolean(o));

  return {
    id: question.id,
    orderIndex,
    category: question.category,
    categoryTitleFa: categoryMeta?.titleFa ?? question.category,
    difficulty: question.difficulty,
    text: question.text,
    options: orderedOptions.length === 4 ? orderedOptions : question.options,
  };
}

/**
 * Advances an attempt forward if the current question timer expired on the server.
 * Guarantees refreshing or closing the browser cannot reset or extend time.
 */
function reconcileExpiredQuestions(
  db: ContestDatabase,
  attempt: AttemptRecord,
  serverNowMs: number,
): boolean {
  if (attempt.status === 'completed') return false;
  let mutated = false;
  const durationMs = db.settings.questionDurationSeconds * 1000;

  while (attempt.status === 'in_progress' && attempt.currentIndex < attempt.questionOrder.length) {
    if (!attempt.currentQuestionExpiresAt) {
      attempt.currentQuestionStartedAt = new Date(serverNowMs).toISOString();
      attempt.currentQuestionExpiresAt = new Date(serverNowMs + durationMs).toISOString();
      mutated = true;
      break;
    }

    const expiresMs = new Date(attempt.currentQuestionExpiresAt).getTime();
    if (serverNowMs <= expiresMs) {
      break;
    }

    // Current question timed out -> mark unanswered (0 points)
    const qId = attempt.questionOrder[attempt.currentIndex];
    const question = db.questions.find((q) => q.id === qId);
    const alreadyAnswered = attempt.answers.some((a) => a.questionId === qId);
    if (!alreadyAnswered && question) {
      attempt.answers.push({
        questionId: qId,
        selectedOptionId: null,
        optionOrder: attempt.optionOrders[qId] ?? question.options.map((o) => o.id),
        correctOptionId: question.correctOptionId,
        isCorrect: false,
        isUnanswered: true,
        pointsAwarded: 0,
        startedAt: attempt.currentQuestionStartedAt ?? new Date(expiresMs - durationMs).toISOString(),
        expiresAt: attempt.currentQuestionExpiresAt,
        submittedAt: null,
      });
      attempt.unansweredCount += 1;
    }

    attempt.currentIndex += 1;
    mutated = true;

    if (attempt.currentIndex >= attempt.questionOrder.length) {
      attempt.status = 'completed';
      attempt.completedAt = new Date(expiresMs).toISOString();
      attempt.currentQuestionStartedAt = null;
      attempt.currentQuestionExpiresAt = null;
    } else {
      const nextStartMs = expiresMs;
      attempt.currentQuestionStartedAt = new Date(nextStartMs).toISOString();
      attempt.currentQuestionExpiresAt = new Date(nextStartMs + durationMs).toISOString();
    }
  }

  // Sync participation summary
  if (mutated) {
    const part = db.participations.find((p) => p.attemptId === attempt.id);
    if (part) {
      part.score = attempt.score;
      part.correctCount = attempt.correctCount;
      part.incorrectCount = attempt.incorrectCount;
      part.unansweredCount = attempt.unansweredCount;
      part.completedAt = attempt.completedAt;
    }
  }

  return mutated;
}

function buildActiveAttemptState(
  db: ContestDatabase,
  attempt: AttemptRecord,
  session: SessionRecord,
  serverNowMs: number,
): ActiveAttemptState {
  const isCompleted = attempt.status === 'completed';
  let publicQuestion: PublicQuestion | null = null;
  if (!isCompleted && attempt.currentIndex < attempt.questionOrder.length) {
    const qId = attempt.questionOrder[attempt.currentIndex];
    const q = db.questions.find((item) => item.id === qId);
    if (q) {
      const optionOrder = attempt.optionOrders[qId] ?? q.options.map((o) => o.id);
      publicQuestion = buildPublicQuestion(q, attempt.currentIndex, optionOrder);
    }
  }

  return {
    serverTimeIso: new Date(serverNowMs).toISOString(),
    attemptId: attempt.id,
    sessionId: session.id,
    sessionTitleFa: session.titleFa,
    status: attempt.status,
    currentIndex: attempt.currentIndex,
    totalQuestions: attempt.questionOrder.length,
    score: attempt.score,
    correctCount: attempt.correctCount,
    incorrectCount: attempt.incorrectCount,
    unansweredCount: attempt.unansweredCount,
    question: publicQuestion,
    questionStartedAt: attempt.currentQuestionStartedAt,
    questionExpiresAt: attempt.currentQuestionExpiresAt,
    remainingSeconds: isCompleted
      ? 0
      : calculateRemainingSeconds(attempt.currentQuestionExpiresAt, serverNowMs),
    completedAt: attempt.completedAt,
  };
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function startServer() {
  // Initialize store on boot so 120 questions and unified schedule exist immediately
  loadDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Basic security headers (do NOT set X-Frame-Options because Eitaa & AI Studio render in iframe/WebView)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // =========================================================================
  // HEALTH & PUBLIC CONFIG
  // =========================================================================
  app.get('/api/health', (_req, res) => {
    const db = readDbSnapshot();
    res.json({
      status: 'ok',
      serverTimeIso: new Date().toISOString(),
      questionBankCount: db.questions.length,
      sessionCount: db.sessions.length,
      participantCount: db.users.length,
    });
  });

  // Optional participant session lookup
  function getOptionalParticipantId(req: Request): string | undefined {
    const token = extractBearer(req);
    if (!token) return undefined;
    const s = participantSessions.get(token);
    if (!s || !s.userId || Date.now() > s.expiresAt) return undefined;
    return s.userId;
  }

  app.get('/api/dashboard', (req, res) => {
    const db = readDbSnapshot();
    const serverNowMs = Date.now();
    const userId = getOptionalParticipantId(req);
    const user = userId ? db.users.find((u) => u.id === userId) : undefined;

    const sessions = db.sessions.map((s) => buildSessionView(db, s, serverNowMs, user?.id));
    const activeSession = sessions.find((s) => s.computedStatus === 'active') ?? null;
    const nextUpcomingSession =
      sessions
        .filter((s) => s.computedStatus === 'upcoming')
        .sort((a, b) => new Date(a.opensAtIso).getTime() - new Date(b.opensAtIso).getTime())[0] ??
      null;

    const allSessionsClosed = sessions.every((s) => s.computedStatus === 'closed');
    const breakdown = user
      ? computeUserScoreBreakdown(db, user.id)
      : {
          cumulativeScore: 0,
          completedSessions: 0,
          totalCorrect: 0,
          totalIncorrect: 0,
          totalUnanswered: 0,
          raffleTickets: 0,
          raffleEligible: false,
          hasParticipated: false,
          hasCompletedContest: false,
        };

    // Determine current contest day (1..4)
    let currentDayNumber = 1;
    for (const day of db.days) {
      const dayStart = new Date(tehranDateTimeToIso(day.date, '00:00')).getTime();
      if (serverNowMs >= dayStart) {
        currentDayNumber = day.dayNumber;
      }
    }

    const payload: DashboardPayload = {
      serverTimeIso: new Date(serverNowMs).toISOString(),
      settings: db.settings,
      days: db.days,
      sessions,
      participant: user
        ? {
            id: user.id,
            eitaaUserId: user.eitaaUserId,
            eitaaVerified: user.eitaaVerified,
            authMethod: user.authMethod,
            firstName: user.firstName,
            lastName: user.lastName,
            phoneNumber: user.phoneNumber,
            registeredAt: user.registeredAt,
          }
        : null,
      stats: {
        ...breakdown,
        maxScore: db.settings.maxScore,
        totalSessions: db.sessions.length,
        currentDayNumber,
        allSessionsClosed,
      },
      nextUpcomingSession,
      activeSession,
    };

    res.json(payload);
  });

  // =========================================================================
  // EITAA AUTHENTICATION & PARTICIPANT REGISTRATION
  // =========================================================================
  app.post('/api/auth/eitaa', rateLimit(30, 60_000), async (req, res) => {
    const { initData } = req.body as { initData?: string };
    const result = verifyEitaaInitData(initData ?? '', process.env.EITAA_BOT_TOKEN);

    if (!result.valid || !result.user) {
      res.status(401).json({
        error: result.reason ?? 'احراز هویت ایتا تأیید نشد.',
        eitaaConfigured: Boolean(process.env.EITAA_BOT_TOKEN),
      });
      return;
    }

    const verified = result.user;
    const db = readDbSnapshot();
    const existing = db.users.find((u) => u.eitaaUserId === verified.id);
    if (existing) {
      await withDbTransaction((draft) => {
        const target = draft.users.find((u) => u.id === existing.id);
        if (target) {
          target.lastLoginAt = new Date().toISOString();
          target.eitaaVerified = true;
        }
      });
      const token = issueToken(participantSessions, { userId: existing.id });
      res.json({
        registered: true,
        token,
        participant: {
          id: existing.id,
          eitaaUserId: existing.eitaaUserId,
          eitaaVerified: true,
          authMethod: existing.authMethod,
          firstName: existing.firstName,
          lastName: existing.lastName,
          phoneNumber: existing.phoneNumber,
          registeredAt: existing.registeredAt,
        },
      });
      return;
    }

    // Verified Eitaa identity, awaiting registration completion with phone & consent
    res.json({
      registered: false,
      verifiedEitaa: {
        eitaaUserId: verified.id,
        firstName: verified.firstName,
        lastName: verified.lastName,
      },
    });
  });

  app.post('/api/auth/register', rateLimit(25, 60_000), async (req, res) => {
    const { firstName, lastName, phoneNumber, consentAccepted, initData } = req.body as {
      firstName?: string;
      lastName?: string;
      phoneNumber?: string;
      consentAccepted?: boolean;
      initData?: string;
    };

    const cleanFirst = String(firstName ?? '').trim();
    const cleanLast = String(lastName ?? '').trim();
    const normalizedPhone = normalizeIranPhone(String(phoneNumber ?? ''));

    if (cleanFirst.length < 2 || cleanLast.length < 2) {
      res.status(400).json({ error: 'لطفاً نام و نام خانوادگی را به‌صورت کامل وارد کنید.' });
      return;
    }
    if (!isValidIranPhone(normalizedPhone)) {
      res.status(400).json({ error: 'شماره موبایل معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹).' });
      return;
    }
    if (!consentAccepted) {
      res.status(400).json({ error: 'پذیرش شرایط و حریم خصوصی برای ثبت‌نام الزامی است.' });
      return;
    }

    // If initData is sent AND bot token is configured, validate cryptographically on backend.
    // Otherwise clearly use phone_verification fallback (never trust client-provided eitaaUserId!).
    let eitaaVerified = false;
    let eitaaUserId = `phone:${normalizedPhone}`;
    let authMethod: 'eitaa_sdk' | 'phone_verification' = 'phone_verification';

    if (initData && process.env.EITAA_BOT_TOKEN) {
      const check = verifyEitaaInitData(initData, process.env.EITAA_BOT_TOKEN);
      if (!check.valid || !check.user) {
        res.status(401).json({ error: check.reason ?? 'اطلاعات امضای ایتا معتبر نیست.' });
        return;
      }
      eitaaVerified = true;
      eitaaUserId = check.user.id;
      authMethod = 'eitaa_sdk';
    }

    const result = await withDbTransaction((draft) => {
      const nowIso = new Date().toISOString();
      const byPhone = draft.users.find((u) => u.phoneNumber === normalizedPhone);
      const byEitaa = eitaaVerified
        ? draft.users.find((u) => u.eitaaUserId === eitaaUserId)
        : undefined;

      if (byPhone && byEitaa && byPhone.id !== byEitaa.id) {
        return { error: 'این شماره موبایل یا حساب ایتا قبلاً با مشخصات دیگری ثبت شده است.' };
      }

      const existing = byEitaa ?? byPhone;
      if (existing) {
        existing.firstName = cleanFirst;
        existing.lastName = cleanLast;
        existing.lastLoginAt = nowIso;
        if (eitaaVerified) {
          existing.eitaaUserId = eitaaUserId;
          existing.eitaaVerified = true;
          existing.authMethod = 'eitaa_sdk';
        }
        return { user: existing, isNew: false };
      }

      const newUser = {
        id: createUuid(),
        eitaaUserId,
        eitaaVerified,
        authMethod,
        firstName: cleanFirst,
        lastName: cleanLast,
        phoneNumber: normalizedPhone,
        phoneVerified: true,
        registeredAt: nowIso,
        lastLoginAt: nowIso,
      };
      draft.users.push(newUser);
      draft.userConsents.push({
        id: createUuid(),
        userId: newUser.id,
        consentVersion: '1.0',
        accepted: true,
        acceptedAt: nowIso,
        userAgent: String(req.headers['user-agent'] ?? '').slice(0, 200),
      });
      return { user: newUser, isNew: true };
    });

    if ('error' in result && result.error) {
      res.status(409).json({ error: result.error });
      return;
    }

    const user = result.user!;
    const token = issueToken(participantSessions, { userId: user.id });

    res.status(result.isNew ? 201 : 200).json({
      token,
      isNew: result.isNew,
      participant: {
        id: user.id,
        eitaaUserId: user.eitaaUserId,
        eitaaVerified: user.eitaaVerified,
        authMethod: user.authMethod,
        firstName: user.firstName,
        lastName: user.lastName,
        phoneNumber: user.phoneNumber,
        registeredAt: user.registeredAt,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearer(req);
    if (token) participantSessions.delete(token);
    res.json({ ok: true });
  });

  app.get('/api/profile', requireParticipant, (req: AuthedRequest, res) => {
    const db = readDbSnapshot();
    const user = db.users.find((u) => u.id === req.participantId);
    if (!user) {
      res.status(404).json({ error: 'حساب کاربری یافت نشد.' });
      return;
    }
    const breakdown = computeUserScoreBreakdown(db, user.id);
    const history = db.sessions.map((s) => {
      const part = db.participations.find((p) => p.userId === user.id && p.sessionId === s.id);
      return {
        sessionId: s.id,
        titleFa: s.titleFa,
        weekdayFa: s.weekdayFa,
        slot: s.slot,
        status: computeSessionStatus(s, Date.now(), db.settings.emergencyPause),
        participated: Boolean(part),
        completed: Boolean(part?.completedAt),
        score: part?.score ?? 0,
        correctCount: part?.correctCount ?? 0,
        incorrectCount: part?.incorrectCount ?? 0,
        unansweredCount: part?.unansweredCount ?? 0,
        completedAt: part?.completedAt ?? null,
      };
    });

    res.json({
      participant: {
        id: user.id,
        eitaaUserId: user.eitaaUserId,
        eitaaVerified: user.eitaaVerified,
        authMethod: user.authMethod,
        firstName: user.firstName,
        lastName: user.lastName,
        phoneNumber: user.phoneNumber,
        registeredAt: user.registeredAt,
      },
      stats: breakdown,
      history,
    });
  });

  // =========================================================================
  // SERVER-AUTHORITATIVE TIMED QUIZ GAME ENGINE
  // =========================================================================
  app.post('/api/game/sessions/:sessionId/start', requireParticipant, rateLimit(20, 60_000), async (req: AuthedRequest, res) => {
    const userId = req.participantId!;
    const { sessionId } = req.params;
    const serverNowMs = Date.now();

    const outcome = await withDbTransaction((draft) => {
      const session = draft.sessions.find((s) => s.id === sessionId);
      if (!session) {
        return { status: 404, error: 'مرحله مورد نظر یافت نشد.' };
      }

      const existingAnyPart = draft.participations.find((p) => p.userId === userId);
      if (existingAnyPart) {
        const existingAttempt = draft.attempts.find((a) => a.id === existingAnyPart.attemptId);
        if (existingAttempt) {
          reconcileExpiredQuestions(draft, existingAttempt, serverNowMs);
          if (existingAttempt.status === 'completed') {
            return {
              status: 409,
              error: 'هر حساب کاربری فقط یک‌بار مجاز به شرکت در مسابقه است و آزمون شما قبلاً تکمیل شده است.',
            };
          }
          // Resume in-progress attempt cleanly (server keeps exact timer)
          return {
            status: 200,
            state: buildActiveAttemptState(draft, existingAttempt, session, serverNowMs),
          };
        }
        return {
          status: 409,
          error: 'هر حساب کاربری فقط یک‌بار مجاز به شرکت در مسابقه است.',
        };
      }

      const status = computeSessionStatus(session, serverNowMs, draft.settings.emergencyPause);
      if (status !== 'active') {
        return { status: 403, error: getSessionStatusMessage(status) };
      }

      // Always serve the exact same 40 active questions to every participant,
      // randomizing ONLY question order and answer option order per participant deterministically.
      const validIds = session.questionIds.filter((qId) =>
        draft.questions.some((q) => q.id === qId && q.active),
      );
      if (validIds.length < 1) {
        return { status: 500, error: 'پرسش‌های مسابقه هنوز کامل نشده‌اند.' };
      }

      const shuffledQuestionOrder = shuffleWithSeed(validIds, `${userId}:${sessionId}:questions`);
      const optionOrders: Record<string, string[]> = {};
      for (const qId of shuffledQuestionOrder) {
        const q = draft.questions.find((item) => item.id === qId);
        if (q) {
          optionOrders[qId] = shuffleWithSeed(
            q.options.map((o) => o.id),
            `${userId}:${sessionId}:${qId}:options`,
          );
        }
      }

      const startedIso = new Date(serverNowMs).toISOString();
      const expiresIso = new Date(
        serverNowMs + draft.settings.questionDurationSeconds * 1000,
      ).toISOString();

      const attemptId = createUuid();
      const newAttempt: AttemptRecord = {
        id: attemptId,
        userId,
        sessionId,
        questionOrder: shuffledQuestionOrder,
        optionOrders,
        currentIndex: 0,
        currentQuestionStartedAt: startedIso,
        currentQuestionExpiresAt: expiresIso,
        answers: [],
        startedAt: startedIso,
        completedAt: null,
        status: 'in_progress',
        score: 0,
        correctCount: 0,
        incorrectCount: 0,
        unansweredCount: 0,
      };
      draft.attempts.push(newAttempt);

      draft.participations.push({
        id: createUuid(),
        userId,
        sessionId,
        attemptId,
        score: 0,
        correctCount: 0,
        incorrectCount: 0,
        unansweredCount: 0,
        startedAt: startedIso,
        completedAt: null,
      });

      return {
        status: 201,
        state: buildActiveAttemptState(draft, newAttempt, session, serverNowMs),
      };
    });

    if ('error' in outcome && outcome.error) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.status(outcome.status).json(outcome.state);
  });

  app.get('/api/game/sessions/:sessionId/state', requireParticipant, async (req: AuthedRequest, res) => {
    const userId = req.participantId!;
    const { sessionId } = req.params;
    const serverNowMs = Date.now();

    const outcome = await withDbTransaction((draft) => {
      const session = draft.sessions.find((s) => s.id === sessionId);
      if (!session) {
        return { status: 404, error: 'مرحله مورد نظر یافت نشد.' };
      }
      const part = draft.participations.find(
        (p) => p.userId === userId && p.sessionId === sessionId,
      );
      if (!part) {
        return { status: 404, error: 'شما هنوز در این مرحله شرکت نکرده‌اید.' };
      }
      const attempt = draft.attempts.find((a) => a.id === part.attemptId);
      if (!attempt) {
        return { status: 404, error: 'اطلاعات آزمون یافت نشد.' };
      }

      reconcileExpiredQuestions(draft, attempt, serverNowMs);
      return {
        status: 200,
        state: buildActiveAttemptState(draft, attempt, session, serverNowMs),
      };
    });

    if ('error' in outcome && outcome.error) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.state);
  });

  app.post(
    '/api/game/sessions/:sessionId/answer',
    requireParticipant,
    rateLimit(60, 60_000),
    async (req: AuthedRequest, res) => {
      const userId = req.participantId!;
      const { sessionId } = req.params;
      const { questionId, selectedOptionId } = req.body as {
        questionId?: string;
        selectedOptionId?: string | null;
      };
      const serverNowMs = Date.now();

      const outcome = await withDbTransaction((draft) => {
        const session = draft.sessions.find((s) => s.id === sessionId);
        if (!session) {
          return { status: 404, error: 'مرحله مورد نظر یافت نشد.' };
        }
        const part = draft.participations.find(
          (p) => p.userId === userId && p.sessionId === sessionId,
        );
        if (!part) {
          return { status: 404, error: 'شرکت شما در این مرحله ثبت نشده است.' };
        }
        const attempt = draft.attempts.find((a) => a.id === part.attemptId);
        if (!attempt) {
          return { status: 404, error: 'آزمون یافت نشد.' };
        }
        if (attempt.status === 'completed') {
          return { status: 409, error: 'این مرحله قبلاً تکمیل شده است.' };
        }

        const expectedQuestionId = attempt.questionOrder[attempt.currentIndex];
        if (questionId !== expectedQuestionId) {
          return { status: 409, error: 'پاسخ قبلاً ثبت شده یا نوبت این پرسش گذشته است.' };
        }
        if (attempt.answers.some((a) => a.questionId === expectedQuestionId)) {
          return { status: 409, error: 'امکان ثبت مجدد یا تغییر پاسخ وجود ندارد.' };
        }

        const question = draft.questions.find((q) => q.id === expectedQuestionId);
        if (!question) {
          return { status: 500, error: 'پرسش در بانک اطلاعات یافت نشد.' };
        }

        const expiresMs = attempt.currentQuestionExpiresAt
          ? new Date(attempt.currentQuestionExpiresAt).getTime()
          : serverNowMs;
        // Strict server timestamp check (with minimal 1.5s network jitter grace)
        const isTimedOut = serverNowMs > expiresMs + 1500;
        const cleanOption =
          !isTimedOut && selectedOptionId && ['A', 'B', 'C', 'D'].includes(selectedOptionId)
            ? selectedOptionId
            : null;
        const isUnanswered = cleanOption === null;
        const isCorrect = !isUnanswered && cleanOption === question.correctOptionId;
        const pointsAwarded = isCorrect ? 1 : 0;

        const nowIso = new Date(serverNowMs).toISOString();
        attempt.answers.push({
          questionId: expectedQuestionId,
          selectedOptionId: cleanOption,
          optionOrder: attempt.optionOrders[expectedQuestionId] ?? question.options.map((o) => o.id),
          correctOptionId: question.correctOptionId,
          isCorrect,
          isUnanswered,
          pointsAwarded,
          startedAt: attempt.currentQuestionStartedAt ?? nowIso,
          expiresAt: attempt.currentQuestionExpiresAt ?? nowIso,
          submittedAt: isUnanswered ? null : nowIso,
        });

        if (isCorrect) {
          attempt.score += 1;
          attempt.correctCount += 1;
          draft.scoreLedger.push({
            id: createUuid(),
            userId,
            sessionId,
            attemptId: attempt.id,
            delta: 1,
            entryType: 'session_answer',
            reason: `پاسخ صحیح در ${session.titleFa} (${question.code})`,
            actorAdminId: null,
            createdAt: nowIso,
          });
        } else if (isUnanswered) {
          attempt.unansweredCount += 1;
        } else {
          attempt.incorrectCount += 1;
        }

        attempt.currentIndex += 1;
        const completed = attempt.currentIndex >= attempt.questionOrder.length;
        if (completed) {
          attempt.status = 'completed';
          attempt.completedAt = nowIso;
          attempt.currentQuestionStartedAt = null;
          attempt.currentQuestionExpiresAt = null;
        } else {
          // Prepare next question timer on server
          attempt.currentQuestionStartedAt = nowIso;
          attempt.currentQuestionExpiresAt = new Date(
            serverNowMs + draft.settings.questionDurationSeconds * 1000,
          ).toISOString();
        }

        part.score = attempt.score;
        part.correctCount = attempt.correctCount;
        part.incorrectCount = attempt.incorrectCount;
        part.unansweredCount = attempt.unansweredCount;
        part.completedAt = attempt.completedAt;

        const breakdown = computeUserScoreBreakdown(draft, userId);

        const response: SubmitAnswerResponse = {
          serverTimeIso: nowIso,
          questionId: expectedQuestionId,
          selectedOptionId: cleanOption,
          correctOptionId: question.correctOptionId,
          isCorrect,
          isUnanswered,
          pointsAwarded,
          explanation: question.explanation,
          source: question.source,
          sessionScore: attempt.score,
          correctCount: attempt.correctCount,
          incorrectCount: attempt.incorrectCount,
          unansweredCount: attempt.unansweredCount,
          nextIndex: attempt.currentIndex,
          completed,
          cumulativeScore: breakdown.cumulativeScore,
          raffleTickets: breakdown.raffleTickets,
        };

        return { status: 200, response };
      });

      if ('error' in outcome && outcome.error) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json(outcome.response);
    },
  );

  // =========================================================================
  // ADMIN AUTHENTICATION (ENV PASSWORD OR ONE-TIME FIRST-RUN CLAIM)
  // =========================================================================
  app.get('/api/admin/auth/status', (_req, res) => {
    const db = readDbSnapshot();
    const hasEnvPassword = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
    const hasClaimedAdmin = db.admins.length > 0;
    res.json({
      requiresSetup: !hasEnvPassword && !hasClaimedAdmin,
      envConfigured: hasEnvPassword,
    });
  });

  app.post('/api/admin/auth/claim', rateLimit(10, 60_000), async (req, res) => {
    const hasEnvPassword = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
    if (hasEnvPassword) {
      res.status(403).json({ error: 'رمز مدیریت از طریق تنظیمات سرور پیکربندی شده است.' });
      return;
    }

    const { fullName, password } = req.body as { fullName?: string; password?: string };
    const cleanName = String(fullName ?? 'مدیر مسابقه').trim();
    const cleanPass = String(password ?? '');
    if (cleanPass.length < 8) {
      res.status(400).json({ error: 'رمز عبور مدیریت باید حداقل ۸ نویسه باشد.' });
      return;
    }

    const result = await withDbTransaction((draft) => {
      if (draft.admins.length > 0) {
        return { error: 'حساب مدیریت قبلاً راه‌اندازی شده است.' };
      }
      const { hash, salt } = hashPassword(cleanPass);
      const admin = {
        id: createUuid(),
        username: 'admin',
        fullName: cleanName || 'مدیر مسابقه',
        role: 'super_admin' as const,
        passwordHash: hash,
        salt,
        createdAt: new Date().toISOString(),
      };
      draft.admins.push(admin);
      appendAuditLog(
        draft,
        admin.id,
        admin.fullName,
        'ADMIN_INITIAL_SETUP',
        'admin',
        admin.id,
        'راه‌اندازی اولیه حساب مدیریت با رمز عبور رمزنگاری‌شده',
      );
      return { admin };
    });

    if ('error' in result && result.error) {
      res.status(409).json({ error: result.error });
      return;
    }

    const admin = result.admin!;
    const token = issueToken(adminSessions, {
      adminId: admin.id,
      adminName: admin.fullName,
      role: admin.role,
    });
    res.status(201).json({
      token,
      admin: { id: admin.id, fullName: admin.fullName, role: admin.role },
    });
  });

  app.post('/api/admin/auth/login', rateLimit(15, 60_000), (req, res) => {
    const { password } = req.body as { password?: string };
    const cleanPass = String(password ?? '');
    const envPass = process.env.ADMIN_PASSWORD;

    if (envPass && envPass.trim().length > 0) {
      const a = Buffer.from(cleanPass);
      const b = Buffer.from(envPass);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'رمز عبور مدیریت نادرست است.' });
        return;
      }
      const token = issueToken(adminSessions, {
        adminId: 'env-super-admin',
        adminName: 'مدیر اصلی',
        role: 'super_admin',
      });
      res.json({
        token,
        admin: { id: 'env-super-admin', fullName: 'مدیر اصلی', role: 'super_admin' },
      });
      return;
    }

    const db = readDbSnapshot();
    const admin = db.admins[0];
    if (!admin) {
      res.status(403).json({ error: 'ابتدا باید حساب مدیریت را راه‌اندازی کنید.' });
      return;
    }
    if (!verifyPassword(cleanPass, admin.passwordHash, admin.salt)) {
      res.status(401).json({ error: 'رمز عبور مدیریت نادرست است.' });
      return;
    }
    const token = issueToken(adminSessions, {
      adminId: admin.id,
      adminName: admin.fullName,
      role: admin.role,
    });
    res.json({
      token,
      admin: { id: admin.id, fullName: admin.fullName, role: admin.role },
    });
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    const token = extractBearer(req);
    if (token) adminSessions.delete(token);
    res.json({ ok: true });
  });

  // =========================================================================
  // ADMIN OVERVIEW & MANAGEMENT ROUTES
  // =========================================================================
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const db = readDbSnapshot();
    const serverNowMs = Date.now();
    const sessions = db.sessions.map((s) => buildSessionView(db, s, serverNowMs));

    const userScores = db.users.map((u) => computeUserScoreBreakdown(db, u.id));
    const totalAccumulatedScore = userScores.reduce((acc, b) => acc + b.cumulativeScore, 0);
    const eligibleUsersCount = userScores.filter((b) => b.raffleEligible).length;
    const totalTicketsPotential = userScores.reduce((acc, b) => acc + b.raffleTickets, 0);

    const todayStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(serverNowMs));

    const todaySessionIds = new Set(db.sessions.filter((s) => s.date === todayStr).map((s) => s.id));
    const activeTodayUsers = new Set(
      db.participations
        .filter((p) => todaySessionIds.has(p.sessionId) || p.startedAt.startsWith(todayStr))
        .map((p) => p.userId),
    ).size;

    const morningIds = new Set(db.sessions.filter((s) => s.slot === 'morning').map((s) => s.id));
    const nightIds = new Set(db.sessions.filter((s) => s.slot === 'night').map((s) => s.id));
    const morningParticipations = db.participations.filter((p) => morningIds.has(p.sessionId)).length;
    const nightParticipations = db.participations.filter((p) => nightIds.has(p.sessionId)).length;

    const approvedQuestions = db.questions.filter((q) => q.reviewStatus === 'approved').length;
    const pendingQuestions = db.questions.filter((q) => q.reviewStatus === 'pending').length;

    res.json({
      serverTimeIso: new Date(serverNowMs).toISOString(),
      settings: db.settings,
      metrics: {
        totalRegisteredUsers: db.users.length,
        activeTodayUsers,
        morningParticipations,
        nightParticipations,
        totalAccumulatedScore,
        eligibleUsersCount,
        totalTicketsPotential,
        completedSessionsTotal: db.participations.filter((p) => p.completedAt !== null).length,
        totalQuestions: db.questions.length,
        activeQuestions: db.questions.filter((q) => q.pool === 'active').length,
        reserveQuestions: db.questions.filter((q) => q.pool === 'reserve').length,
        approvedQuestions,
        pendingQuestions,
        raffleDrawsCount: db.raffleDraws.length,
      },
      sessions,
    });
  });

  app.get('/api/admin/participants', requireAdmin, (req, res) => {
    const db = readDbSnapshot();
    const search = String(req.query.search ?? '').trim().toLowerCase();

    const rows = db.users
      .map((u) => {
        const b = computeUserScoreBreakdown(db, u.id);
        return {
          id: u.id,
          firstName: u.firstName,
          lastName: u.lastName,
          fullName: `${u.firstName} ${u.lastName}`,
          phoneNumber: u.phoneNumber,
          eitaaUserId: u.eitaaUserId,
          eitaaVerified: u.eitaaVerified,
          authMethod: u.authMethod,
          registeredAt: u.registeredAt,
          ...b,
        };
      })
      .filter((r) => {
        if (!search) return true;
        return (
          r.fullName.toLowerCase().includes(search) ||
          r.phoneNumber.includes(search) ||
          r.eitaaUserId.toLowerCase().includes(search)
        );
      })
      .sort((a, b) => b.cumulativeScore - a.cumulativeScore);

    res.json({ participants: rows });
  });

  app.get('/api/admin/participants/:userId', requireAdmin, (req, res) => {
    const db = readDbSnapshot();
    const user = db.users.find((u) => u.id === req.params.userId);
    if (!user) {
      res.status(404).json({ error: 'شرکت‌کننده یافت نشد.' });
      return;
    }
    const breakdown = computeUserScoreBreakdown(db, user.id);
    const sessions = db.sessions.map((s) => {
      const part = db.participations.find((p) => p.userId === user.id && p.sessionId === s.id);
      return {
        sessionId: s.id,
        titleFa: s.titleFa,
        score: part?.score ?? 0,
        correctCount: part?.correctCount ?? 0,
        incorrectCount: part?.incorrectCount ?? 0,
        unansweredCount: part?.unansweredCount ?? 0,
        completedAt: part?.completedAt ?? null,
        participated: Boolean(part),
      };
    });
    const ledger = db.scoreLedger
      .filter((e) => e.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({ participant: user, stats: breakdown, sessions, ledger });
  });

  // Questions management
  app.get('/api/admin/questions', requireAdmin, (req, res) => {
    const db = readDbSnapshot();
    const category = String(req.query.category ?? '').trim();
    const difficulty = String(req.query.difficulty ?? '').trim();
    const reviewStatus = String(req.query.reviewStatus ?? '').trim();
    const pool = String(req.query.pool ?? '').trim();
    const search = String(req.query.search ?? '').trim().toLowerCase();

    const filtered = db.questions.filter((q) => {
      if (category && q.category !== category) return false;
      if (difficulty && q.difficulty !== difficulty) return false;
      if (reviewStatus && q.reviewStatus !== reviewStatus) return false;
      if (pool && q.pool !== pool) return false;
      if (search) {
        const hay = `${q.code} ${q.text} ${q.source} ${q.explanation}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    res.json({ questions: filtered, total: db.questions.length });
  });

  app.post('/api/admin/questions', requireAdmin, async (req: AuthedRequest, res) => {
    const body = req.body as Partial<QuestionRecord>;
    if (!body.text || !body.category || !Array.isArray(body.options) || body.options.length !== 4) {
      res.status(400).json({ error: 'متن پرسش، دسته‌بندی و دقیقاً ۴ گزینه الزامی هستند.' });
      return;
    }

    const question = await withDbTransaction((draft) => {
      const nextNum = draft.questions.length + 1;
      const code = `Q-${String(nextNum).padStart(3, '0')}`;
      const newQ: QuestionRecord = {
        id: createUuid(),
        code,
        category: body.category as QuestionCategory,
        pool: body.pool === 'active' ? 'active' : 'reserve',
        difficulty: body.difficulty ?? 'medium',
        text: String(body.text).trim(),
        options: body.options!.map((o, idx) => ({
          id: ['A', 'B', 'C', 'D'][idx],
          text: String(o.text ?? '').trim(),
        })),
        correctOptionId: ['A', 'B', 'C', 'D'].includes(String(body.correctOptionId))
          ? String(body.correctOptionId)
          : 'A',
        explanation: String(body.explanation ?? '').trim(),
        source: String(body.source ?? '').trim(),
        reviewStatus: body.reviewStatus ?? 'pending',
        assignedSessionId: body.assignedSessionId ?? null,
        active: true,
        updatedAt: new Date().toISOString(),
      };
      draft.questions.push(newQ);
      appendAuditLog(
        draft,
        req.adminSession!.adminId!,
        req.adminSession!.adminName!,
        'QUESTION_CREATED',
        'question',
        newQ.id,
        `افزودن پرسش جدید ${newQ.code} در دسته ${newQ.category}`,
      );
      return newQ;
    });

    res.status(201).json({ question });
  });

  app.put('/api/admin/questions/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const body = req.body as Partial<QuestionRecord>;

    const result = await withDbTransaction((draft) => {
      const target = draft.questions.find((q) => q.id === id);
      if (!target) return { error: 'پرسش یافت نشد.' };

      if (body.text !== undefined) target.text = String(body.text).trim();
      if (body.explanation !== undefined) target.explanation = String(body.explanation).trim();
      if (body.source !== undefined) target.source = String(body.source).trim();
      if (body.difficulty !== undefined) target.difficulty = body.difficulty;
      if (body.reviewStatus !== undefined) target.reviewStatus = body.reviewStatus;
      if (body.active !== undefined) target.active = Boolean(body.active);
      if (body.correctOptionId && ['A', 'B', 'C', 'D'].includes(body.correctOptionId)) {
        target.correctOptionId = body.correctOptionId;
      }
      if (Array.isArray(body.options) && body.options.length === 4) {
        target.options = body.options.map((o, idx) => ({
          id: ['A', 'B', 'C', 'D'][idx],
          text: String(o.text ?? '').trim(),
        }));
      }
      target.updatedAt = new Date().toISOString();

      appendAuditLog(
        draft,
        req.adminSession!.adminId!,
        req.adminSession!.adminName!,
        'QUESTION_UPDATED',
        'question',
        target.id,
        `ویرایش پرسش ${target.code} (وضعیت: ${target.reviewStatus})`,
      );
      return { question: target };
    });

    if ('error' in result && result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/admin/questions/swap', requireAdmin, async (req: AuthedRequest, res) => {
    const { sessionId, activeQuestionId, reserveQuestionId } = req.body as {
      sessionId?: string;
      activeQuestionId?: string;
      reserveQuestionId?: string;
    };

    const result = await withDbTransaction((draft) => {
      const session = draft.sessions.find((s) => s.id === sessionId);
      const activeQ = draft.questions.find((q) => q.id === activeQuestionId);
      const reserveQ = draft.questions.find((q) => q.id === reserveQuestionId);
      if (!session || !activeQ || !reserveQ) {
        return { error: 'مرحله یا پرسش‌های انتخاب‌شده یافت نشدند.' };
      }
      if (reserveQ.pool !== 'reserve') {
        return { error: 'پرسش جایگزین باید از بانک ذخیره انتخاب شود.' };
      }
      const idx = session.questionIds.indexOf(activeQ.id);
      if (idx === -1) {
        return { error: 'پرسش فعال انتخاب‌شده در این مرحله قرار ندارد.' };
      }

      session.questionIds[idx] = reserveQ.id;
      session.updatedAt = new Date().toISOString();

      activeQ.pool = 'reserve';
      activeQ.assignedSessionId = null;
      reserveQ.pool = 'active';
      reserveQ.assignedSessionId = session.id;
      reserveQ.reviewStatus = 'approved';

      appendAuditLog(
        draft,
        req.adminSession!.adminId!,
        req.adminSession!.adminName!,
        'QUESTION_SWAPPED',
        'session',
        session.id,
        `جایگزینی پرسش ${activeQ.code} با پرسش ذخیره ${reserveQ.code} در ${session.titleFa}`,
      );
      return { session };
    });

    if ('error' in result && result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  // Schedule management
  app.get('/api/admin/schedule', requireAdmin, (_req, res) => {
    const db = readDbSnapshot();
    const serverNowMs = Date.now();
    res.json({
      serverTimeIso: new Date(serverNowMs).toISOString(),
      startDate: db.settings.startDate,
      emergencyPause: db.settings.emergencyPause,
      days: db.days,
      sessions: db.sessions.map((s) => buildSessionView(db, s, serverNowMs)),
    });
  });

  app.put('/api/admin/schedule', requireAdmin, async (req: AuthedRequest, res) => {
    const { startDate, emergencyPause, sessionsUpdate } = req.body as {
      startDate?: string;
      emergencyPause?: boolean;
      sessionsUpdate?: Array<{
        id: string;
        openTime?: string;
        closeTime?: string;
        extensionMinutes?: number;
        manualStatus?: 'auto' | 'active' | 'closed' | 'paused';
      }>;
    };

    const result = await withDbTransaction((draft) => {
      if (typeof emergencyPause === 'boolean') {
        draft.settings.emergencyPause = emergencyPause;
        appendAuditLog(
          draft,
          req.adminSession!.adminId!,
          req.adminSession!.adminName!,
          emergencyPause ? 'CONTEST_PAUSED' : 'CONTEST_RESUMED',
          'contest',
          draft.settings.id,
          emergencyPause ? 'توقف اضطراری کل مسابقه فعال شد' : 'توقف اضطراری مسابقه لغو شد',
        );
      }

      if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        const satDate = ensureSaturdayDate(startDate);
        const tueDate = addDaysToIsoDate(satDate, 3);
        const existingMain = draft.sessions.find((s) => s.id === MAIN_SESSION_ID) ?? draft.sessions[0];
        const rebuilt = buildMainContestSession(
          satDate,
          existingMain?.openTime ?? CONTEST_OPEN_TIME,
          existingMain?.closeTime ?? CONTEST_CLOSE_TIME,
          existingMain,
        );
        draft.settings.startDate = satDate;
        draft.settings.endDate = tueDate;
        draft.settings.openTime = rebuilt.openTime;
        draft.settings.closeTime = rebuilt.closeTime;
        draft.settings.opensAtIso = rebuilt.opensAtIso;
        draft.settings.closesAtIso = rebuilt.closesAtIso;
        draft.settings.extensionMinutes = rebuilt.extensionMinutes;
        draft.days = buildContestDays(satDate);
        draft.sessions = [rebuilt];
        appendAuditLog(
          draft,
          req.adminSession!.adminId!,
          req.adminSession!.adminName!,
          'SCHEDULE_START_DATE_CHANGED',
          'contest',
          draft.settings.id,
          `تغییر بازه مسابقه: شنبه ${satDate} تا سه‌شنبه ${tueDate}`,
        );
      }

      if (Array.isArray(sessionsUpdate)) {
        for (const upd of sessionsUpdate) {
          const target = draft.sessions.find((s) => s.id === upd.id);
          if (!target) continue;
          if (upd.openTime && /^\d{2}:\d{2}$/.test(upd.openTime)) target.openTime = upd.openTime;
          if (upd.closeTime && /^\d{2}:\d{2}$/.test(upd.closeTime)) target.closeTime = upd.closeTime;
          if (typeof upd.extensionMinutes === 'number' && Number.isFinite(upd.extensionMinutes)) {
            target.extensionMinutes = Math.max(0, Math.min(1440, Math.round(upd.extensionMinutes)));
          }
          if (upd.manualStatus && ['auto', 'active', 'closed', 'paused'].includes(upd.manualStatus)) {
            target.manualStatus = upd.manualStatus;
          }
          const startD = draft.settings.startDate;
          const endD = addDaysToIsoDate(startD, 3);
          target.date = endD;
          target.opensAtIso = tehranDateTimeToIso(startD, target.openTime);
          const baseCloseMs = new Date(tehranDateTimeToIso(endD, target.closeTime)).getTime();
          target.closesAtIso = new Date(baseCloseMs + target.extensionMinutes * 60_000).toISOString();
          target.updatedAt = new Date().toISOString();

          draft.settings.endDate = endD;
          draft.settings.openTime = target.openTime;
          draft.settings.closeTime = target.closeTime;
          draft.settings.opensAtIso = target.opensAtIso;
          draft.settings.closesAtIso = target.closesAtIso;
          draft.settings.extensionMinutes = target.extensionMinutes;
        }
        appendAuditLog(
          draft,
          req.adminSession!.adminId!,
          req.adminSession!.adminName!,
          'SESSIONS_UPDATED',
          'session',
          MAIN_SESSION_ID,
          `به‌روزرسانی زمان‌بندی یا وضعیت مسابقه`,
        );
      }

      const nowMs = Date.now();
      return {
        startDate: draft.settings.startDate,
        endDate: draft.settings.endDate,
        emergencyPause: draft.settings.emergencyPause,
        days: draft.days,
        sessions: draft.sessions.map((s) => buildSessionView(draft, s, nowMs)),
      };
    });

    res.json(result);
  });

  // Scores & justified correction
  app.get('/api/admin/scores', requireAdmin, (req, res) => {
    const db = readDbSnapshot();
    const sessionId = String(req.query.sessionId ?? '').trim();

    const rows = db.users
      .map((u) => {
        const b = computeUserScoreBreakdown(db, u.id);
        const sessionPart = sessionId
          ? db.participations.find((p) => p.userId === u.id && p.sessionId === sessionId)
          : null;
        return {
          userId: u.id,
          fullName: `${u.firstName} ${u.lastName}`,
          phoneNumber: u.phoneNumber,
          cumulativeScore: b.cumulativeScore,
          completedSessions: b.completedSessions,
          raffleTickets: b.raffleTickets,
          raffleEligible: b.raffleEligible,
          sessionScore: sessionPart ? sessionPart.score : null,
          sessionCompleted: sessionPart ? Boolean(sessionPart.completedAt) : false,
        };
      })
      .sort((a, b) => b.cumulativeScore - a.cumulativeScore);

    res.json({ scores: rows, recentLedger: db.scoreLedger.slice(-50).reverse() });
  });

  app.post('/api/admin/scores/correct', requireAdmin, async (req: AuthedRequest, res) => {
    const { userId, delta, reason, sessionId } = req.body as {
      userId?: string;
      delta?: number;
      reason?: string;
      sessionId?: string | null;
    };

    const numDelta = Number(delta);
    const cleanReason = String(reason ?? '').trim();
    if (!userId || !Number.isInteger(numDelta) || numDelta === 0 || numDelta > 10 || numDelta < -10) {
      res.status(400).json({ error: 'مقدار اصلاح امتیاز باید عدد صحیح غیرصفر بین ۱۰- تا ۱۰+ باشد.' });
      return;
    }
    if (cleanReason.length < 5) {
      res.status(400).json({ error: 'ثبت دلیل مستند برای اصلاح امتیاز الزامی است.' });
      return;
    }

    const result = await withDbTransaction((draft) => {
      const user = draft.users.find((u) => u.id === userId);
      if (!user) return { error: 'شرکت‌کننده یافت نشد.' };

      const entry = {
        id: createUuid(),
        userId,
        sessionId: sessionId ?? null,
        attemptId: null,
        delta: numDelta,
        entryType: 'admin_correction' as const,
        reason: cleanReason,
        actorAdminId: req.adminSession!.adminId!,
        createdAt: new Date().toISOString(),
      };
      draft.scoreLedger.push(entry);

      const newStats = computeUserScoreBreakdown(draft, userId);
      appendAuditLog(
        draft,
        req.adminSession!.adminId!,
        req.adminSession!.adminName!,
        'SCORE_CORRECTED',
        'user',
        userId,
        `اصلاح امتیاز ${user.firstName} ${user.lastName} به میزان ${numDelta > 0 ? '+' : ''}${numDelta} | دلیل: ${cleanReason}`,
      );
      return { entry, newStats };
    });

    if ('error' in result && result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  // Raffle management
  app.get('/api/admin/raffle/summary', requireAdmin, (_req, res) => {
    const db = readDbSnapshot();
    const serverNowMs = Date.now();
    const allSessionsClosed = db.sessions.every(
      (s) => computeSessionStatus(s, serverNowMs, db.settings.emergencyPause) === 'closed',
    );

    const eligiblePreview = db.users
      .map((u) => {
        const b = computeUserScoreBreakdown(db, u.id);
        return {
          userId: u.id,
          fullName: `${u.firstName} ${u.lastName}`,
          maskedPhone: maskPhoneNumber(u.phoneNumber),
          finalScore: b.cumulativeScore,
          ticketCount: calculateRaffleTickets(b.cumulativeScore),
        };
      })
      .filter((row) => row.ticketCount > 0)
      .sort((a, b) => b.finalScore - a.finalScore);

    res.json({
      allSessionsClosed,
      raffleFinalized: db.settings.raffleFinalized,
      raffleFinalizedAt: db.settings.raffleFinalizedAt,
      eligibleCount: eligiblePreview.length,
      totalTickets: eligiblePreview.reduce((sum, r) => sum + r.ticketCount, 0),
      generatedTicketsCount: db.raffleTickets.length,
      eligiblePreview,
      draws: db.raffleDraws,
    });
  });

  app.post('/api/admin/raffle/generate', requireAdmin, async (req: AuthedRequest, res) => {
    const { forceFinalize } = req.body as { forceFinalize?: boolean };
    const serverNowMs = Date.now();

    const result = await withDbTransaction((draft) => {
      const allClosed = draft.sessions.every(
        (s) => computeSessionStatus(s, serverNowMs, draft.settings.emergencyPause) === 'closed',
      );
      if (!allClosed && !forceFinalize) {
        return {
          error:
            'مهلت مسابقه هنوز به پایان نرسیده است. پس از بستن مسابقه یا با تأیید نهایی‌سازی مدیریتی می‌توانید سهمیه‌ها را صادر کنید.',
        };
      }
      if (draft.raffleTickets.length > 0) {
        return { error: 'سهمیه‌های قرعه‌کشی قبلاً صادر شده‌اند و امکان صدور تکراری وجود ندارد.' };
      }

      const batchId = createUuid();
      const nowIso = new Date(serverNowMs).toISOString();
      let totalTickets = 0;

      for (const u of draft.users) {
        const b = computeUserScoreBreakdown(draft, u.id);
        const tickets = calculateRaffleTickets(b.cumulativeScore);
        if (tickets > 0) {
          draft.raffleTickets.push({
            id: createUuid(),
            userId: u.id,
            finalScore: b.cumulativeScore,
            ticketCount: tickets,
            generatedAt: nowIso,
            drawBatchId: batchId,
          });
          totalTickets += tickets;
        }
      }

      draft.settings.raffleFinalized = true;
      draft.settings.raffleFinalizedAt = nowIso;

      appendAuditLog(
        draft,
        req.adminSession!.adminId!,
        req.adminSession!.adminName!,
        'RAFFLE_TICKETS_GENERATED',
        'raffle',
        batchId,
        `صدور ${draft.raffleTickets.length} ردیف سهمیه با مجموع ${totalTickets} بلیت قرعه‌کشی`,
      );

      return {
        batchId,
        eligibleCount: draft.raffleTickets.length,
        totalTickets,
      };
    });

    if ('error' in result && result.error) {
      res.status(409).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/admin/raffle/draw', requireAdmin, async (req: AuthedRequest, res) => {
    const requestedCount = Math.max(1, Math.min(50, Number(req.body?.winnerCount ?? 3)));

    const result = await withDbTransaction((draft) => {
      if (draft.raffleTickets.length === 0) {
        return { error: 'ابتدا باید بلیت‌های قرعه‌کشی تولید شوند.' };
      }

      // Build weighted ticket pool
      const pool: Array<{ userId: string; ticketNumber: string; finalScore: number }> = [];
      let ticketCounter = 1;
      for (const rec of draft.raffleTickets) {
        for (let i = 0; i < rec.ticketCount; i += 1) {
          pool.push({
            userId: rec.userId,
            ticketNumber: `MN-${String(ticketCounter).padStart(4, '0')}`,
            finalScore: rec.finalScore,
          });
          ticketCounter += 1;
        }
      }

      // Cryptographically secure random selection (no duplicate winners)
      const seedHex = crypto.randomBytes(16).toString('hex');
      const seedHash = crypto.createHash('sha256').update(seedHex).digest('hex').slice(0, 16);
      const selectedUserIds = new Set<string>();
      const winners: RaffleWinnerRecord[] = [];
      const available = [...pool];

      while (winners.length < requestedCount && available.length > 0) {
        const idx = crypto.randomInt(0, available.length);
        const picked = available.splice(idx, 1)[0];
        if (selectedUserIds.has(picked.userId)) continue;
        selectedUserIds.add(picked.userId);
        const user = draft.users.find((u) => u.id === picked.userId);
        if (!user) continue;
        winners.push({
          rank: winners.length + 1,
          ticketNumber: picked.ticketNumber,
          userId: user.id,
          fullName: `${user.firstName} ${user.lastName}`,
          maskedPhone: maskPhoneNumber(user.phoneNumber),
          finalScore: picked.finalScore,
        });
      }

      const draw = {
        id: createUuid(),
        drawnAt: new Date().toISOString(),
        eligibleCount: draft.raffleTickets.length,
        totalTickets: pool.length,
        winnerCount: winners.length,
        seedHash,
        actorAdminName: req.adminSession!.adminName!,
        winners,
      };
      draft.raffleDraws.unshift(draw);

      appendAuditLog(
        draft,
        req.adminSession!.adminId!,
        req.adminSession!.adminName!,
        'RAFFLE_DRAWN',
        'raffle_draw',
        draw.id,
        `اجرای قرعه‌کشی شفاف با ${pool.length} سهمیه و انتخاب ${winners.length} برگزیده (هش: ${seedHash})`,
      );
      return { draw };
    });

    if ('error' in result && result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.get('/api/admin/audit-logs', requireAdmin, (_req, res) => {
    const db = readDbSnapshot();
    res.json({ logs: db.auditLogs.slice(0, 150) });
  });

  app.put('/api/admin/settings', requireAdmin, async (req: AuthedRequest, res) => {
    const body = req.body as Partial<typeof readDbSnapshot extends () => infer R ? R : never>;
    const input = req.body as Record<string, unknown>;

    const settings = await withDbTransaction((draft) => {
      if (typeof input.title === 'string' && input.title.trim()) {
        draft.settings.title = input.title.trim();
      }
      if (typeof input.subtitle === 'string') draft.settings.subtitle = input.subtitle.trim();
      if (typeof input.mainMessage === 'string') draft.settings.mainMessage = input.mainMessage.trim();
      if (typeof input.contactInfo === 'string') draft.settings.contactInfo = input.contactInfo.trim();
      if (typeof input.feedbackFormUrl === 'string') {
        const trimmed = input.feedbackFormUrl.trim();
        if (!trimmed || /^https?:\/\//i.test(trimmed)) {
          draft.settings.feedbackFormUrl = trimmed;
        }
      }
      if (Array.isArray(input.rulesText)) {
        draft.settings.rulesText = input.rulesText
          .map((item) => String(item).trim())
          .filter(Boolean);
      }
      appendAuditLog(
        draft,
        req.adminSession!.adminId!,
        req.adminSession!.adminName!,
        'SETTINGS_UPDATED',
        'contest',
        draft.settings.id,
        'به‌روزرسانی تنظیمات عمومی مسابقه',
      );
      return draft.settings;
    });
    void body;
    res.json({ settings });
  });

  // =========================================================================
  // EXPORTS (EXCEL-READY CSV / GOOGLE DOCS HTML REPORT / DRIVE JSON BACKUP)
  // =========================================================================
  app.get('/api/admin/export/:type', requireAdmin, (req, res) => {
    const db = readDbSnapshot();
    const { type } = req.params;
    const bom = '\uFEFF'; // UTF-8 BOM for proper Persian Excel / Google Sheets import

    if (type === 'participants-csv') {
      const headers = ['نام', 'نام خانوادگی', 'شماره تماس', 'شناسه ایتا', 'تأیید ایتا', 'مراحل تکمیل‌شده', 'پاسخ صحیح', 'امتیاز کل', 'وضعیت قرعه‌کشی', 'تعداد بلیت', 'تاریخ ثبت‌نام'];
      const rows = db.users.map((u) => {
        const b = computeUserScoreBreakdown(db, u.id);
        return [
          u.firstName,
          u.lastName,
          u.phoneNumber,
          u.eitaaUserId,
          u.eitaaVerified ? 'تأییدشده' : 'شماره موبایل',
          b.completedSessions,
          b.totalCorrect,
          b.cumulativeScore,
          b.raffleEligible ? 'واجد شرایط' : 'عدم احراز',
          b.raffleTickets,
          u.registeredAt,
        ]
          .map(escapeCsvCell)
          .join(',');
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="masire-noor-participants.csv"');
      res.send(bom + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n'));
      return;
    }

    if (type === 'winners-csv') {
      const latest = db.raffleDraws[0];
      const headers = ['رتبه', 'شماره بلیت', 'نام برگزیده', 'شماره تماس (محرمانه)', 'امتیاز نهایی', 'شناسه قرعه‌کشی', 'زمان قرعه‌کشی'];
      const rows = latest
        ? latest.winners.map((w) =>
            [w.rank, w.ticketNumber, w.fullName, w.maskedPhone, w.finalScore, latest.id, latest.drawnAt]
              .map(escapeCsvCell)
              .join(','),
          )
        : [];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="masire-noor-winners.csv"');
      res.send(bom + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n'));
      return;
    }

    if (type === 'report-doc') {
      const eligible = db.users
        .map((u) => ({ user: u, b: computeUserScoreBreakdown(db, u.id) }))
        .filter((x) => x.b.raffleEligible)
        .sort((a, b) => b.b.cumulativeScore - a.b.cumulativeScore);

      const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<title>گزارش جامع ${escapeHtml(db.settings.title)}</title>
<style>
body { font-family: Tahoma, Vazirmatn, sans-serif; line-height: 1.8; color: #163029; max-width: 900px; margin: 24px auto; padding: 24px; }
h1, h2 { color: #075B4B; }
table { width: 100%; border-collapse: collapse; margin-top: 16px; }
th, td { border: 1px solid #c9d8d1; padding: 8px 10px; text-align: right; font-size: 13px; }
th { background: #DDEFE7; }
</style>
</head>
<body>
<h1>${escapeHtml(db.settings.title)} — گزارش جامع مسابقه</h1>
<p><strong>برگزارکننده:</strong> ${escapeHtml(db.settings.organizerName)} — ${escapeHtml(db.settings.organizerSubtitle)}</p>
<p><strong>مهلت پایان مسابقه:</strong> ${escapeHtml(db.settings.endDate)} ساعت ${escapeHtml(db.settings.closeTime)} | <strong>کل ثبت‌نامی‌ها:</strong> ${db.users.length} | <strong>واجدین قرعه‌کشی (۳۰+ صحیح):</strong> ${eligible.length}</p>
<h2>فهرست شرکت‌کنندگان واجد شرایط قرعه‌کشی</h2>
<table>
<thead><tr><th>ردیف</th><th>نام و نام خانوادگی</th><th>امتیاز کل (از ۴۰)</th><th>وضعیت قرعه‌کشی</th></tr></thead>
<tbody>
${eligible
  .map(
    (item, i) =>
      `<tr><td>${i + 1}</td><td>${escapeHtml(item.user.firstName)} ${escapeHtml(item.user.lastName)}</td><td>${item.b.cumulativeScore}</td><td>${item.b.raffleTickets}</td></tr>`,
  )
  .join('\n')}
</tbody>
</table>
</body>
</html>`;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="masire-noor-report.html"');
      res.send(html);
      return;
    }

    if (type === 'backup-json') {
      const sanitizedBackup = {
        exportedAt: new Date().toISOString(),
        settings: db.settings,
        days: db.days,
        sessions: db.sessions,
        questions: db.questions,
        participantsCount: db.users.length,
        participations: db.participations,
        scoreLedger: db.scoreLedger,
        raffleTickets: db.raffleTickets,
        raffleDraws: db.raffleDraws,
        auditLogs: db.auditLogs,
      };
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="masire-noor-backup.json"');
      res.send(JSON.stringify(sanitizedBackup, null, 2));
      return;
    }

    res.status(400).json({ error: 'نوع خروجی درخواست‌شده معتبر نیست.' });
  });

  // =========================================================================
  // VITE MIDDLEWARE (DEV) OR STATIC ASSETS (PROD)
  // =========================================================================
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'مسیر API یافت نشد.' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Masir-e Noor server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
