import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Lock,
  PlayCircle,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  ExerciseMedia,
  MonetizationProduct,
  ProgramAssignment,
  User,
} from '../types/index.ts';

interface ProgramsAndCabinetViewProps {
  mode: 'programs' | 'cabinet';
  user: User | null;
  assignments: ProgramAssignment[];
  products: MonetizationProduct[];
  onRefreshAssignments: () => Promise<void>;
  onOpenExercise: (exerciseId: number) => void;
  onOpenAuth: () => void;
  onGoToAdminTab: (tab: 'builder' | 'clients') => void;
  onLogout: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Тренер (ADMIN)',
  CLIENT: 'Клиент на сопровождении (CLIENT)',
  FUTURE_STUDENT: 'Ученик (FUTURE_STUDENT)',
};

const TIER_LABELS: Record<string, string> = {
  FREE: 'Базовый доступ',
  CLIENT_ACTIVE: 'Персональное ведение',
  COURSE_PRO: 'Обучающий курс PRO',
  VIP: 'Полный VIP-доступ',
};

export function ProgramsAndCabinetView({
  mode,
  user,
  assignments,
  products,
  onRefreshAssignments,
  onOpenExercise,
  onOpenAuth,
  onGoToAdminTab,
  onLogout,
}: ProgramsAndCabinetViewProps) {
  const [videoModal, setVideoModal] = useState<{
    title: string;
    videos: ExerciseMedia[];
  } | null>(null);
  const [activeVideoIdx, setActiveVideoIdx] = useState(0);

  const [completingDay, setCompletingDay] = useState<{
    assignmentId: number;
    programDayId: number;
    dayTitle: string;
  } | null>(null);
  const [comment, setComment] = useState('');
  const [feelingRating, setFeelingRating] = useState(5);
  const [savingCompletion, setSavingCompletion] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');

  async function handleCompleteWorkout(e: FormEvent) {
    e.preventDefault();
    if (!completingDay) return;
    setSavingCompletion(true);
    setFeedbackMessage('');
    try {
      await apiRequest('/api/completions', {
        method: 'POST',
        body: JSON.stringify({
          assignmentId: completingDay.assignmentId,
          programDayId: completingDay.programDayId,
          clientComment: comment,
          feelingRating,
        }),
      });
      await onRefreshAssignments();
      setCompletingDay(null);
      setComment('');
      setFeelingRating(5);
      setFeedbackMessage('Тренировка отмечена выполненной и сохранена для тренера.');
    } catch (err) {
      setFeedbackMessage(err instanceof Error ? err.message : 'Ошибка сохранения отчёта.');
    } finally {
      setSavingCompletion(false);
    }
  }

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <div className="bg-white border border-[#EFE2E6] rounded-xl p-8 sm:p-10 text-center">
          <div className="w-11 h-11 rounded-xl bg-[#FAF2F4] border border-[#E8CED5] text-[#7D5862] flex items-center justify-center mx-auto mb-4">
            <Lock className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#2D292B]">
            {mode === 'programs' ? 'Персональные тренировочные программы' : 'Личный кабинет DAMALOVE FIT'}
          </h1>
          <p className="mt-3 text-sm text-[#6E666A] leading-relaxed">
            Для просмотра назначенных программ, закрытых видеоинструкций и отметки выполненных тренировок войдите под своим логином и паролем.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-6 h-11 px-7 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium transition-colors cursor-pointer"
          >
            Войти или зарегистрироваться
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-16">
      {/* Header / Profile Summary */}
      <div className="bg-white border border-[#EFE2E6] rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FAF2F4] border border-[#E8CED5] text-[#7D5862] flex items-center justify-center shrink-0">
            <UserIcon className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#7D5862] mb-1">
              {ROLE_LABELS[user.role] || user.role} · {TIER_LABELS[user.accessTier] || user.accessTier}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D292B]">
              {mode === 'cabinet' ? `Личный кабинет: ${user.fullName}` : 'Мои тренировочные программы'}
            </h1>
            <p className="mt-1 text-sm text-[#6E666A]">
              Логин: <span className="font-medium text-[#2D292B]">{user.login}</span>
              {user.email ? ` · ${user.email}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {user.role === 'ADMIN' && (
            <>
              <button
                type="button"
                onClick={() => onGoToAdminTab('builder')}
                className="h-10 px-4 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                Конструктор программ
              </button>
              <button
                type="button"
                onClick={() => onGoToAdminTab('clients')}
                className="h-10 px-4 rounded-xl bg-[#FAF2F4] hover:bg-[#F3E5E9] border border-[#EAD7DC] text-[#2D292B] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                Управление клиентами
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="h-10 px-4 rounded-xl bg-white hover:bg-[#FAF2F4] border border-[#EAE0E3] text-xs sm:text-sm font-medium text-[#2D292B] transition-colors whitespace-nowrap cursor-pointer"
          >
            Выйти
          </button>
        </div>
      </div>

      {feedbackMessage && (
        <div className="p-4 rounded-xl bg-[#F3F7F4] border border-[#D5E2D8] text-sm text-[#3F5C48]">
          {feedbackMessage}
        </div>
      )}

      {/* Assigned Programs */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl font-semibold text-[#2D292B]">
            {user.role === 'ADMIN' ? 'Назначенные программы клиентам' : 'Персональный тренировочный план'}
          </h2>
        </div>

        {assignments.length === 0 ? (
          <div className="bg-white border border-[#EFE2E6] rounded-xl p-8 sm:p-10 text-center space-y-3">
            <ClipboardList className="w-7 h-7 text-[#997780] mx-auto" strokeWidth={1.5} />
            <h3 className="text-base font-semibold text-[#2D292B]">
              {user.role === 'ADMIN'
                ? 'Пока нет назначенных программ клиентам'
                : 'Индивидуальная программа пока не назначена'}
            </h3>
            <p className="text-sm text-[#6E666A] max-w-md mx-auto">
              {user.role === 'ADMIN'
                ? 'Создайте программу в Конструкторе программ и назначьте её клиенту в разделе «Клиенты и доступы».'
                : 'Тренер скоро откроет доступ к вашей программе. Пока вы можете изучать библиотеку упражнений, базу знаний и памятки.'}
            </p>
            {user.role === 'ADMIN' && (
              <button
                type="button"
                onClick={() => onGoToAdminTab('builder')}
                className="mt-2 inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
              >
                Открыть конструктор
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {assignments.map((assignment) => (
              <div
                key={assignment.id}
                className="bg-white border border-[#EFE2E6] rounded-xl p-6 sm:p-8 space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#F4EAED] pb-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E666A] mb-1.5">
                      <span className="font-medium text-[#7D5862]">
                        {assignment.program.durationWeeks} нед.
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Старт: {assignment.startDate}</span>
                      {user.role === 'ADMIN' && assignment.clientName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Клиент: {assignment.clientName}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D292B]">
                      {assignment.program.title}
                    </h3>
                    {assignment.program.description && (
                      <p className="mt-2 text-sm text-[#6E666A] max-w-2xl">
                        {assignment.program.description}
                      </p>
                    )}
                    {assignment.trainerNote && (
                      <p className="mt-3 text-sm text-[#2D292B] bg-[#FAF2F4] border border-[#EFE2E6] rounded-xl px-4 py-2.5 inline-block">
                        Комментарий тренера: {assignment.trainerNote}
                      </p>
                    )}
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-xs text-[#998F93]">Выполнено тренировок</p>
                    <p className="text-2xl font-semibold text-[#2D292B] tabular-nums">
                      {assignment.completions.length}
                    </p>
                  </div>
                </div>

                {/* Days inside Program */}
                <div className="space-y-5">
                  {assignment.program.days.map((day) => {
                    const dayCompletions = assignment.completions.filter(
                      (c) => c.programDayId === day.id
                    );
                    const isDone = dayCompletions.length > 0;

                    return (
                      <div
                        key={day.id}
                        className="border border-[#EFE2E6] rounded-xl p-5 bg-[#FCF9F9] space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <p className="text-xs text-[#7D5862] font-medium">
                              Неделя {day.weekNumber} · День {day.dayNumber}
                            </p>
                            <h4 className="text-lg font-semibold text-[#2D292B]">{day.title}</h4>
                            {day.notes && (
                              <p className="mt-1 text-xs text-[#6E666A]">{day.notes}</p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setCompletingDay({
                                assignmentId: assignment.id,
                                programDayId: day.id,
                                dayTitle: day.title,
                              })
                            }
                            className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 border cursor-pointer ${
                              isDone
                                ? 'bg-[#F3F7F4] border-[#D5E2D8] text-[#3F5C48] hover:bg-[#EAF1EC]'
                                : 'bg-[#E5BAC4] hover:bg-[#DBA7B4] border-[#D8A4B0] text-[#2D292B]'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                            <span>
                              {isDone
                                ? `Выполнено (${dayCompletions.length}×) · Добавить отчёт`
                                : 'Отметить выполненной'}
                            </span>
                          </button>
                        </div>

                        {/* Exercises List */}
                        <div className="divide-y divide-[#EFE2E6] bg-white rounded-xl border border-[#EFE2E6]">
                          {day.exercises.map((pe, idx) => (
                            <div
                              key={pe.id}
                              className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                            >
                              <div className="flex items-start gap-3">
                                <span className="w-7 h-7 rounded-lg bg-[#FAF2F4] border border-[#E8CED5] text-[#2D292B] text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                                  {idx + 1}
                                </span>
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => onOpenExercise(pe.exerciseId)}
                                    className="text-left text-sm font-semibold text-[#2D292B] hover:text-[#7D5862] transition-colors cursor-pointer"
                                  >
                                    {pe.exerciseTitle}
                                  </button>
                                  <p className="text-xs text-[#998F93] mt-0.5">
                                    {pe.primaryMuscle} · {pe.equipment}
                                  </p>
                                  {pe.trainerComment && (
                                    <p className="mt-1.5 text-xs text-[#6E666A]">
                                      Тренер: {pe.trainerComment}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-4 lg:gap-6 shrink-0">
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                  <div>
                                    <span className="block text-[#998F93]">Подходы</span>
                                    <span className="font-semibold text-[#2D292B] tabular-nums">
                                      {pe.setsCount}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="block text-[#998F93]">Повторения</span>
                                    <span className="font-semibold text-[#2D292B] tabular-nums">
                                      {pe.repsRange}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="block text-[#998F93]">Вес</span>
                                    <span className="font-semibold text-[#2D292B] tabular-nums">
                                      {pe.workingWeight}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="block text-[#998F93]">Отдых</span>
                                    <span className="font-semibold text-[#2D292B] tabular-nums">
                                      {pe.restSeconds} сек
                                    </span>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (pe.videos.length > 0) {
                                      setActiveVideoIdx(0);
                                      setVideoModal({
                                        title: pe.exerciseTitle,
                                        videos: pe.videos,
                                      });
                                    } else {
                                      onOpenExercise(pe.exerciseId);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#FAF2F4] hover:bg-[#F3E5E9] border border-[#EAD7DC] text-[#2D292B] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  <PlayCircle className="w-4 h-4 text-[#7D5862]" strokeWidth={1.5} />
                                  <span>
                                    {pe.videos.length > 0 ? 'Видеоинструкция' : 'Карточка техники'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Latest client comments */}
                        {dayCompletions.length > 0 && (
                          <div className="space-y-2 pt-1">
                            {dayCompletions.slice(0, 3).map((comp) => (
                              <div
                                key={comp.id}
                                className="text-xs text-[#6E666A] bg-white border border-[#EFE2E6] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
                              >
                                <div>
                                  <span className="font-medium text-[#2D292B]">
                                    Отметка о выполнении ({comp.completedAt.slice(0, 10)})
                                  </span>
                                  {comp.clientComment && (
                                    <span className="ml-2 text-[#6E666A]">— {comp.clientComment}</span>
                                  )}
                                </div>
                                <span className="text-[#7D5862] font-medium tabular-nums">
                                  Самочувствие: {comp.feelingRating}/5
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Future Monetization Roadmap Preview */}
      {products.length > 0 && (
        <section className="space-y-5 pt-6 border-t border-[#EFE2E6]">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7D5862] mb-1">
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Образовательные направления DAMALOVE FIT</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D292B]">
              Тарифы и обучающие программы
            </h2>
            <p className="mt-1 text-sm text-[#6E666A]">
              Подготовленная архитектура доступа к курсам и библиотеке. Оплата будет подключена на следующем этапе развития платформы.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="bg-white border border-[#EFE2E6] rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <p className="text-xs text-[#7D5862] font-medium mb-1">
                    {TIER_LABELS[prod.tierCode] || prod.tierCode}
                  </p>
                  <h3 className="text-base font-semibold text-[#2D292B]">{prod.title}</h3>
                  <p className="mt-2 text-sm text-[#6E666A] leading-relaxed">{prod.description}</p>
                </div>
                <div className="mt-5 pt-4 border-t border-[#F4EAED] flex items-center justify-between">
                  <span className="text-lg font-semibold text-[#2D292B] tabular-nums">
                    {prod.priceRub.toLocaleString('ru-RU')} ₽
                  </span>
                  <span className="text-xs text-[#998F93]">Скоро открытие</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Video Instruction Modal */}
      {videoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl bg-white rounded-xl overflow-hidden border border-[#EFE2E6]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE2E6]">
              <h3 className="text-base font-semibold text-[#2D292B] truncate pr-4">
                {videoModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setVideoModal(null)}
                aria-label="Закрыть видео"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="bg-[#221E20]">
              <video
                key={videoModal.videos[activeVideoIdx]?.url}
                src={videoModal.videos[activeVideoIdx]?.url}
                controls
                playsInline
                autoPlay
                className="w-full aspect-video object-contain"
              />
            </div>
            {videoModal.videos.length > 1 && (
              <div className="p-4 flex flex-wrap gap-2 bg-[#FCF9F9]">
                {videoModal.videos.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setActiveVideoIdx(idx)}
                    className={`h-9 px-3.5 rounded-xl text-xs font-medium border cursor-pointer ${
                      idx === activeVideoIdx
                        ? 'bg-[#E5BAC4] border-[#D8A4B0] text-[#2D292B]'
                        : 'bg-white border-[#EFE2E6] text-[#6E666A]'
                    }`}
                  >
                    {v.title || `Видео ${idx + 1}`}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Workout Completion Modal */}
      {completingDay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/35 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-xl p-6 sm:p-7 border border-[#EFE2E6]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-2xl font-semibold text-[#2D292B]">
                Отчёт о тренировке
              </h3>
              <button
                type="button"
                onClick={() => setCompletingDay(null)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <p className="text-sm text-[#6E666A] mb-5">{completingDay.dayTitle}</p>

            <form onSubmit={handleCompleteWorkout} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-2">
                  Оценка самочувствия (от 1 до 5)
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => setFeelingRating(rating)}
                      className={`flex-1 h-10 rounded-xl text-sm font-semibold tabular-nums border transition-colors cursor-pointer ${
                        feelingRating === rating
                          ? 'bg-[#E5BAC4] border-[#D8A4B0] text-[#2D292B]'
                          : 'bg-[#FCF9F9] border-[#EAE0E3] text-[#6E666A]'
                      }`}
                    >
                      {rating}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1.5">
                  Комментарий тренеру (веса, ощущения, вопросы)
                </label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Например: в ягодичном мосте сделала 45 кг на 12 повторений, техника ощущалась отлично"
                  className="w-full p-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm text-[#2D292B] focus:outline-none focus:border-[#D8A4B0] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={savingCompletion}
                className="w-full h-11 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium transition-colors cursor-pointer"
              >
                {savingCompletion ? 'Сохранение...' : 'Сохранить выполнение'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
