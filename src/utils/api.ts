import type {
  ActiveAttemptState,
  DashboardPayload,
  SubmitAnswerResponse,
  UserPublicProfile,
} from '../types/contest.ts';

// Keep auth tokens strictly in JS memory (never localStorage) for security.
let participantToken: string | null = null;
let adminToken: string | null = null;

export function setParticipantToken(token: string | null) {
  participantToken = token;
}

export function getParticipantToken(): string | null {
  return participantToken;
}

export function setAdminToken(token: string | null) {
  adminToken = token;
}

export function getAdminToken(): string | null {
  return adminToken;
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json') ? await res.json() : null;
  if (!res.ok) {
    const errMsg =
      (payload && typeof payload.error === 'string' && payload.error) ||
      'خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.';
    const error = new Error(errMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return payload as T;
}

export const api = {
  getDashboard: () => requestJson<DashboardPayload>('/api/dashboard', {}, participantToken),

  authEitaa: (initData: string) =>
    requestJson<{
      registered: boolean;
      token?: string;
      participant?: UserPublicProfile;
      verifiedEitaa?: { eitaaUserId: string; firstName: string; lastName: string };
    }>('/api/auth/eitaa', {
      method: 'POST',
      body: JSON.stringify({ initData }),
    }),

  registerParticipant: (input: {
    firstName: string;
    lastName: string;
    phoneNumber: string;
    consentAccepted: boolean;
    initData?: string;
  }) =>
    requestJson<{
      token: string;
      isNew: boolean;
      participant: UserPublicProfile;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  logoutParticipant: () =>
    requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, participantToken),

  getProfile: () =>
    requestJson<{
      participant: UserPublicProfile;
      stats: {
        cumulativeScore: number;
        completedSessions: number;
        totalCorrect: number;
        totalIncorrect: number;
        totalUnanswered: number;
        raffleTickets: number;
        raffleEligible: boolean;
      };
      history: Array<{
        sessionId: string;
        titleFa: string;
        weekdayFa: string;
        slot: 'morning' | 'night';
        status: string;
        participated: boolean;
        completed: boolean;
        score: number;
        correctCount: number;
        incorrectCount: number;
        unansweredCount: number;
        completedAt: string | null;
      }>;
    }>('/api/profile', {}, participantToken),

  startSession: (sessionId: string) =>
    requestJson<ActiveAttemptState>(
      `/api/game/sessions/${sessionId}/start`,
      { method: 'POST' },
      participantToken,
    ),

  getSessionState: (sessionId: string) =>
    requestJson<ActiveAttemptState>(
      `/api/game/sessions/${sessionId}/state`,
      {},
      participantToken,
    ),

  submitAnswer: (sessionId: string, questionId: string, selectedOptionId: string | null) =>
    requestJson<SubmitAnswerResponse>(
      `/api/game/sessions/${sessionId}/answer`,
      {
        method: 'POST',
        body: JSON.stringify({ questionId, selectedOptionId }),
      },
      participantToken,
    ),

  // Admin endpoints
  adminAuthStatus: () =>
    requestJson<{ requiresSetup: boolean; envConfigured: boolean }>('/api/admin/auth/status'),

  adminClaim: (fullName: string, password: string) =>
    requestJson<{ token: string; admin: { id: string; fullName: string; role: string } }>(
      '/api/admin/auth/claim',
      { method: 'POST', body: JSON.stringify({ fullName, password }) },
    ),

  adminLogin: (password: string) =>
    requestJson<{ token: string; admin: { id: string; fullName: string; role: string } }>(
      '/api/admin/auth/login',
      { method: 'POST', body: JSON.stringify({ password }) },
    ),

  adminLogout: () =>
    requestJson<{ ok: boolean }>('/api/admin/auth/logout', { method: 'POST' }, adminToken),

  adminOverview: () => requestJson<any>('/api/admin/overview', {}, adminToken),

  adminParticipants: (search = '') =>
    requestJson<any>(
      `/api/admin/participants?search=${encodeURIComponent(search)}`,
      {},
      adminToken,
    ),

  adminQuestions: (params: Record<string, string>) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => Boolean(v)),
    ).toString();
    return requestJson<any>(`/api/admin/questions${qs ? `?${qs}` : ''}`, {}, adminToken);
  },

  adminCreateQuestion: (payload: any) =>
    requestJson<any>(
      '/api/admin/questions',
      { method: 'POST', body: JSON.stringify(payload) },
      adminToken,
    ),

  adminUpdateQuestion: (id: string, payload: any) =>
    requestJson<any>(
      `/api/admin/questions/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      adminToken,
    ),

  adminSwapQuestion: (payload: {
    sessionId: string;
    activeQuestionId: string;
    reserveQuestionId: string;
  }) =>
    requestJson<any>(
      '/api/admin/questions/swap',
      { method: 'POST', body: JSON.stringify(payload) },
      adminToken,
    ),

  adminSchedule: () => requestJson<any>('/api/admin/schedule', {}, adminToken),

  adminUpdateSchedule: (payload: any) =>
    requestJson<any>(
      '/api/admin/schedule',
      { method: 'PUT', body: JSON.stringify(payload) },
      adminToken,
    ),

  adminScores: (sessionId = '') =>
    requestJson<any>(
      `/api/admin/scores${sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ''}`,
      {},
      adminToken,
    ),

  adminCorrectScore: (payload: { userId: string; delta: number; reason: string }) =>
    requestJson<any>(
      '/api/admin/scores/correct',
      { method: 'POST', body: JSON.stringify(payload) },
      adminToken,
    ),

  adminRaffleSummary: () => requestJson<any>('/api/admin/raffle/summary', {}, adminToken),

  adminRaffleGenerate: (forceFinalize = false) =>
    requestJson<any>(
      '/api/admin/raffle/generate',
      { method: 'POST', body: JSON.stringify({ forceFinalize }) },
      adminToken,
    ),

  adminRaffleDraw: (winnerCount: number) =>
    requestJson<any>(
      '/api/admin/raffle/draw',
      { method: 'POST', body: JSON.stringify({ winnerCount }) },
      adminToken,
    ),

  adminAuditLogs: () => requestJson<any>('/api/admin/audit-logs', {}, adminToken),

  adminUpdateSettings: (payload: any) =>
    requestJson<any>(
      '/api/admin/settings',
      { method: 'PUT', body: JSON.stringify(payload) },
      adminToken,
    ),

  downloadAdminExport: async (
    type: 'participants-csv' | 'winners-csv' | 'report-doc' | 'backup-json',
    filename: string,
  ) => {
    const res = await fetch(`/api/admin/export/${type}`, {
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
    });
    if (!res.ok) throw new Error('دریافت فایل خروجی با خطا مواجه شد.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
