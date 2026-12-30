import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, UserPlus, X } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import type { User } from '../types/index.ts';

interface AuthModalProps {
  isOpen: boolean;
  needsAdminSetup: boolean;
  onClose: () => void;
  onAuthenticated: (user: User) => void;
}

export function AuthModal({ isOpen, needsAdminSetup, onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'bootstrap'>(
    needsAdminSetup ? 'bootstrap' : 'login'
  );
  const [login, setLogin] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const activeMode: 'login' | 'register' | 'bootstrap' = needsAdminSetup
    ? 'bootstrap'
    : mode === 'bootstrap'
      ? 'login'
      : mode;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (activeMode === 'bootstrap') {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/bootstrap-admin', {
          method: 'POST',
          body: JSON.stringify({ login, email, fullName, password }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else if (activeMode === 'register') {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/register-student', {
          method: 'POST',
          body: JSON.stringify({ login, email, fullName, password }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ login, password }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      }
      setShowPassword(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Произошла ошибка авторизации.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/30 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-md bg-white border border-[#EFE2E6] rounded-xl p-6 sm:p-8">
        <button
          type="button"
          onClick={() => {
            setShowPassword(false);
            onClose();
          }}
          aria-label="Закрыть окно входа"
          className="absolute top-5 right-5 w-9 h-9 flex items-center justify-center rounded-xl text-[#6E666A] hover:bg-[#FAF2F4] hover:text-[#2D292B] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>

        {needsAdminSetup ? (
          <div className="mb-6 pr-6">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#7D5862] mb-2">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
              <span>Первичная настройка платформы</span>
            </div>
            <h2 className="font-display text-3xl font-semibold text-[#2D292B] leading-tight">
              Создайте аккаунт тренера
            </h2>
            <p className="mt-2 text-sm text-[#6E666A] leading-relaxed">
              Задайте логин и пароль администратора (ADMIN) для управления библиотекой упражнений, видео и клиентами.
            </p>
          </div>
        ) : (
          <div className="mb-6 pr-6">
            <h2 className="font-display text-3xl font-semibold text-[#2D292B] leading-tight">
              {activeMode === 'register' ? 'Регистрация ученика' : 'Вход в DAMALOVE FIT'}
            </h2>
            <p className="mt-1.5 text-sm text-[#6E666A]">
              {activeMode === 'register'
                ? 'Создайте аккаунт для доступа к материалам и будущим курсам.'
                : 'Введите логин или email и пароль, выданные тренером.'}
            </p>
          </div>
        )}

        {!needsAdminSetup && (
          <div className="flex items-center gap-1 p-1 bg-[#FAF2F4] border border-[#EFE2E6] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setShowPassword(false);
                setError('');
              }}
              className={`flex-1 py-2 px-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeMode === 'login'
                  ? 'bg-white text-[#2D292B] border border-[#EFE2E6]'
                  : 'text-[#6E666A] hover:text-[#2D292B]'
              }`}
            >
              Войти
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setShowPassword(false);
                setError('');
              }}
              className={`flex-1 py-2 px-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeMode === 'register'
                  ? 'bg-white text-[#2D292B] border border-[#EFE2E6]'
                  : 'text-[#6E666A] hover:text-[#2D292B]'
              }`}
            >
              Новый ученик
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {(activeMode === 'bootstrap' || activeMode === 'register') && (
            <div>
              <label className="block text-xs font-medium text-[#6E666A] mb-1.5">
                Ваше имя и фамилия
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Например, Анна Соколова"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAE0E3] bg-[#FCF9F9] text-sm text-[#2D292B] focus:outline-none focus:border-[#D8A4B0] focus:bg-white transition-colors"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#6E666A] mb-1.5">
              {activeMode === 'login' ? 'Логин или Email' : 'Логин для входа'}
            </label>
            <input
              type="text"
              required
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              placeholder={activeMode === 'login' ? 'например, trainer или client1' : 'например, anna_fit'}
              className="w-full h-11 px-3.5 rounded-xl border border-[#EAE0E3] bg-[#FCF9F9] text-sm text-[#2D292B] focus:outline-none focus:border-[#D8A4B0] focus:bg-white transition-colors"
            />
          </div>

          {(activeMode === 'bootstrap' || activeMode === 'register') && (
            <div>
              <label className="block text-xs font-medium text-[#6E666A] mb-1.5">
                Email (необязательно)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAE0E3] bg-[#FCF9F9] text-sm text-[#2D292B] focus:outline-none focus:border-[#D8A4B0] focus:bg-white transition-colors"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#6E666A] mb-1.5">
              Пароль
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Минимум 6 символов"
                className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-[#EAE0E3] bg-[#FCF9F9] text-sm text-[#2D292B] focus:outline-none focus:border-[#D8A4B0] focus:bg-white transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                title={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#998F93] hover:text-[#2D292B] hover:bg-[#FAF2F4] transition-colors cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.5} />
                ) : (
                  <Eye className="w-4 h-4" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#FAF1F3] border border-[#E8CDD4] text-sm text-[#7D4B57]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] disabled:opacity-60 border border-[#D8A4B0] text-[#2D292B] text-sm font-medium transition-colors cursor-pointer"
          >
            {activeMode === 'register' ? (
              <UserPlus className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <Lock className="w-4 h-4" strokeWidth={1.5} />
            )}
            <span>
              {loading
                ? 'Сохранение...'
                : activeMode === 'bootstrap'
                  ? 'Создать кабинет тренера'
                  : activeMode === 'register'
                    ? 'Зарегистрироваться'
                    : 'Войти в кабинет'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
