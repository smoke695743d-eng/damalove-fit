import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Edit3,
  Film,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Link2,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  apiRequest,
  formatFileSize,
  uploadMediaWithProgress,
  type UploadProgressResult,
} from '../lib/api.ts';
import { copyToClipboard, getExerciseShareUrl } from '../lib/links.ts';
import { AdminProgramBuilder } from './AdminProgramBuilder.tsx';
import { AdminClientsTab } from './AdminClientsTab.tsx';
import type {
  AccessTier,
  Category,
  Exercise,
  MonetizationProduct,
  Program,
  ProgramAssignment,
  User,
} from '../types/index.ts';

export type AdminTab = 'exercises' | 'categories' | 'builder' | 'clients' | 'media' | 'monetization';

interface AdminMediaItem {
  id: number;
  exerciseId: number;
  exerciseTitle: string;
  categoryName: string;
  mediaType: 'video' | 'image';
  title: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  isPrivate: boolean;
  url: string;
  createdAt: string;
}

interface UploadTaskState {
  fileName: string;
  progress: number;
  status: 'uploading' | 'success' | 'error';
  message: string;
}

const DEFAULT_BREATHING = 'Выдох на усилие (на сокращённую позицию), вдох на растяжение.';

const MUSCLE_GROUP_PRESETS: Array<{ group: string; muscles: string[] }> = [
  {
    group: 'Ягодицы и ноги',
    muscles: [
      'Большая ягодичная мышца',
      'Средняя и малая ягодичные мышцы',
      'Квадрицепсы',
      'Двуглавая мышца бедра (бицепс бедра)',
      'Задняя поверхность бедра',
      'Полусухожильная и полуперепончатая мышцы',
      'Приводящие мышцы бедра',
      'Отводящие мышцы бедра',
      'Икроножная и камбаловидная мышцы',
    ],
  },
  {
    group: 'Спина',
    muscles: [
      'Широчайшие мышцы спины',
      'Большая и малая круглые мышцы',
      'Ромбовидные мышцы',
      'Средняя и нижняя трапеция',
      'Верхняя трапеция',
      'Разгибатели спины',
    ],
  },
  {
    group: 'Грудь и плечи',
    muscles: [
      'Большая грудная мышца',
      'Верхняя часть грудных мышц',
      'Передний пучок дельтовидной мышцы',
      'Средний пучок дельтовидной мышцы',
      'Задний пучок дельтовидной мышцы',
      'Надостная мышца и вращательная манжета плеча',
    ],
  },
  {
    group: 'Руки',
    muscles: [
      'Двуглавая мышца плеча (бицепс)',
      'Плечевая мышца (брахиалис)',
      'Трёхглавая мышца плеча (трицепс)',
      'Мышцы предплечья',
    ],
  },
  {
    group: 'Пресс и кор',
    muscles: [
      'Прямая мышца живота',
      'Косые и поперечная мышцы живота',
      'Мышцы кора',
      'Стабилизаторы таза и позвоночника',
    ],
  },
];

interface AdminPanelViewProps {
  initialTab?: AdminTab;
  categories: Category[];
  exercises: Exercise[];
  programs: Program[];
  users: User[];
  assignments: ProgramAssignment[];
  products: MonetizationProduct[];
  onRefreshAll: () => Promise<void>;
  onOpenExercise: (exerciseId: number) => void;
}

export function AdminPanelView({
  initialTab = 'exercises',
  categories,
  exercises,
  programs,
  users,
  assignments,
  products,
  onRefreshAll,
  onOpenExercise,
}: AdminPanelViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [exSearch, setExSearch] = useState('');
  const [copiedExerciseId, setCopiedExerciseId] = useState<number | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Exercise Form State
  const [showExerciseForm, setShowExerciseForm] = useState(false);
  const [editingExerciseId, setEditingExerciseId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id || 0);
  const [subcategoryId, setSubcategoryId] = useState<number | ''>('');
  const [title, setTitle] = useState('');
  const [primaryMuscle, setPrimaryMuscle] = useState('');
  const [primaryCustomMode, setPrimaryCustomMode] = useState(false);
  const [secondaryMuscles, setSecondaryMuscles] = useState('');
  const [secondaryCustomMode, setSecondaryCustomMode] = useState(false);
  const [secondaryCustomInput, setSecondaryCustomInput] = useState('');
  const [equipment, setEquipment] = useState('');
  const [exerciseType, setExerciseType] = useState('Базовое');
  const [difficulty, setDifficulty] = useState('Средний');
  const [coverUrl, setCoverUrl] = useState('');
  const [startingPosition, setStartingPosition] = useState('');
  const [techniqueSteps, setTechniqueSteps] = useState<string[]>(['']);
  const [breathing, setBreathing] = useState(DEFAULT_BREATHING);
  const [amplitude, setAmplitude] = useState('');
  const [commonMistakes, setCommonMistakes] = useState('');
  const [trainerTips, setTrainerTips] = useState('');
  const [accessTier, setAccessTier] = useState<AccessTier>('FREE');

  const [stagedVideos, setStagedVideos] = useState<UploadProgressResult[]>([]);
  const [videoTitleInput, setVideoTitleInput] = useState('');
  const [videoIsPrivate, setVideoIsPrivate] = useState(true);
  const [uploadTask, setUploadTask] = useState<UploadTaskState | null>(null);
  const [coverUploadTask, setCoverUploadTask] = useState<UploadTaskState | null>(null);
  const [savingExercise, setSavingExercise] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Categories State
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editingCat, setEditingCat] = useState<{ id: number; name: string; description: string; sortOrder: number } | null>(null);
  const [newSubCatId, setNewSubCatId] = useState<number>(categories[0]?.id || 0);
  const [newSubName, setNewSubName] = useState('');
  const [catFeedback, setCatFeedback] = useState('');

  // Media Library State
  const [allMedia, setAllMedia] = useState<AdminMediaItem[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(false);

  async function loadAdminMedia() {
    setLoadingMedia(true);
    try {
      const list = await apiRequest<AdminMediaItem[]>('/api/admin/media');
      setAllMedia(list);
    } finally {
      setLoadingMedia(false);
    }
  }

  useEffect(() => {
    if (activeTab === 'media') {
      loadAdminMedia();
    }
  }, [activeTab]);

  const currentCategory = categories.find((c) => c.id === categoryId) || categories[0];
  const currentEditingExercise = exercises.find((e) => e.id === editingExerciseId) || null;

  const presetFlatLower = new Set(
    MUSCLE_GROUP_PRESETS.flatMap((g) => g.muscles.map((m) => m.toLowerCase()))
  );
  const customSavedMuscles: string[] = [];
  const seenCustomLower = new Set<string>();
  exercises.forEach((ex) => {
    const candidates = [
      ex.primaryMuscle,
      ...ex.secondaryMuscles.split(',').map((s) => s.trim()),
    ].filter(Boolean);
    candidates.forEach((m) => {
      const low = m.toLowerCase();
      if (!presetFlatLower.has(low) && !seenCustomLower.has(low)) {
        seenCustomLower.add(low);
        customSavedMuscles.push(m);
      }
    });
  });

  const muscleOptGroups =
    customSavedMuscles.length > 0
      ? [...MUSCLE_GROUP_PRESETS, { group: 'Ранее добавленные', muscles: customSavedMuscles }]
      : MUSCLE_GROUP_PRESETS;

  const selectedSecondaryList = secondaryMuscles
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  function addSecondaryMuscle(muscleName: string) {
    const clean = muscleName.trim();
    if (!clean) return;
    if (selectedSecondaryList.some((m) => m.toLowerCase() === clean.toLowerCase())) return;
    setSecondaryMuscles([...selectedSecondaryList, clean].join(', '));
  }

  function removeSecondaryMuscle(muscleName: string) {
    const next = selectedSecondaryList.filter((m) => m !== muscleName);
    setSecondaryMuscles(next.join(', '));
  }

  function openNewExerciseForm() {
    const firstCat = categories[0];
    setEditingExerciseId(null);
    setCategoryId(firstCat?.id || 0);
    setSubcategoryId(firstCat?.subcategories[0]?.id || '');
    setTitle('');
    setPrimaryMuscle('');
    setPrimaryCustomMode(false);
    setSecondaryMuscles('');
    setSecondaryCustomMode(false);
    setSecondaryCustomInput('');
    setEquipment('');
    setExerciseType('Базовое');
    setDifficulty('Средний');
    setCoverUrl('');
    setStartingPosition('');
    setTechniqueSteps(['']);
    setBreathing(DEFAULT_BREATHING);
    setAmplitude('');
    setCommonMistakes('');
    setTrainerTips('');
    setAccessTier('FREE');
    setStagedVideos([]);
    setUploadTask(null);
    setCoverUploadTask(null);
    setFormError('');
    setFormSuccess('');
    setShowExerciseForm(true);
  }

  function openEditExerciseForm(ex: Exercise) {
    const allPresetMuscles = MUSCLE_GROUP_PRESETS.flatMap((g) => g.muscles);
    const normalizedPrimary =
      allPresetMuscles.find(
        (m) => m.toLowerCase() === ex.primaryMuscle.trim().toLowerCase()
      ) || ex.primaryMuscle;

    setEditingExerciseId(ex.id);
    setCategoryId(ex.categoryId);
    setSubcategoryId(ex.subcategoryId || '');
    setTitle(ex.title);
    setPrimaryMuscle(normalizedPrimary);
    setPrimaryCustomMode(false);
    setSecondaryMuscles(ex.secondaryMuscles);
    setSecondaryCustomMode(false);
    setSecondaryCustomInput('');
    setEquipment(ex.equipment);
    setExerciseType(ex.exerciseType);
    setDifficulty(ex.difficulty);
    setCoverUrl(ex.coverUrl.startsWith('/api/media/') ? ex.coverUrl : '');
    setStartingPosition(ex.startingPosition);
    setTechniqueSteps(ex.techniqueSteps.length > 0 ? ex.techniqueSteps : ['']);
    setBreathing(ex.breathing || DEFAULT_BREATHING);
    setAmplitude(ex.amplitude);
    setCommonMistakes(ex.commonMistakes);
    setTrainerTips(ex.trainerTips);
    setAccessTier(ex.accessTier);
    setStagedVideos([]);
    setUploadTask(null);
    setCoverUploadTask(null);
    setFormError('');
    setFormSuccess('');
    setShowExerciseForm(true);
  }

  async function handleCoverUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCoverUploadTask({
      fileName: file.name,
      progress: 0,
      status: 'uploading',
      message: 'Загрузка фотографии...',
    });

    try {
      const res = await uploadMediaWithProgress(
        file,
        {
          exerciseId: editingExerciseId || undefined,
          setAsCover: Boolean(editingExerciseId),
          isPrivate: false,
        },
        (pct) => {
          setCoverUploadTask({
            fileName: file.name,
            progress: pct,
            status: 'uploading',
            message: `Загрузка ${pct}%...`,
          });
        }
      );
      if (res.url) {
        setCoverUrl(res.url);
      }
      setCoverUploadTask({
        fileName: file.name,
        progress: 100,
        status: 'success',
        message: 'Фотография упражнения успешно загружена.',
      });
      if (editingExerciseId) {
        await onRefreshAll();
      }
    } catch (err) {
      setCoverUploadTask({
        fileName: file.name,
        progress: 0,
        status: 'error',
        message: err instanceof Error ? err.message : 'Ошибка загрузки фотографии.',
      });
    }
  }

  async function handleVideoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadTask({
      fileName: file.name,
      progress: 0,
      status: 'uploading',
      message: 'Идёт загрузка видео на сервер...',
    });

    try {
      const res = await uploadMediaWithProgress(
        file,
        {
          exerciseId: editingExerciseId || undefined,
          title: videoTitleInput.trim() || file.name,
          isPrivate: videoIsPrivate,
        },
        (pct) => {
          setUploadTask({
            fileName: file.name,
            progress: pct,
            status: 'uploading',
            message: `Загрузка файла: ${pct}%`,
          });
        }
      );

      if (editingExerciseId) {
        await onRefreshAll();
      } else {
        setStagedVideos((prev) => [...prev, res]);
      }

      setVideoTitleInput('');
      setUploadTask({
        fileName: file.name,
        progress: 100,
        status: 'success',
        message: `Видео «${file.name}» успешно загружено.`,
      });
    } catch (err) {
      setUploadTask({
        fileName: file.name,
        progress: 0,
        status: 'error',
        message: err instanceof Error ? err.message : 'Ошибка при загрузке видео.',
      });
    }
  }

  async function handleDeleteMedia(mediaId: number) {
    await apiRequest(`/api/media/${mediaId}`, { method: 'DELETE' });
    await onRefreshAll();
    if (activeTab === 'media') {
      await loadAdminMedia();
    }
  }

  async function handleSaveExercise(e: FormEvent) {
    e.preventDefault();
    setSavingExercise(true);
    setFormError('');
    setFormSuccess('');

    try {
      const payload = {
        categoryId,
        subcategoryId: subcategoryId || null,
        title,
        primaryMuscle,
        secondaryMuscles,
        equipment,
        exerciseType,
        difficulty,
        coverUrl,
        startingPosition,
        techniqueSteps: techniqueSteps.map((s) => s.trim()).filter(Boolean),
        breathing,
        amplitude,
        commonMistakes,
        trainerTips,
        accessTier,
        isPublished: true,
      };

      if (editingExerciseId) {
        await apiRequest(`/api/exercises/${editingExerciseId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setFormSuccess('Упражнение успешно обновлено и сохранено.');
      } else {
        const created = await apiRequest<Exercise>('/api/exercises', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        for (const vid of stagedVideos) {
          if (vid.storageFile) {
            await apiRequest(`/api/exercises/${created.id}/attach-media`, {
              method: 'POST',
              body: JSON.stringify({
                storageFile: vid.storageFile,
                fileName: vid.fileName,
                mimeType: vid.mimeType,
                fileSize: vid.fileSize,
                mediaType: vid.mediaType,
                title: vid.title || vid.fileName,
                isPrivate: videoIsPrivate,
              }),
            });
          }
        }
        setEditingExerciseId(created.id);
        setStagedVideos([]);
        setFormSuccess('Упражнение добавлено в соответствующую категорию.');
      }
      await onRefreshAll();
      setShowExerciseForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Не удалось сохранить упражнение.');
    } finally {
      setSavingExercise(false);
    }
  }

  async function handleMoveExercise(index: number, dir: -1 | 1) {
    const sorted = [...exercises].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    const target = index + dir;
    if (target < 0 || target >= sorted.length) return;
    const copy = [...sorted];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    await apiRequest('/api/exercises/reorder', {
      method: 'PUT',
      body: JSON.stringify({ orderedIds: copy.map((e) => e.id) }),
    });
    await onRefreshAll();
  }

  async function handleDeleteExercise(id: number) {
    await apiRequest(`/api/exercises/${id}`, { method: 'DELETE' });
    await onRefreshAll();
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    setCatFeedback('');
    try {
      await apiRequest('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName, description: newCatDesc }),
      });
      setNewCatName('');
      setNewCatDesc('');
      setCatFeedback('Новая категория создана.');
      await onRefreshAll();
    } catch (err) {
      setCatFeedback(err instanceof Error ? err.message : 'Ошибка создания категории.');
    }
  }

  async function handleUpdateCategory(e: FormEvent) {
    e.preventDefault();
    if (!editingCat) return;
    await apiRequest(`/api/categories/${editingCat.id}`, {
      method: 'PUT',
      body: JSON.stringify(editingCat),
    });
    setEditingCat(null);
    setCatFeedback('Категория обновлена.');
    await onRefreshAll();
  }

  async function handleDeleteCategory(id: number) {
    setCatFeedback('');
    try {
      await apiRequest(`/api/categories/${id}`, { method: 'DELETE' });
      await onRefreshAll();
    } catch (err) {
      setCatFeedback(err instanceof Error ? err.message : 'Не удалось удалить категорию.');
    }
  }

  async function handleCreateSubcategory(e: FormEvent) {
    e.preventDefault();
    setCatFeedback('');
    try {
      await apiRequest('/api/subcategories', {
        method: 'POST',
        body: JSON.stringify({ categoryId: newSubCatId, name: newSubName }),
      });
      setNewSubName('');
      setCatFeedback('Подкатегория добавлена.');
      await onRefreshAll();
    } catch (err) {
      setCatFeedback(err instanceof Error ? err.message : 'Ошибка создания подкатегории.');
    }
  }

  async function handleDeleteSubcategory(id: number) {
    await apiRequest(`/api/subcategories/${id}`, { method: 'DELETE' });
    await onRefreshAll();
  }

  const sortedExercises = [...exercises]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
    .filter((ex) => {
      const q = exSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        ex.title.toLowerCase().includes(q) ||
        ex.primaryMuscle.toLowerCase().includes(q) ||
        (ex.categoryName || '').toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof Layers }> = [
    { id: 'exercises', label: 'Упражнения и видео', icon: Upload },
    { id: 'categories', label: 'Категории', icon: FolderPlus },
    { id: 'builder', label: 'Конструктор программ', icon: Layers },
    { id: 'clients', label: 'Клиенты и доступы', icon: Users },
    { id: 'media', label: 'Все материалы', icon: Film },
    { id: 'monetization', label: 'Тарифы и курсы', icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-8 pb-16">
      <div className="border-b border-[#EFE2E6] pb-6">
        <p className="text-xs font-medium text-[#7D5862] mb-1.5">Кабинет тренера (ADMIN)</p>
        <h1 className="font-display text-4xl font-semibold text-[#2D292B]">
          Административная панель DAMALOVE FIT
        </h1>
        <p className="mt-2 text-sm text-[#6E666A]">
          Управление библиотекой упражнений, загрузкой видео с телефона и компьютера, программами и клиентами.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#E5BAC4] border-[#D8A4B0] text-[#2D292B]'
                    : 'bg-white border-[#EFE2E6] text-[#6E666A] hover:border-[#D8A4B0] hover:text-[#2D292B]'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.5} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: EXERCISES & VIDEO UPLOAD */}
      {activeTab === 'exercises' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-[#998F93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={exSearch}
                onChange={(e) => setExSearch(e.target.value)}
                placeholder="Поиск упражнения в панели..."
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-[#EAE0E3] text-sm"
              />
            </div>

            <button
              type="button"
              onClick={openNewExerciseForm}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              <span>Добавить упражнение</span>
            </button>
          </div>

          {formSuccess && !showExerciseForm && (
            <div className="p-3.5 rounded-xl bg-[#F3F7F4] border border-[#D5E2D8] text-sm text-[#3F5C48]">
              {formSuccess}
            </div>
          )}

          {showExerciseForm ? (
            <form
              onSubmit={handleSaveExercise}
              className="bg-white border border-[#EFE2E6] rounded-xl p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-center justify-between border-b border-[#F4EAED] pb-4">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D292B]">
                  {editingExerciseId ? 'Редактировать упражнение' : 'Новое упражнение'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowExerciseForm(false)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">
                    1. Название упражнения *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Например: Ягодичный мост в тренажёре Smith"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">
                    Категория (группа мышц) *
                  </label>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => {
                      const nextCatId = Number(e.target.value);
                      setCategoryId(nextCatId);
                      const found = categories.find((c) => c.id === nextCatId);
                      setSubcategoryId(found?.subcategories[0]?.id || '');
                    }}
                    className="w-full h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">
                    Подкатегория
                  </label>
                  <select
                    value={subcategoryId}
                    onChange={(e) =>
                      setSubcategoryId(e.target.value ? Number(e.target.value) : '')
                    }
                    className="w-full h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  >
                    <option value="">Без подкатегории</option>
                    {(currentCategory?.subcategories || []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">
                    2. Основная мышечная группа *
                  </label>
                  <select
                    required={!primaryCustomMode}
                    value={primaryCustomMode ? '__custom__' : primaryMuscle}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setPrimaryCustomMode(true);
                        setPrimaryMuscle('');
                      } else {
                        setPrimaryCustomMode(false);
                        setPrimaryMuscle(e.target.value);
                      }
                    }}
                    className="w-full h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm text-[#2D292B]"
                  >
                    <option value="">Выберите основную мышечную группу...</option>
                    {muscleOptGroups.map((group) => (
                      <optgroup key={group.group} label={group.group}>
                        {group.muscles.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                    <option value="__custom__">+ Другая мышца (ввести вручную)...</option>
                  </select>

                  {primaryCustomMode && (
                    <input
                      type="text"
                      required
                      value={primaryMuscle}
                      onChange={(e) => setPrimaryMuscle(e.target.value)}
                      placeholder="Введите название основной мышцы..."
                      className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#D8A4B0] text-sm text-[#2D292B]"
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">
                    3. Дополнительные задействованные мышцы
                  </label>
                  <select
                    value={secondaryCustomMode ? '__custom__' : ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      if (val === '__custom__') {
                        setSecondaryCustomMode(true);
                      } else {
                        setSecondaryCustomMode(false);
                        addSecondaryMuscle(val);
                      }
                    }}
                    className="w-full h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm text-[#2D292B]"
                  >
                    <option value="">Выберите мышцы из списка (можно несколько)...</option>
                    {muscleOptGroups.map((group) => (
                      <optgroup key={group.group} label={group.group}>
                        {group.muscles.map((m) => {
                          const alreadyAdded = selectedSecondaryList.some(
                            (sel) => sel.toLowerCase() === m.toLowerCase()
                          );
                          return (
                            <option key={m} value={m} disabled={alreadyAdded}>
                              {alreadyAdded ? `✓ ${m}` : m}
                            </option>
                          );
                        })}
                      </optgroup>
                    ))}
                    <option value="__custom__">+ Другая мышца (ввести вручную)...</option>
                  </select>

                  {secondaryCustomMode && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={secondaryCustomInput}
                        onChange={(e) => setSecondaryCustomInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (secondaryCustomInput.trim()) {
                              addSecondaryMuscle(secondaryCustomInput);
                              setSecondaryCustomInput('');
                              setSecondaryCustomMode(false);
                            }
                          }
                        }}
                        placeholder="Введите название дополнительной мышцы..."
                        className="flex-1 h-10 px-3.5 rounded-xl bg-white border border-[#D8A4B0] text-sm text-[#2D292B]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (secondaryCustomInput.trim()) {
                            addSecondaryMuscle(secondaryCustomInput);
                            setSecondaryCustomInput('');
                            setSecondaryCustomMode(false);
                          }
                        }}
                        className="h-10 px-3.5 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-xs font-medium whitespace-nowrap cursor-pointer"
                      >
                        Добавить
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSecondaryCustomInput('');
                          setSecondaryCustomMode(false);
                        }}
                        aria-label="Закрыть ручной ввод"
                        className="w-10 h-10 rounded-xl border border-[#EAE0E3] bg-white flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                      >
                        <X className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  )}

                  {selectedSecondaryList.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {selectedSecondaryList.map((m) => (
                        <span
                          key={m}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF2F4] border border-[#E8CED5] text-xs text-[#2D292B]"
                        >
                          <span>{m}</span>
                          <button
                            type="button"
                            onClick={() => removeSecondaryMuscle(m)}
                            aria-label={`Удалить ${m}`}
                            className="text-[#7D5862] hover:text-[#2D292B] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">
                    4. Необходимое оборудование *
                  </label>
                  <input
                    type="text"
                    required
                    value={equipment}
                    onChange={(e) => setEquipment(e.target.value)}
                    placeholder="Гантели / Штанга / Кроссовер / Резинка"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#6E666A] mb-1">
                      5. Тип упражнения
                    </label>
                    <select
                      value={exerciseType}
                      onChange={(e) => setExerciseType(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                    >
                      <option value="Базовое">Базовое</option>
                      <option value="Изолирующее">Изолирующее</option>
                      <option value="Стабилизационное">Стабилизационное</option>
                      <option value="Функциональное">Функциональное</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#6E666A] mb-1">
                      6. Сложность
                    </label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                    >
                      <option value="Начальный">Начальный</option>
                      <option value="Средний">Средний</option>
                      <option value="Продвинутый">Продвинутый</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* REAL VIDEO & PHOTO UPLOAD */}
              <div className="border-t border-[#F4EAED] pt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="border border-[#EFE2E6] rounded-xl p-5 bg-[#FCF9F9] space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#2D292B]">
                      7. Загрузка видео выполнения (MP4, MOV, WebM)
                    </h3>
                    <Film className="w-4 h-4 text-[#7D5862]" strokeWidth={1.5} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={videoTitleInput}
                      onChange={(e) => setVideoTitleInput(e.target.value)}
                      placeholder="Подпись видео (напр. Ракурс сбоку)"
                      className="h-10 px-3 rounded-xl bg-white border border-[#EAE0E3] text-xs"
                    />
                    <label className="flex items-center gap-2 text-xs text-[#6E666A] px-2">
                      <input
                        type="checkbox"
                        checked={videoIsPrivate}
                        onChange={(e) => setVideoIsPrivate(e.target.checked)}
                      />
                      <span>Защищённое видео (по авторизации)</span>
                    </label>
                  </div>

                  <label className="flex flex-col items-center justify-center border border-dashed border-[#D8A4B0] rounded-xl p-5 bg-white hover:bg-[#FAF2F4] transition-colors cursor-pointer text-center">
                    <Upload className="w-5 h-5 text-[#7D5862] mb-2" strokeWidth={1.5} />
                    <span className="text-sm font-medium text-[#2D292B]">
                      Выбрать видео с телефона или компьютера
                    </span>
                    <span className="text-xs text-[#998F93] mt-1">
                      Можно загрузить несколько видео по очереди (до 250 МБ)
                    </span>
                    <input
                      type="file"
                      accept="video/*"
                      onChange={handleVideoUpload}
                      className="sr-only"
                    />
                  </label>

                  {uploadTask && (
                    <div
                      className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                        uploadTask.status === 'error'
                          ? 'bg-[#FAF1F3] border-[#E8CDD4] text-[#7D4B57]'
                          : uploadTask.status === 'success'
                            ? 'bg-[#F3F7F4] border-[#D5E2D8] text-[#3F5C48]'
                            : 'bg-white border-[#EFE2E6] text-[#2D292B]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-medium">
                        <span className="truncate">{uploadTask.fileName}</span>
                        <span className="tabular-nums shrink-0">{uploadTask.progress}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#EFE2E6] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-150 ${
                            uploadTask.status === 'error'
                              ? 'bg-[#8A5460]'
                              : uploadTask.status === 'success'
                                ? 'bg-[#567A62]'
                                : 'bg-[#D8A4B0]'
                          }`}
                          style={{ width: `${uploadTask.progress}%` }}
                        />
                      </div>
                      <p>{uploadTask.message}</p>
                    </div>
                  )}

                  {((currentEditingExercise?.media || []).filter((m) => m.mediaType === 'video').length > 0 ||
                    stagedVideos.length > 0) && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#6E666A]">Прикреплённые видео:</p>
                      {currentEditingExercise?.media
                        .filter((m) => m.mediaType === 'video')
                        .map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#EFE2E6] text-xs"
                          >
                            <div className="truncate">
                              <span className="font-medium text-[#2D292B]">{m.title || m.fileName}</span>
                              <span className="ml-2 text-[#998F93] tabular-nums">
                                ({formatFileSize(m.fileSize)})
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteMedia(m.id)}
                              className="text-[#8A5460] hover:underline shrink-0 cursor-pointer"
                            >
                              Удалить
                            </button>
                          </div>
                        ))}
                      {stagedVideos.map((v, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#EFE2E6] text-xs"
                        >
                          <span className="truncate font-medium text-[#2D292B]">
                            {v.title || v.fileName} (готово к привязке)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setStagedVideos((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[#8A5460] hover:underline shrink-0 cursor-pointer"
                          >
                            Убрать
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border border-[#EFE2E6] rounded-xl p-5 bg-[#FCF9F9] space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#2D292B]">
                      8. Фотография упражнения (загружается тренером)
                    </h3>
                    <ImageIcon className="w-4 h-4 text-[#7D5862]" strokeWidth={1.5} />
                  </div>

                  <label className="flex flex-col items-center justify-center border border-dashed border-[#D8A4B0] rounded-xl p-5 bg-white hover:bg-[#FAF2F4] transition-colors cursor-pointer text-center">
                    <ImageIcon className="w-5 h-5 text-[#7D5862] mb-2" strokeWidth={1.5} />
                    <span className="text-sm font-medium text-[#2D292B]">
                      Загрузить фотографию (JPG, PNG, WebP)
                    </span>
                    <span className="text-xs text-[#998F93] mt-1">
                      Отображается только внутри карточки этого упражнения
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCoverUpload}
                      className="sr-only"
                    />
                  </label>

                  {coverUploadTask && (
                    <div
                      className={`p-3 rounded-xl border text-xs ${
                        coverUploadTask.status === 'error'
                          ? 'bg-[#FAF1F3] border-[#E8CDD4] text-[#7D4B57]'
                          : coverUploadTask.status === 'success'
                            ? 'bg-[#F3F7F4] border-[#D5E2D8] text-[#3F5C48]'
                            : 'bg-white border-[#EFE2E6]'
                      }`}
                    >
                      <span className="font-medium">{coverUploadTask.fileName}</span> —{' '}
                      {coverUploadTask.message}
                    </div>
                  )}

                  {coverUrl && (
                    <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-[#EFE2E6] text-xs">
                      <span className="truncate text-[#2D292B]">Фото загружено и привязано</span>
                      <button
                        type="button"
                        onClick={() => setCoverUrl('')}
                        className="text-[#8A5460] hover:underline shrink-0 cursor-pointer"
                      >
                        Убрать фото
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Fields 9-14 */}
              <div className="border-t border-[#F4EAED] pt-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">
                    9. Исходное положение
                  </label>
                  <textarea
                    rows={2}
                    value={startingPosition}
                    onChange={(e) => setStartingPosition(e.target.value)}
                    placeholder="Постановка стоп, положение таза, спины, хвата..."
                    className="w-full p-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-medium text-[#6E666A]">
                      10. Техника выполнения (нумерованный список)
                    </label>
                    <button
                      type="button"
                      onClick={() => setTechniqueSteps((prev) => [...prev, ''])}
                      className="text-xs font-medium text-[#7D5862] hover:underline cursor-pointer"
                    >
                      + Добавить шаг
                    </button>
                  </div>
                  <div className="space-y-2">
                    {techniqueSteps.map((step, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-[#FAF2F4] border border-[#E8CED5] text-[#2D292B] text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={step}
                          onChange={(e) =>
                            setTechniqueSteps((prev) =>
                              prev.map((s, i) => (i === idx ? e.target.value : s))
                            )
                          }
                          placeholder={`Шаг ${idx + 1} техники...`}
                          className="flex-1 h-10 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                        />
                        {techniqueSteps.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setTechniqueSteps((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Удалить шаг"
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#8A5460] hover:bg-[#FAF1F3] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#6E666A] mb-1">
                      11. Дыхание
                    </label>
                    <textarea
                      rows={2}
                      value={breathing}
                      onChange={(e) => setBreathing(e.target.value)}
                      placeholder={DEFAULT_BREATHING}
                      className="w-full p-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#6E666A] mb-1">
                      12. Амплитуда движения
                    </label>
                    <textarea
                      rows={2}
                      value={amplitude}
                      onChange={(e) => setAmplitude(e.target.value)}
                      placeholder="Полная амплитуда без потери напряжения..."
                      className="w-full p-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#6E666A] mb-1">
                      13. Частые ошибки
                    </label>
                    <textarea
                      rows={3}
                      value={commonMistakes}
                      onChange={(e) => setCommonMistakes(e.target.value)}
                      placeholder="Округление поясницы, завал коленей..."
                      className="w-full p-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#6E666A] mb-1">
                      14. Рекомендации тренера
                    </label>
                    <textarea
                      rows={3}
                      value={trainerTips}
                      onChange={(e) => setTrainerTips(e.target.value)}
                      placeholder="Визуальные подсказки и акценты от тренера..."
                      className="w-full p-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">
                    Тарифный уровень доступа к видео
                  </label>
                  <select
                    value={accessTier}
                    onChange={(e) => setAccessTier(e.target.value as AccessTier)}
                    className="w-full sm:w-72 h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  >
                    <option value="FREE">FREE (для всех авторизованных)</option>
                    <option value="CLIENT_ACTIVE">CLIENT_ACTIVE (для клиентов)</option>
                    <option value="COURSE_PRO">COURSE_PRO (для учеников курса)</option>
                    <option value="VIP">VIP</option>
                  </select>
                </div>
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-[#FAF1F3] border border-[#E8CDD4] text-sm text-[#7D4B57]">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowExerciseForm(false)}
                  className="h-11 px-5 rounded-xl bg-white border border-[#EAE0E3] text-sm font-medium text-[#2D292B] cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={savingExercise}
                  className="h-11 px-6 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
                >
                  {savingExercise
                    ? 'Сохранение...'
                    : editingExerciseId
                      ? 'Сохранить изменения'
                      : 'Сохранить упражнение'}
                </button>
              </div>
            </form>
          ) : (
            <div className="bg-white border border-[#EFE2E6] rounded-xl overflow-hidden">
              <div className="divide-y divide-[#F4EAED]">
                {sortedExercises.map((ex, idx) => {
                  const vidCount = ex.media.filter((m) => m.mediaType === 'video').length;
                  return (
                    <div
                      key={ex.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FCF9FA] transition-colors"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenExercise(ex.id)}
                          className="text-left text-sm sm:text-base font-semibold text-[#2D292B] hover:text-[#7D5862] truncate block max-w-full cursor-pointer"
                        >
                          {ex.title}
                        </button>
                        <p className="text-xs text-[#6E666A] truncate mt-1">
                          {ex.categoryName}
                          {ex.subcategoryName ? ` · ${ex.subcategoryName}` : ''} · {ex.equipment} ·{' '}
                          <span className="tabular-nums">{vidCount} видео</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!exSearch && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleMoveExercise(idx, -1)}
                              aria-label="Переместить выше"
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                            >
                              <ArrowUp className="w-4 h-4" strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveExercise(idx, 1)}
                              aria-label="Переместить ниже"
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                            >
                              <ArrowDown className="w-4 h-4" strokeWidth={1.5} />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyToClipboard(getExerciseShareUrl(ex.id));
                            if (ok) {
                              setCopiedExerciseId(ex.id);
                              setTimeout(() => {
                                setCopiedExerciseId((curr) => (curr === ex.id ? null : curr));
                              }, 2000);
                            } else {
                              onOpenExercise(ex.id);
                            }
                          }}
                          title="Скопировать ссылку на упражнение"
                          aria-label="Скопировать ссылку на упражнение"
                          className={`inline-flex items-center gap-1 h-9 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                            copiedExerciseId === ex.id
                              ? 'bg-[#F3F7F4] border-[#D5E2D8] text-[#3F5C48]'
                              : 'bg-white border-[#EAE0E3] text-[#6E666A] hover:border-[#D8A4B0] hover:text-[#2D292B]'
                          }`}
                        >
                          {copiedExerciseId === ex.id ? (
                            <>
                              <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                              <span className="hidden sm:inline">Скопировано</span>
                            </>
                          ) : (
                            <>
                              <Link2 className="w-3.5 h-3.5 text-[#7D5862]" strokeWidth={1.5} />
                              <span className="hidden sm:inline">Ссылка</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditExerciseForm(ex)}
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#FAF2F4] border border-[#EAD7DC] text-[#2D292B] text-xs font-medium hover:bg-[#F3E5E9] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#7D5862]" strokeWidth={1.5} />
                          <span>Изменить / Видео</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExercise(ex.id)}
                          aria-label="Удалить упражнение"
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#8A5460] hover:bg-[#FAF1F3] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CATEGORIES & SUBCATEGORIES */}
      {activeTab === 'categories' && (
        <div className="space-y-6">
          {catFeedback && (
            <div className="p-3.5 rounded-xl bg-[#FAF2F4] border border-[#E8CED5] text-sm text-[#2D292B]">
              {catFeedback}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleCreateCategory}
              className="bg-white border border-[#EFE2E6] rounded-xl p-6 space-y-4"
            >
              <h3 className="font-display text-2xl font-semibold text-[#2D292B]">
                Создать новую категорию
              </h3>
              <input
                type="text"
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Название категории (напр. РАСТЯЖКА И МОБИЛЬНОСТЬ)"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
              />
              <input
                type="text"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Краткое описание категории"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
              />
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
              >
                Добавить категорию
              </button>
            </form>

            <form
              onSubmit={handleCreateSubcategory}
              className="bg-white border border-[#EFE2E6] rounded-xl p-6 space-y-4"
            >
              <h3 className="font-display text-2xl font-semibold text-[#2D292B]">
                Создать подкатегорию
              </h3>
              <select
                value={newSubCatId}
                onChange={(e) => setNewSubCatId(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                placeholder="Название подкатегории"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
              />
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
              >
                Добавить подкатегорию
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="bg-white border border-[#EFE2E6] rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-base font-semibold text-[#2D292B]">{cat.name}</h4>
                    {cat.description && (
                      <p className="text-xs text-[#6E666A] mt-0.5">{cat.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingCat({
                          id: cat.id,
                          name: cat.name,
                          description: cat.description,
                          sortOrder: cat.sortOrder,
                        })
                      }
                      aria-label="Редактировать категорию"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat.id)}
                      aria-label="Удалить категорию"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8A5460] hover:bg-[#FAF1F3] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-[#F4EAED] border-t border-[#F4EAED] pt-2">
                  {cat.subcategories.map((sub) => (
                    <div
                      key={sub.id}
                      className="py-2 flex items-center justify-between text-xs text-[#4A4346]"
                    >
                      <span>{sub.name}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubcategory(sub.id)}
                        className="text-[#8A5460] hover:underline cursor-pointer"
                      >
                        Удалить
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {editingCat && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/35 p-4">
              <div className="w-full max-w-md bg-white rounded-xl p-6 border border-[#EFE2E6]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display text-2xl font-semibold text-[#2D292B]">
                    Редактировать категорию
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingCat(null)}
                    className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-[#FAF2F4] cursor-pointer"
                  >
                    <X className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>
                <form onSubmit={handleUpdateCategory} className="space-y-4">
                  <input
                    type="text"
                    required
                    value={editingCat.name}
                    onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  />
                  <input
                    type="text"
                    value={editingCat.description}
                    onChange={(e) =>
                      setEditingCat({ ...editingCat, description: e.target.value })
                    }
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  />
                  <button
                    type="submit"
                    className="w-full h-11 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
                  >
                    Сохранить
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PROGRAM BUILDER */}
      {activeTab === 'builder' && (
        <AdminProgramBuilder
          programs={programs}
          exercises={exercises}
          onRefresh={onRefreshAll}
        />
      )}

      {/* TAB 4: CLIENTS & ASSIGNMENTS */}
      {activeTab === 'clients' && (
        <AdminClientsTab
          users={users}
          programs={programs}
          assignments={assignments}
          onRefresh={onRefreshAll}
        />
      )}

      {/* TAB 5: ALL UPLOADED MATERIALS */}
      {activeTab === 'media' && (
        <div className="space-y-5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D292B]">
              Все загруженные видео и фотографии
            </h2>
            <p className="text-sm text-[#6E666A]">
              Защищённое хранилище медиаматериалов DAMALOVE FIT.
            </p>
          </div>

          {loadingMedia ? (
            <p className="text-sm text-[#6E666A]">Загрузка списка файлов...</p>
          ) : allMedia.length === 0 ? (
            <div className="bg-white border border-[#EFE2E6] rounded-xl p-10 text-center">
              <p className="text-sm text-[#6E666A]">
                Вы ещё не загружали видео или фотографии к упражнениям. Откройте любое упражнение во вкладке «Упражнения и видео» и загрузите файл.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {allMedia.map((m) => (
                <div
                  key={m.id}
                  className="bg-white border border-[#EFE2E6] rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  {m.mediaType === 'video' ? (
                    <video
                      src={m.url}
                      controls
                      preload="metadata"
                      className="w-full aspect-video bg-[#221E20]"
                    />
                  ) : (
                    <div className="aspect-video w-full bg-[#FAF2F4]">
                      <img
                        src={m.url}
                        alt={m.title || m.fileName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="p-4 space-y-2">
                    <p className="text-xs text-[#7D5862] font-medium">
                      {m.categoryName} · {m.exerciseTitle}
                    </p>
                    <p className="text-sm font-semibold text-[#2D292B] truncate">
                      {m.title || m.fileName}
                    </p>
                    <div className="flex items-center justify-between text-xs text-[#998F93] pt-2 border-t border-[#F4EAED]">
                      <span className="tabular-nums">
                        {formatFileSize(m.fileSize)} · {m.isPrivate ? 'Закрытый доступ' : 'Общий'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteMedia(m.id)}
                        className="text-[#8A5460] hover:underline cursor-pointer"
                      >
                        Удалить
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: FUTURE MONETIZATION */}
      {activeTab === 'monetization' && (
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D292B]">
              Архитектура тарифов и будущей монетизации
            </h2>
            <p className="text-sm text-[#6E666A]">
              Платёжные шлюзы пока не подключены. Уровни доступа (FREE, CLIENT_ACTIVE, COURSE_PRO, VIP) уже работают на уровне защиты видео и программ.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {products.map((p) => (
              <div
                key={p.id}
                className="bg-white border border-[#EFE2E6] rounded-xl p-6 space-y-3"
              >
                <p className="text-xs font-medium text-[#7D5862]">
                  {p.productType} · Тариф {p.tierCode}
                </p>
                <h3 className="text-base font-semibold text-[#2D292B]">{p.title}</h3>
                <p className="text-sm text-[#6E666A]">{p.description}</p>
                <p className="text-xl font-semibold text-[#2D292B] tabular-nums pt-2 border-t border-[#F4EAED]">
                  {p.priceRub.toLocaleString('ru-RU')} ₽
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
