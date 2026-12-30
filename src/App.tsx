import { useCallback, useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { apiRequest, setAuthToken } from './lib/api.ts';
import { getSavedExerciseIds, saveExerciseIds } from './lib/links.ts';
import { AuthModal } from './components/AuthModal.tsx';
import { HomeView, type AppSection } from './components/HomeView.tsx';
import { LibraryView } from './components/LibraryView.tsx';
import { ExerciseDetailView } from './components/ExerciseDetailView.tsx';
import { ProgramsAndCabinetView } from './components/ProgramsAndCabinetView.tsx';
import { KnowledgeAndMemosView } from './components/KnowledgeAndMemosView.tsx';
import { AdminPanelView, type AdminTab } from './components/AdminPanelView.tsx';
import type {
  Article,
  Category,
  Exercise,
  Memo,
  MonetizationProduct,
  Program,
  ProgramAssignment,
  User,
} from './types/index.ts';

const VALID_SECTIONS: AppSection[] = [
  'home',
  'library',
  'programs',
  'knowledge',
  'memos',
  'cabinet',
  'admin',
];

function parseLocationRoute(): { section: AppSection; exerciseId: number | null } {
  if (typeof window === 'undefined') return { section: 'home', exerciseId: null };
  const params = new URLSearchParams(window.location.search);
  const exRaw = params.get('exercise');
  if (exRaw) {
    const exId = Number(exRaw);
    if (Number.isInteger(exId) && exId > 0) {
      return { section: 'exercise', exerciseId: exId };
    }
  }
  const secRaw = params.get('section') as AppSection | null;
  if (secRaw && VALID_SECTIONS.includes(secRaw)) {
    return { section: secRaw, exerciseId: null };
  }
  return { section: 'home', exerciseId: null };
}

export default function App() {
  const initialRoute = parseLocationRoute();
  const [section, setSection] = useState<AppSection>(initialRoute.section);
  const [selectedExerciseId, setSelectedExerciseId] = useState<number | null>(
    initialRoute.exerciseId
  );
  const [savedExerciseIds, setSavedExerciseIds] = useState<number[]>(() => getSavedExerciseIds());
  const [librarySearchQuery, setLibrarySearchQuery] = useState('');
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('exercises');

  const [user, setUser] = useState<User | null>(null);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [categories, setCategories] = useState<Category[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [memos, setMemos] = useState<Memo[]>([]);
  const [products, setProducts] = useState<MonetizationProduct[]>([]);
  const [assignments, setAssignments] = useState<ProgramAssignment[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);

  const loadProtectedData = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setAssignments([]);
      setPrograms([]);
      setUsersList([]);
      return;
    }

    try {
      const assignData = await apiRequest<ProgramAssignment[]>('/api/assignments');
      setAssignments(assignData);
    } catch {
      setAssignments([]);
    }

    if (activeUser.role === 'ADMIN') {
      try {
        const [progData, usersData] = await Promise.all([
          apiRequest<Program[]>('/api/programs'),
          apiRequest<User[]>('/api/users'),
        ]);
        setPrograms(progData);
        setUsersList(usersData);
      } catch {
        setPrograms([]);
        setUsersList([]);
      }
    }
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      setLoadError('');
      const [statusRes, catData, exData, artData, memoData, prodData] = await Promise.all([
        apiRequest<{ needsAdminSetup: boolean; user: User | null }>('/api/auth/status'),
        apiRequest<Category[]>('/api/categories'),
        apiRequest<Exercise[]>('/api/exercises'),
        apiRequest<Article[]>('/api/articles'),
        apiRequest<Memo[]>('/api/memos'),
        apiRequest<MonetizationProduct[]>('/api/monetization/products'),
      ]);

      setNeedsAdminSetup(statusRes.needsAdminSetup);
      setUser(statusRes.user);
      setCategories(catData);
      setExercises(exData);
      setArticles(artData);
      setMemos(memoData);
      setProducts(prodData);

      await loadProtectedData(statusRes.user);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Не удалось загрузить данные платформы.');
    } finally {
      setInitialLoading(false);
    }
  }, [loadProtectedData]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    function handlePopState() {
      const next = parseLocationRoute();
      setSection(next.section);
      setSelectedExerciseId(next.exerciseId);
      setMobileMenuOpen(false);
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function syncUrl(nextSection: AppSection, exerciseId: number | null = null) {
    try {
      const basePath = window.location.pathname || '/';
      const nextUrl =
        nextSection === 'exercise' && exerciseId
          ? `${basePath}?exercise=${exerciseId}`
          : nextSection === 'home'
            ? basePath
            : `${basePath}?section=${nextSection}`;
      window.history.pushState({ section: nextSection, exerciseId }, '', nextUrl);
    } catch {
      // Ignore history errors in restricted environments
    }
  }

  function navigateTo(next: AppSection) {
    setSection(next);
    if (next !== 'exercise') {
      setSelectedExerciseId(null);
      syncUrl(next, null);
    }
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleOpenExercise(exerciseId: number) {
    setSelectedExerciseId(exerciseId);
    setSection('exercise');
    syncUrl('exercise', exerciseId);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleToggleSaveExercise(exerciseId: number) {
    setSavedExerciseIds((prev) => {
      const next = prev.includes(exerciseId)
        ? prev.filter((id) => id !== exerciseId)
        : [...prev, exerciseId];
      saveExerciseIds(next);
      return next;
    });
  }

  function handleSearchFromHome(query: string) {
    setLibrarySearchQuery(query);
    setSection('library');
    syncUrl('library', null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleAuthenticated(authUser: User) {
    setUser(authUser);
    setNeedsAdminSetup(false);
    await refreshAll();
    if (authUser.role === 'ADMIN') {
      setSection('admin');
    } else {
      setSection('cabinet');
    }
  }

  async function handleLogout() {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setAuthToken(null);
    setUser(null);
    setAssignments([]);
    setPrograms([]);
    setUsersList([]);
    setSection('home');
    await refreshAll();
  }

  const selectedExercise =
    exercises.find((e) => e.id === selectedExerciseId) || null;

  const recentExercises = [...exercises].sort((a, b) => b.id - a.id);

  const navItems: Array<{ id: AppSection; label: string }> = [
    { id: 'home', label: 'Главная' },
    { id: 'library', label: 'Упражнения' },
    { id: 'programs', label: 'Программы' },
    { id: 'knowledge', label: 'База знаний' },
    { id: 'memos', label: 'Памятки' },
  ];

  const primaryHeaderActionLabel = user
    ? user.role === 'ADMIN'
      ? 'Админ-панель'
      : 'Кабинет'
    : needsAdminSetup
      ? 'Настроить вход'
      : 'Войти';

  function handlePrimaryHeaderAction() {
    setMobileMenuOpen(false);
    if (!user) {
      setAuthModalOpen(true);
    } else if (user.role === 'ADMIN') {
      navigateTo(section === 'admin' ? 'cabinet' : 'admin');
    } else {
      navigateTo('cabinet');
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FCF9F9] text-[#2D292B]">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-[#FCF9F9]/95 backdrop-blur-md border-b border-[#EFE2E6]">
        <div className="max-w-[1240px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="font-display text-2xl font-semibold tracking-tight text-[#2D292B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            DAMALOVE FIT
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#6E666A]">
            {navItems.map((item) => {
              const isActive =
                section === item.id || (item.id === 'library' && section === 'exercise');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'library') setLibrarySearchQuery('');
                    navigateTo(item.id);
                  }}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b ${
                    isActive
                      ? 'text-[#2D292B] border-[#D8A4B0]'
                      : 'border-transparent hover:text-[#2D292B] hover:border-[#E8CED5]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrimaryHeaderAction}
              className="hidden sm:inline-flex items-center justify-center h-9 px-4 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user?.role === 'ADMIN' && section === 'admin'
                ? 'Мой кабинет'
                : primaryHeaderActionLabel}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Открыть меню"
              className="md:hidden w-10 h-10 rounded-xl flex items-center justify-center text-[#2D292B] hover:bg-[#FAF2F4] cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" strokeWidth={1.5} />
              ) : (
                <Menu className="w-5 h-5" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-[#EFE2E6] px-4 py-4 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'library') setLibrarySearchQuery('');
                  navigateTo(item.id);
                }}
                className={`w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium border ${
                  section === item.id
                    ? 'bg-[#FAF2F4] border-[#D8A4B0] text-[#2D292B]'
                    : 'border-transparent text-[#2D292B] hover:bg-[#FCF9F9]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-[#F4EAED] flex flex-col gap-2">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => navigateTo('cabinet')}
                    className="w-full h-11 rounded-xl bg-[#FAF2F4] border border-[#EAD7DC] text-[#2D292B] text-sm font-medium"
                  >
                    Личный кабинет ({user.fullName})
                  </button>
                  {user.role === 'ADMIN' && (
                    <button
                      type="button"
                      onClick={() => navigateTo('admin')}
                      className="w-full h-11 rounded-xl bg-[#E5BAC4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium"
                    >
                      Админ-панель тренера
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalOpen(true);
                  }}
                  className="w-full h-11 rounded-xl bg-[#E5BAC4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium"
                >
                  {primaryHeaderActionLabel}
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Viewport */}
      <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10">
        {loadError && (
          <div className="mb-6 p-4 rounded-xl bg-[#FAF1F3] border border-[#E8CDD4] text-sm text-[#7D4B57] flex items-center justify-between gap-4">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={refreshAll}
              className="text-xs font-semibold underline shrink-0 cursor-pointer"
            >
              Повторить
            </button>
          </div>
        )}

        {initialLoading ? (
          <div className="py-20 text-center text-sm text-[#6E666A]">
            Загрузка платформы DAMALOVE FIT...
          </div>
        ) : (
          <>
            {section === 'home' && (
              <HomeView
                user={user}
                needsAdminSetup={needsAdminSetup}
                recentExercises={recentExercises}
                totalExercisesCount={exercises.length}
                totalCategoriesCount={categories.length}
                onNavigate={navigateTo}
                onSearchLibrary={handleSearchFromHome}
                onOpenExercise={handleOpenExercise}
                onOpenAuth={() => setAuthModalOpen(true)}
              />
            )}

            {section === 'library' && (
              <LibraryView
                categories={categories}
                exercises={exercises}
                initialSearch={librarySearchQuery}
                savedExerciseIds={savedExerciseIds}
                onOpenExercise={handleOpenExercise}
              />
            )}

            {section === 'exercise' && (
              selectedExercise ? (
                <ExerciseDetailView
                  key={selectedExercise.id}
                  exercise={selectedExercise}
                  user={user}
                  isSaved={savedExerciseIds.includes(selectedExercise.id)}
                  onToggleSave={() => handleToggleSaveExercise(selectedExercise.id)}
                  onBack={() => navigateTo('library')}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              ) : (
                <div className="max-w-lg mx-auto py-16 text-center bg-white border border-[#EFE2E6] rounded-xl p-8">
                  <h2 className="font-display text-3xl font-semibold text-[#2D292B]">
                    Упражнение не найдено
                  </h2>
                  <p className="mt-2 text-sm text-[#6E666A]">
                    Возможно, ссылка устарела или упражнение было удалено из каталога.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateTo('library')}
                    className="mt-5 h-11 px-6 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
                  >
                    Перейти в библиотеку
                  </button>
                </div>
              )
            )}

            {(section === 'programs' || section === 'cabinet') && (
              <ProgramsAndCabinetView
                mode={section}
                user={user}
                assignments={assignments}
                products={products}
                onRefreshAssignments={() => loadProtectedData(user)}
                onOpenExercise={handleOpenExercise}
                onOpenAuth={() => setAuthModalOpen(true)}
                onGoToAdminTab={(tab) => {
                  setAdminInitialTab(tab);
                  navigateTo('admin');
                }}
                onLogout={handleLogout}
              />
            )}

            {(section === 'knowledge' || section === 'memos') && (
              <KnowledgeAndMemosView
                section={section}
                user={user}
                articles={articles}
                memos={memos}
                onRefresh={refreshAll}
              />
            )}

            {section === 'admin' && (
              user?.role === 'ADMIN' ? (
                <AdminPanelView
                  initialTab={adminInitialTab}
                  categories={categories}
                  exercises={exercises}
                  programs={programs}
                  users={usersList}
                  assignments={assignments}
                  products={products}
                  onRefreshAll={refreshAll}
                  onOpenExercise={handleOpenExercise}
                />
              ) : (
                <div className="max-w-lg mx-auto py-16 text-center bg-white border border-[#EFE2E6] rounded-xl p-8">
                  <h2 className="font-display text-3xl font-semibold text-[#2D292B]">
                    Доступ ограничен
                  </h2>
                  <p className="mt-2 text-sm text-[#6E666A]">
                    Административная панель доступна только тренеру с ролью ADMIN.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="mt-5 h-11 px-6 rounded-xl bg-[#E5BAC4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
                  >
                    Войти как тренер
                  </button>
                </div>
              )
            )}
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#EFE2E6] bg-white/70 mt-auto">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6E666A]">
          <p className="font-medium text-[#2D292B]">
            DAMALOVE FIT · Персональная фитнес-платформа
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => navigateTo('library')}
              className="hover:text-[#2D292B] cursor-pointer"
            >
              Библиотека упражнений
            </button>
            <button
              type="button"
              onClick={() => navigateTo('knowledge')}
              className="hover:text-[#2D292B] cursor-pointer"
            >
              База знаний
            </button>
            <button
              type="button"
              onClick={() => navigateTo('memos')}
              className="hover:text-[#2D292B] cursor-pointer"
            >
              Памятки
            </button>
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="text-[#7D5862] hover:underline cursor-pointer"
              >
                Выйти ({user.login})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="text-[#7D5862] hover:underline cursor-pointer"
              >
                Вход в кабинет
              </button>
            )}
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        needsAdminSetup={needsAdminSetup}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
