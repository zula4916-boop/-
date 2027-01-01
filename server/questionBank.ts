import type { QuestionCategory, QuestionRecord } from '../src/types/contest.ts';
import { MAIN_SESSION_ID } from '../src/utils/contestRules.ts';
import { QUESTIONS_PART_1 } from './questionsPart1.ts';
import { QUESTIONS_PART_2 } from './questionsPart2.ts';

const LETTERS = ['A', 'B', 'C', 'D'] as const;

/**
 * Builds EXACTLY 120 unique Shia/Iranian-sourced Persian questions:
 * - 40 active questions assigned to the single main contest (`main-contest`): 5 per category × 8 categories
 * - 80 reserve questions for admin-controlled swaps: 10 per category × 8 categories
 */
export function buildSeedQuestionBank(): QuestionRecord[] {
  const all = [...QUESTIONS_PART_1, ...QUESTIONS_PART_2];
  const nowIso = new Date().toISOString();

  // Group by category preserving balanced difficulty mix
  const byCategory = new Map<QuestionCategory, typeof all>();
  for (const q of all) {
    const arr = byCategory.get(q.category) ?? [];
    arr.push(q);
    byCategory.set(q.category, arr);
  }

  const selected: QuestionRecord[] = [];
  let codeNum = 1;

  for (const [, list] of byCategory.entries()) {
    // Prefer approved questions first for the 5 active slots per category
    const activeCandidates = list.filter((q) => q.pool === 'active' && q.reviewStatus === 'approved');
    const otherActive = list.filter((q) => q.pool === 'active' && q.reviewStatus !== 'approved');
    const reserveCandidates = list.filter((q) => q.pool === 'reserve');

    const pickedActive = [...activeCandidates, ...otherActive].slice(0, 5);
    const pickedActiveCodes = new Set(pickedActive.map((q) => q.code));
    const remaining = [...reserveCandidates, ...list.filter((q) => !pickedActiveCodes.has(q.code))];
    const pickedReserve: typeof all = [];
    const seen = new Set<string>(pickedActiveCodes);
    for (const q of remaining) {
      if (pickedReserve.length >= 10) break;
      if (seen.has(q.code)) continue;
      seen.add(q.code);
      pickedReserve.push(q);
    }

    for (const q of pickedActive) {
      const code = `Q-${String(codeNum++).padStart(3, '0')}`;
      selected.push({
        id: `q-${code.toLowerCase()}`,
        code,
        category: q.category,
        pool: 'active',
        difficulty: q.difficulty,
        text: q.text,
        options: q.options.map((text, idx) => ({ id: LETTERS[idx], text })),
        correctOptionId: LETTERS[q.correctIndex],
        explanation: q.explanation,
        source: q.source,
        reviewStatus: q.reviewStatus,
        assignedSessionId: MAIN_SESSION_ID,
        active: true,
        updatedAt: nowIso,
      });
    }

    for (const q of pickedReserve) {
      const code = `Q-${String(codeNum++).padStart(3, '0')}`;
      selected.push({
        id: `q-${code.toLowerCase()}`,
        code,
        category: q.category,
        pool: 'reserve',
        difficulty: q.difficulty,
        text: q.text,
        options: q.options.map((text, idx) => ({ id: LETTERS[idx], text })),
        correctOptionId: LETTERS[q.correctIndex],
        explanation: q.explanation,
        source: q.source,
        reviewStatus: q.reviewStatus,
        assignedSessionId: null,
        active: true,
        updatedAt: nowIso,
      });
    }
  }

  return selected;
}
