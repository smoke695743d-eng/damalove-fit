import { useMemo, useState } from 'react';
import {
  Activity,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Compass,
  Flame,
  Layers,
  LayoutGrid,
  Move,
  PlayCircle,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Target,
  Zap,
  X,
} from 'lucide-react';
import type { Category, Exercise } from '../types/index.ts';

interface LibraryViewProps {
  categories: Category[];
  exercises: Exercise[];
  initialSearch?: string;
  savedExerciseIds?: number[];
  onOpenExercise: (exerciseId: number) => void;
}

function getCategoryIcon(slug: string, name: string) {
  const key = `${slug} ${name}`.toLowerCase();
  if (key.includes('спин')) return Layers;
  if (key.includes('груд')) return Shield;
  if (key.includes('плеч')) return Compass;
  if (key.includes('бицепс бедра')) return Activity;
  if (key.includes('бицепс')) return Activity;
  if (key.includes('трицепс')) return Zap;
  if (key.includes('ягодиц')) return Sparkles;
  if (key.includes('квадрицепс')) return Flame;
  if (key.includes('приводящ')) return Move;
  if (key.includes('икр')) return Target;
  return Activity;
}

export function LibraryView({
  categories,
  exercises,
  initialSearch = '',
  savedExerciseIds = [],
  onOpenExercise,
}: LibraryViewProps) {
  const [search, setSearch] = useState(initialSearch);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<number | null>(null);
  const [equipmentFilter, setEquipmentFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);
  const [sortBy, setSortBy] = useState<'order' | 'newest' | 'title'>('order');
  const [expandedCatIds, setExpandedCatIds] = useState<number[]>(() =>
    categories.slice(0, 2).map((c) => c.id)
  );
  const [showMobileCategories, setShowMobileCategories] = useState(false);

  const equipmentOptions = useMemo(() => {
    const set = new Set<string>();
    exercises.forEach((ex) => {
      if (ex.equipment) set.add(ex.equipment);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
  }, [exercises]);

  const typeOptions = useMemo(() => {
    const set = new Set<string>();
    exercises.forEach((ex) => {
      if (ex.exerciseType) set.add(ex.exerciseType);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = exercises.filter((ex) => {
      if (onlySaved && !savedExerciseIds.includes(ex.id)) return false;
      if (selectedCategoryId && ex.categoryId !== selectedCategoryId) return false;
      if (selectedSubcategoryId && ex.subcategoryId !== selectedSubcategoryId) return false;
      if (equipmentFilter && ex.equipment !== equipmentFilter) return false;
      if (typeFilter && ex.exerciseType !== typeFilter) return false;
      if (difficultyFilter && ex.difficulty !== difficultyFilter) return false;
      if (q) {
        const hay = [
          ex.title,
          ex.primaryMuscle,
          ex.secondaryMuscles,
          ex.equipment,
          ex.exerciseType,
          ex.categoryName || '',
          ex.subcategoryName || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'newest') {
      list = [...list].sort((a, b) => b.id - a.id);
    } else if (sortBy === 'title') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'ru'));
    } else {
      list = [...list].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    }
    return list;
  }, [
    exercises,
    savedExerciseIds,
    onlySaved,
    search,
    selectedCategoryId,
    selectedSubcategoryId,
    equipmentFilter,
    typeFilter,
    difficultyFilter,
    sortBy,
  ]);

  function toggleCategoryExpand(catId: number) {
    setExpandedCatIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  }

  function resetFilters() {
    setSearch('');
    setSelectedCategoryId(null);
    setSelectedSubcategoryId(null);
    setEquipmentFilter('');
    setTypeFilter('');
    setDifficultyFilter('');
    setOnlySaved(false);
    setSortBy('order');
  }

  const activeCategory = categories.find((c) => c.id === selectedCategoryId) || null;
  const activeSubcategory =
    activeCategory?.subcategories.find((s) => s.id === selectedSubcategoryId) || null;

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#EFE2E6] pb-6">
        <div>
          <p className="text-xs font-medium text-[#7D5862] mb-1.5">Анатомический каталог</p>
          <h1 className="font-display text-4xl font-semibold text-[#2D292B]">
            Библиотека упражнений
          </h1>
          <p className="mt-2 text-sm text-[#6E666A]">
            Выберите группу мышц и направление движения или воспользуйтесь фильтрами.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowMobileCategories((v) => !v)}
          className="lg:hidden inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-white border border-[#EFE2E6] text-sm font-medium text-[#2D292B] cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#7D5862]" strokeWidth={1.5} />
          <span>{showMobileCategories ? 'Скрыть категории' : 'Категории мышц'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Redesigned Category Navigation */}
        <aside
          className={`lg:col-span-4 xl:col-span-3 space-y-3 ${
            showMobileCategories ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between px-1 mb-2">
            <h2 className="text-sm font-semibold text-[#2D292B]">Категории упражнений</h2>
            {(selectedCategoryId || selectedSubcategoryId) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryId(null);
                  setSelectedSubcategoryId(null);
                }}
                className="text-xs font-medium text-[#7D5862] hover:text-[#2D292B] cursor-pointer"
              >
                Сбросить
              </button>
            )}
          </div>

          {/* All Categories Card */}
          <button
            type="button"
            onClick={() => {
              setSelectedCategoryId(null);
              setSelectedSubcategoryId(null);
            }}
            className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
              selectedCategoryId === null
                ? 'bg-[#FAF2F4] border-[#D8A4B0] text-[#2D292B]'
                : 'bg-white border-[#EFE2E6] hover:border-[#DEC5CC] text-[#2D292B]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                  selectedCategoryId === null
                    ? 'bg-white border-[#D8A4B0] text-[#7D5862]'
                    : 'bg-[#FCF9F9] border-[#EFE2E6] text-[#7D5862]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <span className="text-sm font-medium truncate">Все категории</span>
            </div>
            <span className="text-xs text-[#6E666A] tabular-nums shrink-0">
              {exercises.length}
            </span>
          </button>

          {/* Individual Muscle Group Cards */}
          <div className="space-y-2.5">
            {categories.map((cat) => {
              const Icon = getCategoryIcon(cat.slug, cat.name);
              const isExpanded = expandedCatIds.includes(cat.id) || selectedCategoryId === cat.id;
              const isSelected = selectedCategoryId === cat.id && selectedSubcategoryId === null;
              const isChildSelected = selectedCategoryId === cat.id && selectedSubcategoryId !== null;
              const catCount = exercises.filter((e) => e.categoryId === cat.id).length;

              return (
                <div
                  key={cat.id}
                  className={`rounded-xl border transition-colors overflow-hidden ${
                    isSelected || isChildSelected
                      ? 'bg-[#FAF2F4]/60 border-[#D8A4B0]'
                      : 'bg-white border-[#EFE2E6] hover:border-[#DEC5CC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 p-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategoryId(cat.id);
                        setSelectedSubcategoryId(null);
                        if (!expandedCatIds.includes(cat.id)) {
                          toggleCategoryExpand(cat.id);
                        }
                      }}
                      className="flex-1 flex items-center gap-3 min-w-0 text-left p-1 rounded-lg cursor-pointer"
                    >
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                          isSelected || isChildSelected
                            ? 'bg-white border-[#D8A4B0] text-[#7D5862]'
                            : 'bg-[#FCF9F9] border-[#EFE2E6] text-[#7D5862]'
                        }`}
                      >
                        <Icon className="w-4 h-4" strokeWidth={1.5} />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-xs sm:text-[13px] font-semibold text-[#2D292B] leading-snug">
                          {cat.name}
                        </span>
                        <span className="block text-[11px] text-[#6E666A] tabular-nums mt-0.5">
                          {catCount} упр. · {cat.subcategories.length} разд.
                        </span>
                      </div>
                    </button>

                    {cat.subcategories.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleCategoryExpand(cat.id)}
                        aria-label={`Раскрыть ${cat.name}`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E666A] hover:bg-white transition-colors shrink-0 cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" strokeWidth={1.5} />
                        ) : (
                          <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                        )}
                      </button>
                    )}
                  </div>

                  {isExpanded && cat.subcategories.length > 0 && (
                    <div className="px-3 pb-3 pt-1 space-y-1.5 border-t border-[#EFE2E6]/70">
                      {cat.subcategories.map((sub) => {
                        const subSelected = selectedSubcategoryId === sub.id;
                        const subCount = exercises.filter((e) => e.subcategoryId === sub.id).length;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              setSelectedCategoryId(cat.id);
                              setSelectedSubcategoryId(sub.id);
                              setShowMobileCategories(false);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer border ${
                              subSelected
                                ? 'bg-[#E5BAC4] border-[#D8A4B0] text-[#2D292B] font-medium'
                                : 'bg-white border-[#EFE2E6] text-[#5C5458] hover:border-[#D8A4B0] hover:text-[#2D292B]'
                            }`}
                          >
                            <span className="truncate">{sub.name}</span>
                            <span className="tabular-nums text-[11px] text-[#6E666A] shrink-0">
                              {subCount}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Main Content: Search, Filters & Pure Text Exercise Cards */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-6">
          {/* Search & Filters */}
          <div className="bg-white border border-[#EFE2E6] rounded-xl p-4 sm:p-5 space-y-4">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#998F93] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск по названию, мышце, оборудованию или типу упражнения..."
                className="w-full h-11 pl-11 pr-10 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm text-[#2D292B] placeholder:text-[#998F93] focus:outline-none focus:border-[#D8A4B0] focus:bg-white transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Очистить поиск"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#998F93] hover:text-[#2D292B] cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <select
                value={equipmentFilter}
                onChange={(e) => setEquipmentFilter(e.target.value)}
                className="h-10 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-xs text-[#2D292B] focus:outline-none focus:border-[#D8A4B0]"
              >
                <option value="">Любое оборудование</option>
                {equipmentOptions.map((eq) => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-10 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-xs text-[#2D292B] focus:outline-none focus:border-[#D8A4B0]"
              >
                <option value="">Любой тип упражнения</option>
                {typeOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className="h-10 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-xs text-[#2D292B] focus:outline-none focus:border-[#D8A4B0]"
              >
                <option value="">Любая сложность</option>
                <option value="Начальный">Начальный</option>
                <option value="Средний">Средний</option>
                <option value="Продвинутый">Продвинутый</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'order' | 'newest' | 'title')}
                className="h-10 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-xs text-[#2D292B] focus:outline-none focus:border-[#D8A4B0]"
              >
                <option value="order">Сортировка: по порядку</option>
                <option value="newest">Сортировка: сначала новые</option>
                <option value="title">Сортировка: по алфавиту</option>
              </select>
            </div>
          </div>

          {/* Results Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#6E666A] px-1">
            <div className="flex flex-wrap items-center gap-3">
              {activeCategory ? (
                <span>
                  Раздел: <strong className="font-medium text-[#2D292B]">{activeCategory.name}</strong>
                  {activeSubcategory ? ` · ${activeSubcategory.name}` : ''} · Найдено:{' '}
                  <span className="tabular-nums font-medium text-[#2D292B]">
                    {filteredExercises.length}
                  </span>
                </span>
              ) : (
                <span>
                  Упражнений в списке:{' '}
                  <span className="tabular-nums font-medium text-[#2D292B]">
                    {filteredExercises.length}
                  </span>
                </span>
              )}

              <button
                type="button"
                onClick={() => setOnlySaved((v) => !v)}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  onlySaved
                    ? 'bg-[#E5BAC4] border-[#D8A4B0] text-[#2D292B]'
                    : 'bg-white border-[#EFE2E6] hover:border-[#D8A4B0] text-[#6E666A] hover:text-[#2D292B]'
                }`}
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${onlySaved ? 'fill-[#7D5862] text-[#7D5862]' : 'text-[#7D5862]'}`}
                  strokeWidth={1.5}
                />
                <span>Сохранённые ({savedExerciseIds.length})</span>
              </button>
            </div>
            {(search ||
              selectedCategoryId ||
              selectedSubcategoryId ||
              equipmentFilter ||
              typeFilter ||
              difficultyFilter ||
              onlySaved) && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-[#7D5862] hover:text-[#2D292B] underline cursor-pointer"
              >
                Сбросить фильтры
              </button>
            )}
          </div>

          {/* Text-Only Clean Exercise Cards */}
          {filteredExercises.length === 0 ? (
            <div className="bg-white border border-[#EFE2E6] rounded-xl p-10 text-center space-y-3">
              <p className="text-base font-medium text-[#2D292B]">
                Упражнения по заданным фильтрам не найдены
              </p>
              <p className="text-sm text-[#6E666A]">
                Измените параметры поиска или выберите другую группу мышц.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#FAF2F4] border border-[#EAD7DC] text-[#2D292B] text-sm font-medium cursor-pointer"
              >
                Показать все упражнения
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredExercises.map((ex) => {
                const videoCount = ex.media.filter((m) => m.mediaType === 'video').length;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => onOpenExercise(ex.id)}
                    className="group text-left bg-white border border-[#EFE2E6] hover:border-[#D8A4B0] hover:bg-[#FCF9FA] rounded-xl p-5 sm:p-6 transition-colors flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#7D5862]">
                          <span className="font-medium">{ex.categoryName}</span>
                          {ex.subcategoryName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#6E666A]">{ex.subcategoryName}</span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {savedExerciseIds.includes(ex.id) && (
                            <Bookmark
                              className="w-3.5 h-3.5 fill-[#7D5862] text-[#7D5862]"
                              strokeWidth={1.5}
                              aria-label="В сохранённых"
                            />
                          )}
                          <span className="text-xs text-[#998F93]">{ex.difficulty}</span>
                        </div>
                      </div>

                      <h3 className="text-base sm:text-lg font-semibold text-[#2D292B] leading-snug">
                        {ex.title}
                      </h3>

                      <div className="mt-3 space-y-1 text-xs text-[#6E666A]">
                        <p>
                          <span className="text-[#998F93]">Мышечная группа:</span>{' '}
                          <span className="text-[#2D292B]">{ex.primaryMuscle}</span>
                        </p>
                        <p>
                          <span className="text-[#998F93]">Оборудование:</span>{' '}
                          <span className="text-[#2D292B]">{ex.equipment}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 pt-3.5 border-t border-[#F4EAED] flex items-center justify-between gap-3 text-xs">
                      <span className="text-[#6E666A]">{ex.exerciseType}</span>
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          videoCount > 0 ? 'text-[#7D5862]' : 'text-[#998F93]'
                        }`}
                      >
                        <PlayCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>
                          {videoCount > 0
                            ? `Видеоинструкция (${videoCount})`
                            : 'Разбор техники'}
                        </span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
