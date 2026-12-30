import { useState } from 'react';
import { ArrowLeft, Bookmark, Check, Link2, Lock, PlayCircle, Video } from 'lucide-react';
import { copyToClipboard, getExerciseShareUrl } from '../lib/links.ts';
import type { Exercise, User } from '../types/index.ts';

interface ExerciseDetailViewProps {
  exercise: Exercise;
  user: User | null;
  isSaved?: boolean;
  onToggleSave?: () => void;
  onBack: () => void;
  onOpenAuth: () => void;
}

export function ExerciseDetailView({
  exercise,
  user,
  isSaved = false,
  onToggleSave,
  onBack,
  onOpenAuth,
}: ExerciseDetailViewProps) {
  const videos = exercise.media.filter((m) => m.mediaType === 'video');
  const galleryImages = exercise.media.filter((m) => m.mediaType === 'image');
  // Show cover photo inside exercise card ONLY if uploaded by admin (/api/media/...)
  const adminCoverUrl = exercise.coverUrl.startsWith('/api/media/') ? exercise.coverUrl : '';

  const [activeVideoIdx, setActiveVideoIdx] = useState(0);
  const [videoError, setVideoError] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showManualLink, setShowManualLink] = useState(false);

  const shareUrl = getExerciseShareUrl(exercise.id);

  async function handleCopyLink() {
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } else {
      setShowManualLink(true);
    }
  }

  const activeVideo = videos[activeVideoIdx] || null;
  const requiresAuthForVideo = Boolean(activeVideo?.isPrivate && !user);
  const hasAnyMedia = videos.length > 0 || galleryImages.length > 0 || Boolean(adminCoverUrl);

  return (
    <div className="space-y-8 pb-16">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-[#EFE2E6] hover:border-[#D8A4B0] text-sm font-medium text-[#2D292B] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#7D5862]" strokeWidth={1.5} />
            <span>Назад к библиотеке</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl border text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                copiedLink
                  ? 'bg-[#F3F7F4] border-[#D5E2D8] text-[#3F5C48]'
                  : 'bg-white border-[#EFE2E6] hover:border-[#D8A4B0] text-[#2D292B]'
              }`}
            >
              {copiedLink ? (
                <>
                  <Check className="w-4 h-4" strokeWidth={1.5} />
                  <span>Ссылка скопирована</span>
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4 text-[#7D5862]" strokeWidth={1.5} />
                  <span>Скопировать ссылку</span>
                </>
              )}
            </button>

            {onToggleSave && (
              <button
                type="button"
                onClick={onToggleSave}
                className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl border text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  isSaved
                    ? 'bg-[#E5BAC4] border-[#D8A4B0] text-[#2D292B]'
                    : 'bg-[#FAF2F4] border-[#EAD7DC] hover:border-[#D8A4B0] text-[#2D292B]'
                }`}
              >
                <Bookmark
                  className={`w-4 h-4 ${isSaved ? 'fill-[#7D5862] text-[#7D5862]' : 'text-[#7D5862]'}`}
                  strokeWidth={1.5}
                />
                <span>{isSaved ? 'В сохранённых' : 'Сохранить'}</span>
              </button>
            )}
          </div>
        </div>

        {showManualLink && (
          <div className="p-3 rounded-xl bg-white border border-[#EFE2E6] flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
            <span className="text-[#6E666A] shrink-0">Прямая ссылка на упражнение:</span>
            <input
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 h-9 px-3 rounded-lg bg-[#FCF9F9] border border-[#EAE0E3] text-[#2D292B]"
            />
          </div>
        )}
      </div>

      {/* Header + Admin-Uploaded Media */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Exercise Specs & Title */}
        <div
          className={`${
            hasAnyMedia ? 'lg:col-span-5' : 'lg:col-span-12'
          } bg-white border border-[#EFE2E6] rounded-xl p-6 sm:p-8 space-y-6`}
        >
          <div>
            <p className="text-xs font-medium text-[#7D5862] mb-2">
              {exercise.categoryName}
              {exercise.subcategoryName ? ` · ${exercise.subcategoryName}` : ''}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D292B] leading-tight">
              {exercise.title}
            </h1>
          </div>

          <dl className="divide-y divide-[#F4EAED] text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#6E666A]">Основная мышца</dt>
              <dd className="font-medium text-[#2D292B] text-right">{exercise.primaryMuscle}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#6E666A]">Дополнительные мышцы</dt>
              <dd className="font-medium text-[#2D292B] text-right">
                {exercise.secondaryMuscles || 'Не указаны'}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#6E666A]">Оборудование</dt>
              <dd className="font-medium text-[#2D292B] text-right">{exercise.equipment}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#6E666A]">Тип упражнения</dt>
              <dd className="font-medium text-[#2D292B] text-right">{exercise.exerciseType}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#6E666A]">Уровень сложности</dt>
              <dd className="font-medium text-[#2D292B] text-right">{exercise.difficulty}</dd>
            </div>
          </dl>

          {!hasAnyMedia && (
            <div className="p-4 rounded-xl bg-[#FAF2F4] border border-[#EFE2E6] flex items-center gap-3 text-xs text-[#6E666A]">
              <Video className="w-4 h-4 text-[#7D5862] shrink-0" strokeWidth={1.5} />
              <span>Видеоинструкция и фотографии появятся здесь после загрузки администратором.</span>
            </div>
          )}
        </div>

        {/* Right: Videos & Photos ONLY if uploaded by admin */}
        {hasAnyMedia && (
          <div className="lg:col-span-7 space-y-4">
            {activeVideo && (
              <div className="bg-white border border-[#EFE2E6] rounded-xl overflow-hidden">
                {requiresAuthForVideo ? (
                  <div className="aspect-video bg-[#FAF2F4] flex flex-col items-center justify-center p-8 text-center">
                    <div className="w-11 h-11 rounded-xl bg-white border border-[#E8CED5] text-[#7D5862] flex items-center justify-center mb-3">
                      <Lock className="w-5 h-5" strokeWidth={1.5} />
                    </div>
                    <h3 className="text-base font-semibold text-[#2D292B]">
                      Видео доступно после входа в кабинет
                    </h3>
                    <p className="mt-1.5 text-sm text-[#6E666A] max-w-md">
                      Видеоматериалы DAMALOVE FIT защищены от публичного доступа. Авторизуйтесь, чтобы посмотреть технику выполнения.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="mt-5 h-10 px-6 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium transition-colors cursor-pointer"
                    >
                      Войти в аккаунт
                    </button>
                  </div>
                ) : videoError ? (
                  <div className="aspect-video bg-[#FAF2F4] flex flex-col items-center justify-center p-8 text-center">
                    <p className="text-base font-medium text-[#2D292B]">
                      Доступ к этому видео ограничен вашим текущим тарифом
                    </p>
                    <p className="mt-1 text-sm text-[#6E666A]">
                      Обратитесь к тренеру для активации персональной программы или курса.
                    </p>
                  </div>
                ) : (
                  <video
                    key={activeVideo.url}
                    src={activeVideo.url}
                    controls
                    playsInline
                    preload="metadata"
                    poster={adminCoverUrl || undefined}
                    onError={() => setVideoError(true)}
                    className="w-full aspect-video bg-[#221E20] object-contain"
                  />
                )}
              </div>
            )}

            {videos.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {videos.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setVideoError(false);
                      setActiveVideoIdx(idx);
                    }}
                    className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-medium transition-colors border cursor-pointer ${
                      idx === activeVideoIdx
                        ? 'bg-[#E5BAC4] border-[#D8A4B0] text-[#2D292B]'
                        : 'bg-white border-[#EFE2E6] text-[#6E666A] hover:border-[#D8A4B0] hover:text-[#2D292B]'
                    }`}
                  >
                    <PlayCircle className="w-4 h-4" strokeWidth={1.5} />
                    <span>{v.title || `Видео ${idx + 1}`}</span>
                  </button>
                ))}
              </div>
            )}

            {adminCoverUrl && !activeVideo && (
              <div className="bg-white border border-[#EFE2E6] rounded-xl overflow-hidden">
                <img
                  src={adminCoverUrl}
                  alt={exercise.title}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[420px] object-cover"
                />
              </div>
            )}

            {galleryImages.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {galleryImages.map((img) => (
                  <div
                    key={img.id}
                    className="aspect-[4/3] rounded-xl overflow-hidden border border-[#EFE2E6] bg-white"
                  >
                    <img
                      src={img.url}
                      alt={img.title || exercise.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Detailed Biomechanics & Technique Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#EFE2E6] rounded-xl p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-[#2D292B] mb-3">
              Исходное положение
            </h2>
            <p className="text-sm sm:text-base text-[#4A4346] leading-relaxed whitespace-pre-line">
              {exercise.startingPosition || 'Тренер пока не добавил описание исходного положения.'}
            </p>
          </div>

          <div className="bg-white border border-[#EFE2E6] rounded-xl p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-[#2D292B] mb-4">
              Техника выполнения
            </h2>
            {exercise.techniqueSteps.length > 0 ? (
              <ol className="space-y-4">
                {exercise.techniqueSteps.map((step, index) => (
                  <li key={index} className="flex gap-4 items-start">
                    <span className="w-7 h-7 rounded-lg bg-[#FAF2F4] border border-[#E8CED5] text-[#2D292B] text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                      {index + 1}
                    </span>
                    <span className="text-sm sm:text-base text-[#4A4346] leading-relaxed">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-[#6E666A]">Пошаговая техника пока не заполнена.</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#EFE2E6] rounded-xl p-6">
            <h3 className="text-base font-semibold text-[#2D292B] mb-2">Дыхание</h3>
            <p className="text-sm text-[#4A4346] leading-relaxed">
              {exercise.breathing || 'Выдох на усилие (на сокращённую позицию), вдох на растяжение.'}
            </p>
          </div>

          <div className="bg-white border border-[#EFE2E6] rounded-xl p-6">
            <h3 className="text-base font-semibold text-[#2D292B] mb-2">Амплитуда движения</h3>
            <p className="text-sm text-[#4A4346] leading-relaxed">
              {exercise.amplitude || 'Полная контролируемая амплитуда без потери напряжения.'}
            </p>
          </div>

          <div className="bg-[#FAF4F5] border border-[#EFE2E6] rounded-xl p-6">
            <h3 className="text-base font-semibold text-[#2D292B] mb-2">Частые ошибки</h3>
            <p className="text-sm text-[#4A4346] leading-relaxed whitespace-pre-line">
              {exercise.commonMistakes || 'Избегайте инерции и потери нейтрального положения корпуса.'}
            </p>
          </div>

          <div className="bg-[#FAF2F4] border border-[#E8CED5] rounded-xl p-6">
            <h3 className="text-base font-semibold text-[#2D292B] mb-2">Рекомендации тренера</h3>
            <p className="text-sm text-[#4A4346] leading-relaxed whitespace-pre-line">
              {exercise.trainerTips || 'Сфокусируйтесь на нейромышечной связи и плавной негативной фазе.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
