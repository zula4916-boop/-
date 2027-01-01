import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminAuditLog,
  AttemptRecord,
  ContestDayRecord,
  ContestSettings,
  QuestionRecord,
  RaffleDrawRecord,
  RaffleTicketRecord,
  ScoreLedgerEntry,
  SessionRecord,
  UserConsentRecord,
  UserRecord,
} from '../src/types/contest.ts';
import {
  CONTEST_CLOSE_TIME,
  CONTEST_OPEN_TIME,
  MAIN_SESSION_ID,
  QUESTIONS_PER_SESSION,
  buildContestDays,
  buildMainContestSession,
  calculateRaffleTickets,
  createDefaultSettings,
  getActiveOrUpcomingSaturday,
} from '../src/utils/contestRules.ts';
import { buildSeedQuestionBank } from './questionBank.ts';

export interface AdminRecord {
  id: string;
  username: string;
  fullName: string;
  role: 'super_admin' | 'editor';
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export interface SessionParticipationRecord {
  id: string;
  userId: string;
  sessionId: string;
  attemptId: string;
  score: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  startedAt: string;
  completedAt: string | null;
}

export interface ContestDatabase {
  version: number;
  settings: ContestSettings;
  admins: AdminRecord[];
  users: UserRecord[];
  userConsents: UserConsentRecord[];
  days: ContestDayRecord[];
  sessions: SessionRecord[];
  questions: QuestionRecord[];
  participations: SessionParticipationRecord[];
  attempts: AttemptRecord[];
  scoreLedger: ScoreLedgerEntry[];
  raffleTickets: RaffleTicketRecord[];
  raffleDraws: RaffleDrawRecord[];
  auditLogs: AdminAuditLog[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

// Default start date: current week's Saturday (if Sat-Tue) or upcoming Saturday
function getDefaultStartSaturday(): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const tehranToday = formatter.format(now);
  return getActiveOrUpcomingSaturday(tehranToday);
}

function createInitialDatabase(): ContestDatabase {
  const startDate = getDefaultStartSaturday();
  const settings = createDefaultSettings(startDate);
  const days = buildContestDays(startDate);
  const questions = buildSeedQuestionBank();
  const mainSession = buildMainContestSession(startDate, CONTEST_OPEN_TIME, CONTEST_CLOSE_TIME);

  // Assign the 40 active seed questions (5 per category × 8 categories) to the unified contest session
  mainSession.questionIds = questions
    .filter((q) => q.pool === 'active')
    .slice(0, QUESTIONS_PER_SESSION)
    .map((q) => q.id);

  return {
    version: 2,
    settings,
    admins: [],
    users: [],
    userConsents: [],
    days,
    sessions: [mainSession],
    questions,
    participations: [],
    attempts: [],
    scoreLedger: [],
    raffleTickets: [],
    raffleDraws: [],
    auditLogs: [],
  };
}

let cachedDb: ContestDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDatabase(): ContestDatabase {
  if (cachedDb) return cachedDb;
  ensureDataDir();

  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as ContestDatabase;
      if (
        parsed &&
        parsed.version === 2 &&
        Array.isArray(parsed.questions) &&
        parsed.questions.length === 120 &&
        Array.isArray(parsed.sessions) &&
        parsed.sessions.some((s) => s.id === MAIN_SESSION_ID)
      ) {
        cachedDb = parsed;
        return cachedDb;
      }
    } catch (err) {
      console.error('Failed to read store.json, initializing fresh database:', err);
    }
  }

  cachedDb = createInitialDatabase();
  saveDatabaseSync(cachedDb);
  return cachedDb;
}

function saveDatabaseSync(db: ContestDatabase) {
  ensureDataDir();
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

/**
 * Atomic queued write lock ensuring concurrent submissions from hundreds of
 * participants never race or corrupt store.json.
 */
export async function withDbTransaction<T>(fn: (db: ContestDatabase) => T | Promise<T>): Promise<T> {
  const prev = writeQueue;
  let release!: () => void;
  writeQueue = new Promise<void>((resolve) => {
    release = resolve;
  });

  await prev;
  try {
    const db = loadDatabase();
    const result = await fn(db);
    saveDatabaseSync(db);
    return result;
  } finally {
    release();
  }
}

export function readDbSnapshot(): ContestDatabase {
  return loadDatabase();
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export function computeUserScoreBreakdown(db: ContestDatabase, userId: string) {
  const userLedger = db.scoreLedger.filter((entry) => entry.userId === userId);
  const ledgerScore = userLedger.reduce((sum, entry) => sum + entry.delta, 0);
  const clampedScore = Math.max(0, Math.min(db.settings.maxScore, ledgerScore));

  const userParticipations = db.participations.filter((p) => p.userId === userId);
  const completedParticipations = userParticipations.filter((p) => p.completedAt !== null);

  let totalCorrect = 0;
  let totalIncorrect = 0;
  let totalUnanswered = 0;

  for (const p of userParticipations) {
    totalCorrect += p.correctCount;
    totalIncorrect += p.incorrectCount;
    totalUnanswered += p.unansweredCount;
  }

  const hasParticipated = userParticipations.length > 0;
  const hasCompletedContest = completedParticipations.length > 0;

  return {
    cumulativeScore: clampedScore,
    completedSessions: completedParticipations.length,
    totalCorrect,
    totalIncorrect,
    totalUnanswered,
    raffleTickets: calculateRaffleTickets(clampedScore),
    raffleEligible: clampedScore >= db.settings.raffleMinScore,
    hasParticipated,
    hasCompletedContest,
  };
}

export function appendAuditLog(
  db: ContestDatabase,
  adminId: string,
  adminName: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string,
) {
  db.auditLogs.unshift({
    id: crypto.randomUUID(),
    adminId,
    adminName,
    action,
    entityType,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 500) {
    db.auditLogs = db.auditLogs.slice(0, 500);
  }
}

export function createUuid(): string {
  return crypto.randomUUID();
}
