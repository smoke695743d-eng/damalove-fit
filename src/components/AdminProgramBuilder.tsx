import { useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  PlayCircle,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { Exercise, ExerciseMedia, Program } from '../types/index.ts';

interface DraftProgramExercise {
  exerciseId: number;
  exerciseTitle: string;
  setsCount: number;
  repsRange: string;
  workingWeight: string;
  restSeconds: number;
  trainerComment: string;
}

interface DraftProgramDay {
  weekNumber: number;
  dayNumber: number;
  title: string;
  notes: string;
  exercises: DraftProgramExercise[];
}

interface AdminProgramBuilderProps {
  programs: Program[];
  exercises: Exercise[];
  onRefresh: () => Promise<void>;
}

export function AdminProgramBuilder({
  programs,
  exercises,
  onRefresh,
}: AdminProgramBuilderProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationWeeks, setDurationWeeks] = useState(4);
  const [goal, setGoal] = useState('');
  const [accessTier, setAccessTier] = useState<'FREE' | 'CLIENT_ACTIVE' | 'COURSE_PRO' | 'VIP'>('CLIENT_ACTIVE');
  const [days, setDays] = useState<DraftProgramDay[]>([]);

  const [pickerDayIdx, setPickerDayIdx] = useState<number | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');

  const [videoModal, setVideoModal] = useState<{ title: string; videos: ExerciseMedia[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function openNewProgram() {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setDurationWeeks(4);
    setGoal('');
    setAccessTier('CLIENT_ACTIVE');
    setDays([
      {
        weekNumber: 1,
        dayNumber: 1,
        title: 'Тренировка 1: Нижняя часть тела',
        notes: '',
        exercises: [],
      },
    ]);
    setError('');
    setMessage('');
    setIsFormOpen(true);
  }

  function openEditProgram(prog: Program) {
    setEditingId(prog.id);
    setTitle(prog.title);
    setDescription(prog.description);
    setDurationWeeks(prog.durationWeeks);
    setGoal(prog.goal);
    setAccessTier(prog.accessTier);
    setDays(
      prog.days.map((d) => ({
        weekNumber: d.weekNumber,
        dayNumber: d.dayNumber,
        title: d.title,
        notes: d.notes,
        exercises: d.exercises.map((e) => ({
          exerciseId: e.exerciseId,
          exerciseTitle: e.exerciseTitle,
          setsCount: e.setsCount,
          repsRange: e.repsRange,
          workingWeight: e.workingWeight,
          restSeconds: e.restSeconds,
          trainerComment: e.trainerComment,
        })),
      }))
    );
    setError('');
    setMessage('');
    setIsFormOpen(true);
  }

  function addDay() {
    const nextIdx = days.length + 1;
    setDays((prev) => [
      ...prev,
      {
        weekNumber: Math.ceil(nextIdx / 3),
        dayNumber: nextIdx,
        title: `Тренировка ${nextIdx}`,
        notes: '',
        exercises: [],
      },
    ]);
  }

  function removeDay(dayIdx: number) {
    setDays((prev) => prev.filter((_, idx) => idx !== dayIdx));
  }

  function addExerciseToDay(dayIdx: number, ex: Exercise) {
    setDays((prev) =>
      prev.map((d, idx) =>
        idx === dayIdx
          ? {
              ...d,
              exercises: [
                ...d.exercises,
                {
                  exerciseId: ex.id,
                  exerciseTitle: ex.title,
                  setsCount: 3,
                  repsRange: '10–12',
                  workingWeight: 'Подбор по ощущениям',
                  restSeconds: 90,
                  trainerComment: '',
                },
              ],
            }
          : d
      )
    );
    setPickerDayIdx(null);
    setPickerSearch('');
  }

  function moveExerciseInDay(dayIdx: number, exIdx: number, dir: -1 | 1) {
    setDays((prev) =>
      prev.map((d, idx) => {
        if (idx !== dayIdx) return d;
        const target = exIdx + dir;
        if (target < 0 || target >= d.exercises.length) return d;
        const copy = [...d.exercises];
        const [item] = copy.splice(exIdx, 1);
        copy.splice(target, 0, item);
        return { ...d, exercises: copy };
      })
    );
  }

  function removeExerciseFromDay(dayIdx: number, exIdx: number) {
    setDays((prev) =>
      prev.map((d, idx) =>
        idx === dayIdx
          ? { ...d, exercises: d.exercises.filter((_, i) => i !== exIdx) }
          : d
      )
    );
  }

  function updateExerciseField(
    dayIdx: number,
    exIdx: number,
    patch: Partial<DraftProgramExercise>
  ) {
    setDays((prev) =>
      prev.map((d, idx) =>
        idx === dayIdx
          ? {
              ...d,
              exercises: d.exercises.map((item, i) =>
                i === exIdx ? { ...item, ...patch } : item
              ),
            }
          : d
      )
    );
  }

  async function handleSaveProgram(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        title,
        description,
        durationWeeks,
        goal,
        accessTier,
        isTemplate: true,
        days,
      };
      if (editingId) {
        await apiRequest(`/api/programs/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMessage('Программа тренировок обновлена.');
      } else {
        await apiRequest('/api/programs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage('Новая программа тренировок создана.');
      }
      await onRefresh();
      setIsFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения программы.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProgram(id: number) {
    await apiRequest(`/api/programs/${id}`, { method: 'DELETE' });
    await onRefresh();
  }

  const filteredPickerExercises = exercises.filter((ex) => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      ex.title.toLowerCase().includes(q) ||
      ex.primaryMuscle.toLowerCase().includes(q) ||
      (ex.categoryName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D292B]">
            Конструктор тренировочных программ
          </h2>
          <p className="text-sm text-[#6E666A]">
            Создавайте программы по неделям и дням, настраивайте подходы, повторения, вес и отдых.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewProgram}
          className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={1.5} />
          <span>Создать программу</span>
        </button>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-[#F3F7F4] border border-[#D5E2D8] text-sm text-[#3F5C48]">
          {message}
        </div>
      )}

      {isFormOpen ? (
        <form
          onSubmit={handleSaveProgram}
          className="bg-white border border-[#EFE2E6] rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-[#F4EAED] pb-4">
            <h3 className="font-display text-2xl font-semibold text-[#2D292B]">
              {editingId ? 'Редактирование программы' : 'Новая тренировочная программа'}
            </h3>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#6E666A] mb-1">
                Название программы
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Например: Силовой акцент на ягодицы (4 недели)"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">
                  Длительность (недель)
                </label>
                <input
                  type="number"
                  min={1}
                  max={52}
                  value={durationWeeks}
                  onChange={(e) => setDurationWeeks(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">
                  Тариф доступа
                </label>
                <select
                  value={accessTier}
                  onChange={(e) => setAccessTier(e.target.value as typeof accessTier)}
                  className="w-full h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                >
                  <option value="CLIENT_ACTIVE">Клиенты (CLIENT_ACTIVE)</option>
                  <option value="COURSE_PRO">Курс (COURSE_PRO)</option>
                  <option value="FREE">Бесплатный</option>
                  <option value="VIP">VIP</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#6E666A] mb-1">Цель цикла</label>
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Тонус, рекомпозиция, укрепление спины..."
                className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#6E666A] mb-1">Описание</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Краткие рекомендации по графику тренировок"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
              />
            </div>
          </div>

          <div className="space-y-5 pt-2">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold text-[#2D292B]">
                Тренировочные дни ({days.length})
              </h4>
              <button
                type="button"
                onClick={addDay}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#FAF2F4] border border-[#EAD7DC] text-[#2D292B] text-xs font-medium hover:bg-[#F3E5E9] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Добавить день</span>
              </button>
            </div>

            {days.map((day, dIdx) => (
              <div
                key={dIdx}
                className="border border-[#EFE2E6] rounded-xl p-5 bg-[#FCF9F9] space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-[#6E666A] mb-1">Неделя</label>
                    <input
                      type="number"
                      min={1}
                      value={day.weekNumber}
                      onChange={(e) =>
                        setDays((prev) =>
                          prev.map((item, i) =>
                            i === dIdx ? { ...item, weekNumber: Number(e.target.value) } : item
                          )
                        )
                      }
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#EAE0E3] text-sm tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-[#6E666A] mb-1">День</label>
                    <input
                      type="number"
                      min={1}
                      value={day.dayNumber}
                      onChange={(e) =>
                        setDays((prev) =>
                          prev.map((item, i) =>
                            i === dIdx ? { ...item, dayNumber: Number(e.target.value) } : item
                          )
                        )
                      }
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#EAE0E3] text-sm tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-7">
                    <label className="block text-xs text-[#6E666A] mb-1">
                      Название тренировочного дня
                    </label>
                    <input
                      type="text"
                      required
                      value={day.title}
                      onChange={(e) =>
                        setDays((prev) =>
                          prev.map((item, i) =>
                            i === dIdx ? { ...item, title: e.target.value } : item
                          )
                        )
                      }
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#EAE0E3] text-sm"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeDay(dIdx)}
                      aria-label="Удалить день"
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-[#8A5460] hover:bg-[#FAF1F3] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={day.notes}
                  onChange={(e) =>
                    setDays((prev) =>
                      prev.map((item, i) =>
                        i === dIdx ? { ...item, notes: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Общий комментарий тренера к этому дню тренировки..."
                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#EAE0E3] text-xs"
                />

                <div className="space-y-3">
                  {day.exercises.map((pe, eIdx) => {
                    const libEx = exercises.find((x) => x.id === pe.exerciseId);
                    const videos = libEx?.media.filter((m) => m.mediaType === 'video') || [];
                    return (
                      <div
                        key={`${pe.exerciseId}-${eIdx}`}
                        className="bg-white border border-[#EFE2E6] rounded-xl p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-lg bg-[#FAF2F4] border border-[#E8CED5] text-[#2D292B] text-xs font-semibold flex items-center justify-center tabular-nums">
                              {eIdx + 1}
                            </span>
                            <span className="text-sm font-semibold text-[#2D292B]">
                              {pe.exerciseTitle}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            {videos.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setVideoModal({ title: pe.exerciseTitle, videos })
                                }
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#FAF2F4] border border-[#EAD7DC] text-[#2D292B] text-xs font-medium cursor-pointer"
                              >
                                <PlayCircle className="w-3.5 h-3.5 text-[#7D5862]" strokeWidth={1.5} />
                                <span>Видео</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => moveExerciseInDay(dIdx, eIdx, -1)}
                              aria-label="Выше"
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                            >
                              <ArrowUp className="w-4 h-4" strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveExerciseInDay(dIdx, eIdx, 1)}
                              aria-label="Ниже"
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                            >
                              <ArrowDown className="w-4 h-4" strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeExerciseFromDay(dIdx, eIdx)}
                              aria-label="Убрать упражнение"
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8A5460] hover:bg-[#FAF1F3] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[11px] text-[#6E666A] mb-1">
                              Подходы
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={pe.setsCount}
                              onChange={(e) =>
                                updateExerciseField(dIdx, eIdx, {
                                  setsCount: Number(e.target.value),
                                })
                              }
                              className="w-full h-9 px-2.5 rounded-lg bg-[#FCF9F9] border border-[#EAE0E3] text-xs tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-[#6E666A] mb-1">
                              Повторения
                            </label>
                            <input
                              type="text"
                              value={pe.repsRange}
                              onChange={(e) =>
                                updateExerciseField(dIdx, eIdx, { repsRange: e.target.value })
                              }
                              className="w-full h-9 px-2.5 rounded-lg bg-[#FCF9F9] border border-[#EAE0E3] text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-[#6E666A] mb-1">
                              Рабочий вес
                            </label>
                            <input
                              type="text"
                              value={pe.workingWeight}
                              onChange={(e) =>
                                updateExerciseField(dIdx, eIdx, {
                                  workingWeight: e.target.value,
                                })
                              }
                              className="w-full h-9 px-2.5 rounded-lg bg-[#FCF9F9] border border-[#EAE0E3] text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-[#6E666A] mb-1">
                              Отдых (сек)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={15}
                              value={pe.restSeconds}
                              onChange={(e) =>
                                updateExerciseField(dIdx, eIdx, {
                                  restSeconds: Number(e.target.value),
                                })
                              }
                              className="w-full h-9 px-2.5 rounded-lg bg-[#FCF9F9] border border-[#EAE0E3] text-xs tabular-nums"
                            />
                          </div>
                        </div>

                        <input
                          type="text"
                          value={pe.trainerComment}
                          onChange={(e) =>
                            updateExerciseField(dIdx, eIdx, {
                              trainerComment: e.target.value,
                            })
                          }
                          placeholder="Комментарий тренера к упражнению (темп, пауза, акцент)..."
                          className="w-full h-9 px-3 rounded-lg bg-[#FCF9F9] border border-[#EAE0E3] text-xs"
                        />
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setPickerDayIdx(dIdx)}
                    className="w-full h-10 rounded-xl border border-dashed border-[#D8A4B0] text-[#7D5862] hover:bg-[#FAF2F4] text-xs font-medium transition-colors cursor-pointer"
                  >
                    + Добавить упражнение из библиотеки
                  </button>
                </div>
              </div>
            ))}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#FAF1F3] border border-[#E8CDD4] text-sm text-[#7D4B57]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="h-11 px-5 rounded-xl bg-white border border-[#EAE0E3] text-sm font-medium text-[#2D292B] cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-11 px-6 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
            >
              {saving ? 'Сохранение...' : 'Сохранить программу'}
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {programs.map((prog) => (
            <div
              key={prog.id}
              className="bg-white border border-[#EFE2E6] rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#7D5862] font-medium mb-1.5">
                  <span>
                    {prog.durationWeeks} нед. · {prog.days.length} тренировочных дней
                  </span>
                  <span className="text-[#998F93]">{prog.accessTier}</span>
                </div>
                <h3 className="text-base font-semibold text-[#2D292B]">{prog.title}</h3>
                {prog.goal && (
                  <p className="mt-1 text-xs text-[#6E666A]">Цель: {prog.goal}</p>
                )}
                {prog.description && (
                  <p className="mt-2 text-sm text-[#6E666A] line-clamp-2">{prog.description}</p>
                )}
              </div>

              <div className="mt-5 pt-4 border-t border-[#F4EAED] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEditProgram(prog)}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#FAF2F4] border border-[#EAD7DC] text-[#2D292B] text-xs font-medium hover:bg-[#F3E5E9] cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#7D5862]" strokeWidth={1.5} />
                  <span>Редактировать</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteProgram(prog.id)}
                  aria-label="Удалить программу"
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-[#8A5460] hover:bg-[#FAF1F3] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {pickerDayIdx !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/35 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl bg-white rounded-xl p-6 border border-[#EFE2E6] max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-2xl font-semibold text-[#2D292B]">
                Выбрать упражнение из базы
              </h3>
              <button
                type="button"
                onClick={() => setPickerDayIdx(null)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <input
              type="search"
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder="Поиск упражнения по названию или группе мышц..."
              className="w-full h-11 px-4 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm mb-4"
            />
            <div className="overflow-y-auto divide-y divide-[#F4EAED] flex-1">
              {filteredPickerExercises.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => addExerciseToDay(pickerDayIdx, ex)}
                  className="w-full text-left py-3 px-2 hover:bg-[#FAF2F4] rounded-xl transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-medium text-[#2D292B]">{ex.title}</p>
                    <p className="text-xs text-[#6E666A]">
                      {ex.categoryName} · {ex.primaryMuscle} · {ex.equipment}
                    </p>
                  </div>
                  <Plus className="w-4 h-4 text-[#7D5862] shrink-0" strokeWidth={1.5} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {videoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/40 p-4">
          <div className="w-full max-w-2xl bg-white rounded-xl overflow-hidden border border-[#EFE2E6]">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#EFE2E6]">
              <h4 className="text-sm font-semibold text-[#2D292B]">{videoModal.title}</h4>
              <button
                type="button"
                onClick={() => setVideoModal(null)}
                className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-[#FAF2F4] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <video
              src={videoModal.videos[0]?.url}
              controls
              playsInline
              autoPlay
              className="w-full aspect-video bg-[#221E20]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
