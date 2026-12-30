import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  FileText,
  LayoutGrid,
  PlayCircle,
  Search,
  User as UserIcon,
} from 'lucide-react';
import type { Exercise, User } from '../types/index.ts';

export type AppSection =
  | 'home'
  | 'library'
  | 'exercise'
  | 'programs'
  | 'knowledge'
  | 'memos'
  | 'cabinet'
  | 'admin';

interface HomeViewProps {
  user: User | null;
  needsAdminSetup: boolean;
  recentExercises: Exercise[];
  totalExercisesCount: number;
  totalCategoriesCount: number;
  onNavigate: (section: AppSection) => void;
  onSearchLibrary: (query: string) => void;
  onOpenExercise: (exerciseId: number) => void;
  onOpenAuth: () => void;
}

export function HomeView({
  user,
  needsAdminSetup,
  recentExercises,
  totalExercisesCount,
  totalCategoriesCount,
  onNavigate,
  onSearchLibrary,
  onOpenExercise,
  onOpenAuth,
}: HomeViewProps) {
  const [searchInput, setSearchInput] = useState('');

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    onSearchLibrary(searchInput.trim());
  }

  const sections: Array<{
    id: AppSection;
    title: string;
    description: string;
    icon: typeof LayoutGrid;
    actionLabel: string;
  }> = [
    {
      id: 'library',
      title: 'Библиотека упражнений',
      description: `${totalCategoriesCount} анатомических категорий и ${totalExercisesCount} подробных карточек с техникой и видео.`,
      icon: LayoutGrid,
      actionLabel: 'Открыть библиотеку',
    },
    {
      id: 'programs',
      title: 'Мои программы',
      description: 'Индивидуальные тренировочные планы по неделям и дням с подходами, весами и видеоразбором.',
      icon: ClipboardList,
      actionLabel: 'Перейти к программам',
    },
    {
      id: 'knowledge',
      title: 'База знаний',
      description: 'Обучающие статьи по анатомии, биомеханике, прогрессии нагрузок, КБЖУ и восстановлению.',
      icon: BookOpen,
      actionLabel: 'Изучить материалы',
    },
    {
      id: 'memos',
      title: 'Памятки',
      description: 'Практические инструкции по ведению дневника питания, взвешиванию продуктов и отчётности.',
      icon: FileText,
      actionLabel: 'Открыть памятки',
    },
    {
      id: 'cabinet',
      title: 'Личный кабинет',
      description: user
        ? `Аккаунт: ${user.fullName}. Персональные программы, отметки тренировок и комментарии тренеру.`
        : 'Персональный доступ для клиентов, учёт выполненных тренировок и обратная связь с тренером.',
      icon: UserIcon,
      actionLabel: user ? 'Открыть кабинет' : 'Войти в кабинет',
    },
  ];

  return (
    <div className="space-y-14 pb-16">
      {/* Laconic Minimalist Hero */}
      <section className="bg-white border border-[#EFE2E6] rounded-xl p-6 sm:p-10 lg:p-12">
        <div className="max-w-3xl">
          <p className="text-xs font-medium tracking-wide text-[#7D5862] mb-3">
            Персональная фитнес-платформа DAMALOVE FIT
          </p>
          <h1
            className="font-display text-4xl sm:text-5xl font-semibold text-[#2D292B] leading-[1.12] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {user
              ? `Добро пожаловать, ${user.fullName}`
              : 'Осознанные тренировки и персональное сопровождение'}
          </h1>
          <p className="mt-4 text-base text-[#6E666A] leading-relaxed max-w-2xl">
            {user
              ? 'Ваше личное пространство для тренировок: структурированная база упражнений, индивидуальные программы, база знаний и обратная связь с тренером.'
              : 'Единое пространство для тренировок и обучения: анатомическая библиотека упражнений, индивидуальные тренировочные программы, база знаний и памятки для клиентов.'}
          </p>

          {/* Search */}
          <form onSubmit={handleSearchSubmit} className="mt-8 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#998F93] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Поиск упражнения, мышечной группы или оборудования..."
                className="w-full h-11 pl-11 pr-4 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm text-[#2D292B] placeholder:text-[#998F93] focus:outline-none focus:border-[#D8A4B0] focus:bg-white transition-colors"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-6 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Найти
            </button>
          </form>

          {/* Quick Actions */}
          <div className="mt-7 pt-6 border-t border-[#F4EAED] flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('programs')}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#FAF2F4] hover:bg-[#F3E5E9] border border-[#EAD7DC] text-[#2D292B] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Мои программы</span>
              <ArrowRight className="w-4 h-4 text-[#7D5862]" strokeWidth={1.5} />
            </button>

            {needsAdminSetup && !user && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white hover:bg-[#FAF2F4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                Настроить аккаунт тренера
              </button>
            )}

            {!needsAdminSetup && !user && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white hover:bg-[#FAF2F4] border border-[#EAE0E3] text-[#2D292B] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                Войти в личный кабинет
              </button>
            )}

            {user?.role === 'ADMIN' && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white hover:bg-[#FAF2F4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                Панель администратора
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Section Cards */}
      <section>
        <div className="mb-6">
          <h2 className="font-display text-3xl font-semibold text-[#2D292B]">
            Разделы платформы
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sections.map((sec) => {
            const Icon = sec.icon;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  if (sec.id === 'cabinet' && !user) {
                    onOpenAuth();
                  } else {
                    onNavigate(sec.id);
                  }
                }}
                className="group text-left bg-white border border-[#EFE2E6] hover:border-[#D8A4B0] hover:bg-[#FCF9FA] rounded-xl p-6 transition-colors flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#FAF2F4] border border-[#EFE2E6] text-[#7D5862] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" strokeWidth={1.5} />
                  </div>
                  <h3 className="text-base font-semibold text-[#2D292B] transition-colors">
                    {sec.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#6E666A] leading-relaxed">
                    {sec.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#F4EAED] flex items-center justify-between text-xs font-medium text-[#7D5862]">
                  <span>{sec.actionLabel}</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                    strokeWidth={1.5}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Latest Added Exercises — Pure Typographic Cards */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#2D292B]">
              Последние добавленные упражнения
            </h2>
            <p className="mt-1 text-sm text-[#6E666A]">
              Подробная техника выполнения, дыхание, амплитуда и рекомендации тренера
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7D5862] hover:text-[#2D292B] transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Вся библиотека</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {recentExercises.length === 0 ? (
          <div className="bg-white border border-[#EFE2E6] rounded-xl p-10 text-center">
            <p className="text-sm text-[#6E666A]">
              В библиотеке пока нет добавленных упражнений.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentExercises.slice(0, 6).map((ex) => {
              const videoCount = ex.media.filter((m) => m.mediaType === 'video').length;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onOpenExercise(ex.id)}
                  className="group text-left bg-white border border-[#EFE2E6] hover:border-[#D8A4B0] hover:bg-[#FCF9FA] rounded-xl p-5 transition-colors flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#7D5862] mb-2">
                      <span className="font-medium">{ex.categoryName}</span>
                      {ex.subcategoryName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#6E666A]">{ex.subcategoryName}</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-[#2D292B] leading-snug">
                      {ex.title}
                    </h3>
                    <p className="mt-2 text-xs text-[#6E666A] leading-relaxed">
                      {ex.primaryMuscle}
                    </p>
                  </div>

                  <div className="mt-5 pt-3.5 border-t border-[#F4EAED] flex items-center justify-between gap-2 text-xs text-[#6E666A]">
                    <span className="truncate">{ex.equipment}</span>
                    <span className="inline-flex items-center gap-1 shrink-0 text-[#7D5862] font-medium">
                      {videoCount > 0 ? (
                        <>
                          <PlayCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span className="tabular-nums">{videoCount} видео</span>
                        </>
                      ) : (
                        <span>Техника</span>
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
