export type QuestionCategory =
  | 'birth_childhood'
  | 'family_ancestry'
  | 'youth_before_prophethood'
  | 'revelation_mabaath'
  | 'early_mission'
  | 'companions_events'
  | 'ethics_character'
  | 'hijrah_final_years';

export type DifficultyLevel = 'easy' | 'medium' | 'challenging';
export type ReviewStatus = 'approved' | 'pending' | 'draft';
export type SessionSlot = 'morning' | 'night';
export type SessionStatus = 'upcoming' | 'active' | 'closed' | 'paused';
export type QuestionPool = 'active' | 'reserve';

export interface CategoryMeta {
  id: QuestionCategory;
  titleFa: string;
  shortFa: string;
  descriptionFa: string;
  sessionIndex: number; // 0..7 default mapping
}

export interface AnswerOption {
  id: string; // 'A' | 'B' | 'C' | 'D'
  text: string;
}

export interface QuestionRecord {
  id: string;
  code: string; // e.g., Q-001
  category: QuestionCategory;
  pool: QuestionPool;
  difficulty: DifficultyLevel;
  text: string;
  options: AnswerOption[];
  correctOptionId: string;
  explanation: string;
  source: string;
  reviewStatus: ReviewStatus;
  assignedSessionId: string | null;
  active: boolean;
  updatedAt: string;
}

export interface PublicQuestion {
  id: string;
  orderIndex: number;
  category: QuestionCategory;
  categoryTitleFa: string;
  difficulty: DifficultyLevel;
  text: string;
  options: AnswerOption[];
}

export interface ContestSettings {
  id: string;
  title: string;
  subtitle: string;
  mainMessage: string;
  organizerName: string;
  organizerSubtitle: string;
  startDate: string; // YYYY-MM-DD (Saturday in Asia/Tehran)
  endDate: string; // YYYY-MM-DD (Tuesday in Asia/Tehran)
  openTime: string; // 01:00
  closeTime: string; // 23:59
  opensAtIso: string;
  closesAtIso: string;
  extensionMinutes: number;
  timezone: string;
  questionDurationSeconds: number; // 25 seconds
  questionsPerSession: number; // 40 questions total
  maxScore: number; // 40
  raffleMinScore: number; // 30
  maxRaffleTickets: number; // 1 entry for 30+
  emergencyPause: boolean;
  defaultSessionCloseMinutes: number | null;
  contactInfo: string;
  rulesText: string[];
  feedbackFormUrl: string;
  accentTheme: string;
  raffleFinalized: boolean;
  raffleFinalizedAt: string | null;
}

export interface ContestDayRecord {
  id: string;
  dayNumber: number; // 1..4
  weekdayFa: string; // شنبه، یکشنبه، دوشنبه، سه‌شنبه
  date: string; // YYYY-MM-DD
  titleFa: string;
  themeFa: string;
}

export interface SessionRecord {
  id: string;
  dayId: string;
  dayNumber: number;
  sessionIndex: number;
  slot: SessionSlot;
  titleFa: string;
  weekdayFa: string;
  date: string;
  openTime: string; // HH:mm in Asia/Tehran
  closeTime: string; // HH:mm in Asia/Tehran
  extensionMinutes: number;
  opensAtIso: string;
  closesAtIso: string;
  manualStatus: 'auto' | 'active' | 'closed' | 'paused';
  questionIds: string[]; // 40 active question IDs on main contest session
  updatedAt: string;
}

export interface SessionView extends SessionRecord {
  computedStatus: SessionStatus;
  statusMessageFa: string;
  participation?: {
    completed: boolean;
    startedAt: string;
    completedAt: string | null;
    score: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    answeredCount: number;
  } | null;
}

export interface UserRecord {
  id: string;
  eitaaUserId: string;
  eitaaVerified: boolean;
  authMethod: 'eitaa_sdk' | 'phone_verification';
  firstName: string;
  lastName: string;
  phoneNumber: string;
  phoneVerified: boolean;
  registeredAt: string;
  lastLoginAt: string;
}

export interface UserPublicProfile {
  id: string;
  eitaaUserId: string;
  eitaaVerified: boolean;
  authMethod: 'eitaa_sdk' | 'phone_verification';
  firstName: string;
  lastName: string;
  phoneNumber: string; // returned ONLY to account owner or admin
  registeredAt: string;
}

export interface AttemptAnswerRecord {
  questionId: string;
  selectedOptionId: string | null;
  optionOrder: string[];
  correctOptionId: string;
  isCorrect: boolean;
  isUnanswered: boolean;
  pointsAwarded: number;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
}

export interface AttemptRecord {
  id: string;
  userId: string;
  sessionId: string;
  questionOrder: string[];
  optionOrders: Record<string, string[]>;
  currentIndex: number;
  currentQuestionStartedAt: string | null;
  currentQuestionExpiresAt: string | null;
  answers: AttemptAnswerRecord[];
  startedAt: string;
  completedAt: string | null;
  status: 'in_progress' | 'completed';
  score: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
}

export interface ScoreLedgerEntry {
  id: string;
  userId: string;
  sessionId: string | null;
  attemptId: string | null;
  delta: number;
  entryType: 'session_answer' | 'admin_correction';
  reason: string;
  actorAdminId: string | null;
  createdAt: string;
}

export interface RaffleTicketRecord {
  id: string;
  userId: string;
  finalScore: number;
  ticketCount: number;
  generatedAt: string;
  drawBatchId: string;
}

export interface RaffleWinnerRecord {
  ticketNumber: string;
  userId: string;
  fullName: string;
  maskedPhone: string;
  finalScore: number;
  rank: number;
}

export interface RaffleDrawRecord {
  id: string;
  drawnAt: string;
  eligibleCount: number;
  totalTickets: number;
  winnerCount: number;
  seedHash: string;
  actorAdminName: string;
  winners: RaffleWinnerRecord[];
}

export interface AdminAuditLog {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface UserConsentRecord {
  id: string;
  userId: string;
  consentVersion: string;
  accepted: boolean;
  acceptedAt: string;
  userAgent: string;
}

export interface DashboardPayload {
  serverTimeIso: string;
  settings: ContestSettings;
  days: ContestDayRecord[];
  sessions: SessionView[];
  participant: UserPublicProfile | null;
  stats: {
    cumulativeScore: number;
    maxScore: number;
    completedSessions: number;
    totalSessions: number;
    totalCorrect: number;
    totalIncorrect: number;
    totalUnanswered: number;
    raffleEligible: boolean;
    raffleTickets: number;
    currentDayNumber: number;
    allSessionsClosed: boolean;
    hasParticipated: boolean;
    hasCompletedContest: boolean;
  };
  nextUpcomingSession: SessionView | null;
  activeSession: SessionView | null;
}

export interface ActiveAttemptState {
  serverTimeIso: string;
  attemptId: string;
  sessionId: string;
  sessionTitleFa: string;
  status: 'in_progress' | 'completed';
  currentIndex: number;
  totalQuestions: number;
  score: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  question: PublicQuestion | null;
  questionStartedAt: string | null;
  questionExpiresAt: string | null;
  remainingSeconds: number;
  completedAt: string | null;
}

export interface SubmitAnswerResponse {
  serverTimeIso: string;
  questionId: string;
  selectedOptionId: string | null;
  correctOptionId: string;
  isCorrect: boolean;
  isUnanswered: boolean;
  pointsAwarded: number;
  explanation: string;
  source: string;
  sessionScore: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  nextIndex: number;
  completed: boolean;
  cumulativeScore?: number;
  raffleTickets?: number;
}
