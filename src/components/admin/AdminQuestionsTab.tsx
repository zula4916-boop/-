import { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, Edit3, Plus, Search, X } from 'lucide-react';
import type {
  DifficultyLevel,
  QuestionCategory,
  QuestionRecord,
  ReviewStatus,
  SessionView,
} from '../../types/contest.ts';
import { api } from '../../utils/api.ts';
import {
  CATEGORIES,
  DIFFICULTY_LABELS_FA,
  REVIEW_STATUS_LABELS_FA,
  toPersianDigits,
} from '../../utils/contestRules.ts';

interface AdminQuestionsTabProps {
  sessions: SessionView[];
  onRefreshOverview: () => void;
}

export function AdminQuestionsTab({ sessions, onRefreshOverview }: AdminQuestionsTabProps) {
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [reviewStatus, setReviewStatus] = useState('');
  const [pool, setPool] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<QuestionRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Swap modal state
  const [swapTarget, setSwapTarget] = useState<QuestionRecord | null>(null);
  const [swapReserveId, setSwapReserveId] = useState('');
  const [allReserves, setAllReserves] = useState<QuestionRecord[]>([]);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.adminQuestions({ category, difficulty, reviewStatus, pool, search });
      setQuestions(res.questions ?? []);
      setTotal(res.total ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت پرسش‌ها.');
    } finally {
      setLoading(false);
    }
  }, [category, difficulty, pool, reviewStatus, search]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const handleApproveQuick = async (q: QuestionRecord) => {
    setError(null);
    try {
      await api.adminUpdateQuestion(q.id, { reviewStatus: 'approved' });
      setNotice(`پرسش ${q.code} با موفقیت تأیید شد.`);
      await loadQuestions();
      onRefreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در تأیید پرسش.');
    }
  };

  const openSwapModal = async (activeQ: QuestionRecord) => {
    setSwapTarget(activeQ);
    setSwapReserveId('');
    const res = await api.adminQuestions({ pool: 'reserve', category: activeQ.category });
    setAllReserves(res.questions ?? []);
  };

  const confirmSwap = async () => {
    if (!swapTarget || !swapTarget.assignedSessionId || !swapReserveId) return;
    setError(null);
    try {
      await api.adminSwapQuestion({
        sessionId: swapTarget.assignedSessionId,
        activeQuestionId: swapTarget.id,
        reserveQuestionId: swapReserveId,
      });
      setNotice(`پرسش ${swapTarget.code} با پرسش ذخیره جایگزین شد.`);
      setSwapTarget(null);
      await loadQuestions();
      onRefreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در جایگزینی پرسش.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#064638]">
            مدیریت بانک پرسش‌ها ({toPersianDigits(total)} پرسش)
          </h2>
          <p className="text-xs text-[#4C6B61]">
            ۴۰ پرسش فعال در مسابقه و ۸۰ پرسش ذخیره جهت جایگزینی کنترل‌شده (منابع معتبر شیعی)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreating(true);
            setEditing({
              id: '',
              code: 'جدید',
              category: 'revelation_mabaath',
              pool: 'reserve',
              difficulty: 'medium',
              text: '',
              options: [
                { id: 'A', text: '' },
                { id: 'B', text: '' },
                { id: 'C', text: '' },
                { id: 'D', text: '' },
              ],
              correctOptionId: 'A',
              explanation: '',
              source: '',
              reviewStatus: 'pending',
              assignedSessionId: null,
              active: true,
              updatedAt: new Date().toISOString(),
            });
          }}
          className="px-4 py-2 rounded-xl bg-[#075B4B] hover:bg-[#064638] text-white text-xs font-bold inline-flex items-center gap-1.5 self-start"
        >
          <Plus className="w-4 h-4" />
          <span>افزودن پرسش جدید</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-900 font-medium">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-800 font-medium">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#6B857C] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو در متن یا منبع..."
            className="w-full h-10 pr-9 pl-3 rounded-xl border border-[#075B4B]/18 bg-white/90 text-xs focus:outline-none focus:ring-2 focus:ring-[#075B4B]"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#075B4B]/18 bg-white/90 text-xs"
        >
          <option value="">همه دسته‌بندی‌ها</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.shortFa}
            </option>
          ))}
        </select>
        <select
          value={pool}
          onChange={(e) => setPool(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#075B4B]/18 bg-white/90 text-xs"
        >
          <option value="">همه بانک‌ها (فعال و ذخیره)</option>
          <option value="active">فعال (۴۰ پرسش)</option>
          <option value="reserve">ذخیره (۸۰ پرسش)</option>
        </select>
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#075B4B]/18 bg-white/90 text-xs"
        >
          <option value="">همه سطوح سختی</option>
          <option value="easy">آسان</option>
          <option value="medium">متوسط</option>
          <option value="challenging">چالشی</option>
        </select>
        <select
          value={reviewStatus}
          onChange={(e) => setReviewStatus(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#075B4B]/18 bg-white/90 text-xs"
        >
          <option value="">همه وضعیت‌های بررسی</option>
          <option value="approved">تأیید شده</option>
          <option value="pending">در انتظار بررسی</option>
          <option value="draft">پیش‌نویس</option>
        </select>
      </div>

      {/* Question List */}
      <div className="space-y-2.5 max-h-[560px] overflow-y-auto pl-1">
        {loading ? (
          <div className="py-10 text-center text-xs text-[#4C6B61]">در حال بارگذاری...</div>
        ) : questions.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#4C6B61]">پرسشی با این فیلتر یافت نشد.</div>
        ) : (
          questions.map((q) => {
            const cat = CATEGORIES.find((c) => c.id === q.category);
            const assignedSession = sessions.find((s) => s.id === q.assignedSessionId);
            return (
              <article
                key={q.id}
                className="rounded-2xl bg-white/85 border border-[#075B4B]/12 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4C6B61]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#075B4B]">{q.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{cat?.shortFa ?? q.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{DIFFICULTY_LABELS_FA[q.difficulty]}</span>
                    <span aria-hidden="true">·</span>
                    <span className={q.pool === 'active' ? 'text-[#075B4B] font-semibold' : 'text-[#8C7032]'}>
                      {q.pool === 'active'
                        ? `فعال (${assignedSession?.titleFa ?? ''})`
                        : 'ذخیره'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        q.reviewStatus === 'approved'
                          ? 'text-emerald-700 font-semibold'
                          : 'text-amber-700 font-semibold'
                      }
                    >
                      {REVIEW_STATUS_LABELS_FA[q.reviewStatus]}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {q.reviewStatus !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleApproveQuick(q)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1 hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        تأیید
                      </button>
                    )}
                    {q.pool === 'active' && q.assignedSessionId && (
                      <button
                        type="button"
                        onClick={() => openSwapModal(q)}
                        className="px-2.5 py-1 rounded-lg bg-[#EAD9A6]/45 text-[#064638] font-semibold inline-flex items-center gap-1 hover:bg-[#EAD9A6]/70"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        جایگزینی
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCreating(false);
                        setEditing(q);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#DDEFE7] text-[#075B4B] font-semibold inline-flex items-center gap-1 hover:bg-[#c8e4d8]"
                    >
                      <Edit3 className="w-3 h-3" />
                      ویرایش
                    </button>
                  </div>
                </div>

                <div className="text-sm font-bold text-[#064638] leading-snug">{q.text}</div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  {q.options.map((opt) => (
                    <div
                      key={opt.id}
                      className={`px-3 py-1.5 rounded-lg border ${
                        opt.id === q.correctOptionId
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                          : 'bg-[#F8FAF8] border-transparent text-[#3D5950]'
                      }`}
                    >
                      {opt.id}. {opt.text}
                    </div>
                  ))}
                </div>

                <div className="text-[11px] text-[#4C6B61] pt-1 border-t border-[#075B4B]/8">
                  <strong className="text-[#064638]">منبع:</strong> {q.source} ·{' '}
                  <strong className="text-[#064638]">توضیح:</strong> {q.explanation}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Edit / Create Question Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl border border-[#D4AF62]/40">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#064638]">
                {creating ? 'افزودن پرسش جدید' : `ویرایش پرسش ${editing.code}`}
              </h3>
              <button
                type="button"
                aria-label="بستن"
                onClick={() => setEditing(null)}
                className="w-8 h-8 rounded-lg hover:bg-[#DDEFE7] flex items-center justify-center text-[#075B4B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-[#064638]">دسته‌بندی</span>
                  <select
                    value={editing.category}
                    disabled={!creating}
                    onChange={(e) =>
                      setEditing({ ...editing, category: e.target.value as QuestionCategory })
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-[#075B4B]/20"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortFa}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#064638]">سطح دشواری</span>
                  <select
                    value={editing.difficulty}
                    onChange={(e) =>
                      setEditing({ ...editing, difficulty: e.target.value as DifficultyLevel })
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-[#075B4B]/20"
                  >
                    <option value="easy">آسان</option>
                    <option value="medium">متوسط</option>
                    <option value="challenging">چالشی</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#064638]">وضعیت بررسی</span>
                  <select
                    value={editing.reviewStatus}
                    onChange={(e) =>
                      setEditing({ ...editing, reviewStatus: e.target.value as ReviewStatus })
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-[#075B4B]/20"
                  >
                    <option value="approved">تأیید شده</option>
                    <option value="pending">در انتظار بررسی</option>
                    <option value="draft">پیش‌نویس</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-[#064638]">متن پرسش</span>
                <textarea
                  rows={2}
                  value={editing.text}
                  onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#075B4B]/20"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {editing.options.map((opt, idx) => (
                  <label key={opt.id} className="block space-y-1">
                    <span className="font-semibold text-[#064638]">
                      گزینه {opt.id} {editing.correctOptionId === opt.id ? '(پاسخ صحیح)' : ''}
                    </span>
                    <input
                      type="text"
                      value={opt.text}
                      onChange={(e) => {
                        const updated = [...editing.options];
                        updated[idx] = { ...opt, text: e.target.value };
                        setEditing({ ...editing, options: updated });
                      }}
                      className="w-full h-10 px-3 rounded-xl border border-[#075B4B]/20"
                    />
                  </label>
                ))}
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-[#064638]">گزینه صحیح</span>
                <select
                  value={editing.correctOptionId}
                  onChange={(e) => setEditing({ ...editing, correctOptionId: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#075B4B]/20"
                >
                  <option value="A">گزینه A</option>
                  <option value="B">گزینه B</option>
                  <option value="C">گزینه C</option>
                  <option value="D">گزینه D</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[#064638]">توضیح آموزشی کوتاه</span>
                <textarea
                  rows={2}
                  value={editing.explanation}
                  onChange={(e) => setEditing({ ...editing, explanation: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#075B4B]/20"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[#064638]">منبع تاریخی</span>
                <input
                  type="text"
                  value={editing.source}
                  onChange={(e) => setEditing({ ...editing, source: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#075B4B]/20"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-[#075B4B]/20 text-xs font-semibold text-[#064638]"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    if (creating) {
                      await api.adminCreateQuestion(editing);
                      setNotice('پرسش جدید در بانک ذخیره اضافه شد.');
                    } else {
                      await api.adminUpdateQuestion(editing.id, editing);
                      setNotice(`پرسش ${editing.code} به‌روزرسانی شد.`);
                    }
                    setEditing(null);
                    await loadQuestions();
                    onRefreshOverview();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'ذخیره پرسش ناموفق بود.');
                  }
                }}
                className="px-5 py-2 rounded-xl bg-[#075B4B] hover:bg-[#064638] text-white text-xs font-bold"
              >
                ذخیره تغییرات
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Swap Modal */}
      {swapTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-[#D4AF62]/40">
            <h3 className="text-lg font-bold text-[#064638]">
              جایگزینی پرسش {swapTarget.code} با پرسش ذخیره
            </h3>
            <p className="text-xs text-[#4C6B61] leading-relaxed">{swapTarget.text}</p>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[#064638]">انتخاب پرسش ذخیره هم‌دسته:</span>
              <select
                value={swapReserveId}
                onChange={(e) => setSwapReserveId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#075B4B]/20"
              >
                <option value="">یک پرسش ذخیره انتخاب کنید...</option>
                {allReserves.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} — {r.text.slice(0, 55)}...
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSwapTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#075B4B]/20 text-xs font-semibold"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={!swapReserveId}
                onClick={confirmSwap}
                className="px-5 py-2 rounded-xl bg-[#075B4B] disabled:opacity-50 text-white text-xs font-bold"
              >
                تأیید جایگزینی
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
