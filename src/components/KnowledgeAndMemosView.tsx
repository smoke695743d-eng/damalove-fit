import { useState, type FormEvent } from 'react';
import { BookOpen, Edit3, FileText, Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { Article, Memo, User } from '../types/index.ts';

const KNOWLEDGE_CATEGORIES = [
  'Основы тренировочного процесса',
  'Анатомия',
  'Биомеханика',
  'Принципы прогрессии нагрузок',
  'Восстановление',
  'Основы питания',
  'КБЖУ',
  'Работа с техникой упражнений',
];

interface KnowledgeAndMemosViewProps {
  section: 'knowledge' | 'memos';
  user: User | null;
  articles: Article[];
  memos: Memo[];
  onRefresh: () => Promise<void>;
}

export function KnowledgeAndMemosView({
  section,
  user,
  articles,
  memos,
  onRefresh,
}: KnowledgeAndMemosViewProps) {
  const isAdmin = user?.role === 'ADMIN';

  const [selectedCategory, setSelectedCategory] = useState<string>('Все');
  const [activeArticle, setActiveArticle] = useState<Article | null>(null);
  const [editingArticle, setEditingArticle] = useState<Partial<Article> | null>(null);

  const [activeMemo, setActiveMemo] = useState<Memo | null>(null);
  const [editingMemo, setEditingMemo] = useState<Partial<Memo> | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSaveArticle(e: FormEvent) {
    e.preventDefault();
    if (!editingArticle) return;
    setSaving(true);
    setError('');
    try {
      if (editingArticle.id) {
        await apiRequest(`/api/articles/${editingArticle.id}`, {
          method: 'PUT',
          body: JSON.stringify(editingArticle),
        });
      } else {
        await apiRequest('/api/articles', {
          method: 'POST',
          body: JSON.stringify(editingArticle),
        });
      }
      await onRefresh();
      setEditingArticle(null);
      setActiveArticle(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения статьи.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteArticle(id: number) {
    await apiRequest(`/api/articles/${id}`, { method: 'DELETE' });
    await onRefresh();
    setActiveArticle(null);
  }

  async function handleSaveMemo(e: FormEvent) {
    e.preventDefault();
    if (!editingMemo) return;
    setSaving(true);
    setError('');
    try {
      if (editingMemo.id) {
        await apiRequest(`/api/memos/${editingMemo.id}`, {
          method: 'PUT',
          body: JSON.stringify(editingMemo),
        });
      } else {
        await apiRequest('/api/memos', {
          method: 'POST',
          body: JSON.stringify(editingMemo),
        });
      }
      await onRefresh();
      setEditingMemo(null);
      setActiveMemo(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения памятки.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteMemo(id: number) {
    await apiRequest(`/api/memos/${id}`, { method: 'DELETE' });
    await onRefresh();
    setActiveMemo(null);
  }

  if (section === 'memos') {
    return (
      <div className="space-y-8 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EFE2E6] pb-6">
          <div>
            <p className="text-xs font-medium text-[#7D5862] mb-1.5">Инструкции для клиентов</p>
            <h1 className="font-display text-4xl font-semibold text-[#2D292B]">Памятки</h1>
            <p className="mt-2 text-sm text-[#6E666A]">
              Практические руководства по питанию, взвешиванию продуктов, отчётности и работе с программой.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setError('');
                setEditingMemo({
                  title: '',
                  category: 'Инструкции',
                  content: '',
                  accessTier: 'FREE',
                });
              }}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              <span>Добавить памятку</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {memos.map((memo) => (
            <div
              key={memo.id}
              className="bg-white border border-[#EFE2E6] hover:border-[#D8A4B0] rounded-xl p-6 flex flex-col justify-between transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-medium text-[#7D5862]">{memo.category}</span>
                  <FileText className="w-4 h-4 text-[#997780]" strokeWidth={1.5} />
                </div>
                <h3 className="text-base font-semibold text-[#2D292B] leading-snug">{memo.title}</h3>
                <p className="mt-3 text-sm text-[#6E666A] leading-relaxed line-clamp-4 whitespace-pre-line">
                  {memo.content}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-[#F4EAED] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setActiveMemo(memo)}
                  className="text-xs font-medium text-[#7D5862] hover:text-[#2D292B] underline cursor-pointer"
                >
                  Читать полностью
                </button>
                {isAdmin && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setEditingMemo(memo);
                      }}
                      aria-label="Редактировать памятку"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMemo(memo.id)}
                      aria-label="Удалить памятку"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8A5460] hover:bg-[#FAF1F3] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {activeMemo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/35 backdrop-blur-xs p-4">
            <div className="w-full max-w-2xl bg-white rounded-xl p-6 sm:p-8 border border-[#EFE2E6] max-h-[85vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-4 mb-5">
                <div>
                  <p className="text-xs font-medium text-[#7D5862] mb-1">{activeMemo.category}</p>
                  <h2 className="font-display text-3xl font-semibold text-[#2D292B]">
                    {activeMemo.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveMemo(null)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
              <div className="text-sm sm:text-base text-[#4A4346] leading-relaxed whitespace-pre-line">
                {activeMemo.content}
              </div>
            </div>
          </div>
        )}

        {editingMemo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/35 backdrop-blur-xs p-4">
            <div className="w-full max-w-xl bg-white rounded-xl p-6 sm:p-8 border border-[#EFE2E6]">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-display text-2xl font-semibold text-[#2D292B]">
                  {editingMemo.id ? 'Редактировать памятку' : 'Новая памятка'}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingMemo(null)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
              <form onSubmit={handleSaveMemo} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">Заголовок</label>
                  <input
                    type="text"
                    required
                    value={editingMemo.title || ''}
                    onChange={(e) => setEditingMemo({ ...editingMemo, title: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">Раздел</label>
                  <input
                    type="text"
                    required
                    value={editingMemo.category || ''}
                    onChange={(e) => setEditingMemo({ ...editingMemo, category: e.target.value })}
                    placeholder="Питание, Тренировки, Восстановление..."
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">
                    Текст инструкции
                  </label>
                  <textarea
                    rows={7}
                    required
                    value={editingMemo.content || ''}
                    onChange={(e) => setEditingMemo({ ...editingMemo, content: e.target.value })}
                    className="w-full p-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  />
                </div>
                {error && <p className="text-sm text-[#7D4B57]">{error}</p>}
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full h-11 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
                >
                  {saving ? 'Сохранение...' : 'Сохранить памятку'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // KNOWLEDGE BASE SECTION — Pure clean editorial cards without decorative images
  const filteredArticles =
    selectedCategory === 'Все'
      ? articles
      : articles.filter((a) => a.category === selectedCategory);

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EFE2E6] pb-6">
        <div>
          <p className="text-xs font-medium text-[#7D5862] mb-1.5">Обучающие материалы</p>
          <h1 className="font-display text-4xl font-semibold text-[#2D292B]">База знаний</h1>
          <p className="mt-2 text-sm text-[#6E666A]">
            Системный подход к анатомии, биомеханике, прогрессии нагрузок, питанию и восстановлению.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setError('');
              setEditingArticle({
                category: KNOWLEDGE_CATEGORIES[0],
                title: '',
                summary: '',
                content: '',
                coverUrl: '',
                accessTier: 'FREE',
                isPublished: true,
              });
            }}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
            <span>Добавить статью</span>
          </button>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('Все')}
          className={`h-9 px-4 rounded-xl text-xs font-medium transition-colors border whitespace-nowrap cursor-pointer ${
            selectedCategory === 'Все'
              ? 'bg-[#E5BAC4] border-[#D8A4B0] text-[#2D292B]'
              : 'bg-white border-[#EFE2E6] text-[#6E666A] hover:border-[#D8A4B0] hover:text-[#2D292B]'
          }`}
        >
          Все темы ({articles.length})
        </button>
        {KNOWLEDGE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`h-9 px-4 rounded-xl text-xs font-medium transition-colors border whitespace-nowrap cursor-pointer ${
              selectedCategory === cat
                ? 'bg-[#E5BAC4] border-[#D8A4B0] text-[#2D292B]'
                : 'bg-white border-[#EFE2E6] text-[#6E666A] hover:border-[#D8A4B0] hover:text-[#2D292B]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Articles Grid */}
      {filteredArticles.length === 0 ? (
        <div className="bg-white border border-[#EFE2E6] rounded-xl p-10 text-center">
          <BookOpen className="w-7 h-7 text-[#997780] mx-auto mb-2" strokeWidth={1.5} />
          <p className="text-sm text-[#6E666A]">В этой категории пока нет статей.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredArticles.map((art) => (
            <div
              key={art.id}
              className="bg-white border border-[#EFE2E6] hover:border-[#D8A4B0] rounded-xl p-6 flex flex-col justify-between transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <p className="text-xs font-medium text-[#7D5862]">{art.category}</p>
                  <BookOpen className="w-4 h-4 text-[#997780] shrink-0" strokeWidth={1.5} />
                </div>
                <h3 className="text-base font-semibold text-[#2D292B] leading-snug">
                  {art.title}
                </h3>
                <p className="mt-2.5 text-sm text-[#6E666A] line-clamp-3 leading-relaxed">
                  {art.summary || art.content}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-[#F4EAED] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setActiveArticle(art)}
                  className="text-xs font-medium text-[#7D5862] hover:text-[#2D292B] underline cursor-pointer"
                >
                  Читать статью
                </button>
                {isAdmin && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setEditingArticle(art);
                      }}
                      aria-label="Редактировать статью"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteArticle(art.id)}
                      aria-label="Удалить статью"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8A5460] hover:bg-[#FAF1F3] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Read Article Modal */}
      {activeArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/35 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl bg-white rounded-xl p-6 sm:p-8 border border-[#EFE2E6] max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-medium text-[#7D5862] mb-1.5">
                  {activeArticle.category}
                </p>
                <h2 className="font-display text-3xl font-semibold text-[#2D292B] leading-tight">
                  {activeArticle.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="text-sm sm:text-base text-[#4A4346] leading-relaxed whitespace-pre-line">
              {activeArticle.content}
            </div>
          </div>
        </div>
      )}

      {/* Edit/Create Article Modal */}
      {editingArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/35 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl bg-white rounded-xl p-6 sm:p-8 border border-[#EFE2E6] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl font-semibold text-[#2D292B]">
                {editingArticle.id ? 'Редактировать статью' : 'Новая статья в базу знаний'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingArticle(null)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <form onSubmit={handleSaveArticle} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">Категория</label>
                <select
                  value={editingArticle.category || KNOWLEDGE_CATEGORIES[0]}
                  onChange={(e) => setEditingArticle({ ...editingArticle, category: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                >
                  {KNOWLEDGE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">Заголовок</label>
                <input
                  type="text"
                  required
                  value={editingArticle.title || ''}
                  onChange={(e) => setEditingArticle({ ...editingArticle, title: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">
                  Краткое описание (лид)
                </label>
                <input
                  type="text"
                  value={editingArticle.summary || ''}
                  onChange={(e) => setEditingArticle({ ...editingArticle, summary: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">Текст статьи</label>
                <textarea
                  rows={8}
                  required
                  value={editingArticle.content || ''}
                  onChange={(e) => setEditingArticle({ ...editingArticle, content: e.target.value })}
                  className="w-full p-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                />
              </div>
              {error && <p className="text-sm text-[#7D4B57]">{error}</p>}
              <button
                type="submit"
                disabled={saving}
                className="w-full h-11 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
              >
                {saving ? 'Сохранение...' : 'Опубликовать статью'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
