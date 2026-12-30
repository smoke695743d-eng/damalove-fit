import { useState, type FormEvent } from 'react';
import { Calendar, Edit3, Eye, EyeOff, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  AccessTier,
  Program,
  ProgramAssignment,
  User,
  UserRole,
} from '../types/index.ts';

interface AdminClientsTabProps {
  users: User[];
  programs: Program[];
  assignments: ProgramAssignment[];
  onRefresh: () => Promise<void>;
}

export function AdminClientsTab({
  users,
  programs,
  assignments,
  onRefresh,
}: AdminClientsTabProps) {
  const [editingUser, setEditingUser] = useState<Partial<User> & { password?: string; newPassword?: string } | null>(null);
  const [assignModal, setAssignModal] = useState<{
    clientId: number;
    clientName: string;
  } | null>(null);
  const [selectedProgramId, setSelectedProgramId] = useState<number>(programs[0]?.id || 0);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [trainerNote, setTrainerNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSaveUser(e: FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      if (editingUser.id) {
        await apiRequest(`/api/users/${editingUser.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            fullName: editingUser.fullName,
            email: editingUser.email,
            role: editingUser.role,
            accessTier: editingUser.accessTier,
            isActive: editingUser.isActive,
            notes: editingUser.notes,
            newPassword: editingUser.newPassword,
          }),
        });
        setMessage('Данные пользователя обновлены.');
      } else {
        const created = await apiRequest<User>('/api/users', {
          method: 'POST',
          body: JSON.stringify({
            login: editingUser.login,
            email: editingUser.email,
            fullName: editingUser.fullName,
            password: editingUser.password,
            role: editingUser.role || 'CLIENT',
            accessTier: editingUser.accessTier || 'CLIENT_ACTIVE',
            notes: editingUser.notes || '',
          }),
        });
        setMessage(
          `Пользователь ${created.fullName} создан (логин: ${created.login}). Передайте клиенту логин и пароль для входа.`
        );
      }
      await onRefresh();
      setEditingUser(null);
      setShowPassword(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения пользователя.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteUser(id: number) {
    await apiRequest(`/api/users/${id}`, { method: 'DELETE' });
    await onRefresh();
  }

  async function handleAssignProgram(e: FormEvent) {
    e.preventDefault();
    if (!assignModal || !selectedProgramId) return;
    setSaving(true);
    setError('');
    try {
      await apiRequest('/api/assignments', {
        method: 'POST',
        body: JSON.stringify({
          clientId: assignModal.clientId,
          programId: selectedProgramId,
          startDate,
          trainerNote,
        }),
      });
      await onRefresh();
      setMessage(`Программа назначена клиенту ${assignModal.clientName}.`);
      setAssignModal(null);
      setTrainerNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка назначения программы.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAssignment(id: number) {
    await apiRequest(`/api/assignments/${id}`, { method: 'DELETE' });
    await onRefresh();
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D292B]">
            Клиенты, ученики и назначения программ
          </h2>
          <p className="text-sm text-[#6E666A]">
            Создавайте аккаунты клиентов, управляйте ролями, тарифами доступа и назначайте персональные программы.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError('');
            setShowPassword(false);
            setEditingUser({
              login: '',
              email: '',
              fullName: '',
              password: '',
              role: 'CLIENT',
              accessTier: 'CLIENT_ACTIVE',
              isActive: true,
              notes: '',
            });
          }}
          className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" strokeWidth={1.5} />
          <span>Создать / пригласить клиента</span>
        </button>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-[#F3F7F4] border border-[#D5E2D8] text-sm text-[#3F5C48]">
          {message}
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white border border-[#EFE2E6] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EFE2E6] bg-[#FCF9F9] text-xs font-medium text-[#6E666A]">
                <th className="py-3.5 px-5">Имя и логин</th>
                <th className="py-3.5 px-4">Роль</th>
                <th className="py-3.5 px-4">Уровень доступа</th>
                <th className="py-3.5 px-4">Статус</th>
                <th className="py-3.5 px-4">Программы</th>
                <th className="py-3.5 px-5 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4EAED] text-sm">
              {users.map((u) => {
                const userAssignments = assignments.filter((a) => a.clientId === u.id);
                return (
                  <tr key={u.id} className="hover:bg-[#FCF9FA] transition-colors">
                    <td className="py-4 px-5">
                      <p className="font-semibold text-[#2D292B]">{u.fullName}</p>
                      <p className="text-xs text-[#998F93]">
                        {u.login}
                        {u.email ? ` · ${u.email}` : ''}
                      </p>
                    </td>
                    <td className="py-4 px-4 text-xs font-medium text-[#6E666A]">{u.role}</td>
                    <td className="py-4 px-4 text-xs text-[#6E666A]">{u.accessTier}</td>
                    <td className="py-4 px-4 text-xs">
                      <span className={u.isActive ? 'text-[#3F5C48] font-medium' : 'text-[#8A5460]'}>
                        {u.isActive ? 'Активен' : 'Отключён'}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-xs text-[#6E666A] tabular-nums">
                      {userAssignments.length}
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {u.role !== 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProgramId(programs[0]?.id || 0);
                              setAssignModal({ clientId: u.id, clientName: u.fullName });
                            }}
                            className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#FAF2F4] border border-[#EAD7DC] text-[#2D292B] text-xs font-medium hover:bg-[#F3E5E9] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 text-[#7D5862]" strokeWidth={1.5} />
                            <span>Назначить</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setShowPassword(false);
                            setEditingUser({ ...u, newPassword: '' });
                          }}
                          aria-label="Редактировать"
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                        {u.role !== 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u.id)}
                            aria-label="Удалить"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8A5460] hover:bg-[#FAF1F3] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Program Assignments */}
      <div className="space-y-4">
        <h3 className="font-display text-2xl font-semibold text-[#2D292B]">
          Назначенные программы и отчёты клиентов
        </h3>
        {assignments.length === 0 ? (
          <p className="text-sm text-[#6E666A]">Пока нет активных назначений.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {assignments.map((a) => (
              <div
                key={a.id}
                className="bg-white border border-[#EFE2E6] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#7D5862] font-medium mb-1">
                    <span>Клиент: {a.clientName} ({a.clientLogin})</span>
                    <span className="inline-flex items-center gap-1 text-[#6E666A]">
                      <Calendar className="w-3.5 h-3.5" strokeWidth={1.5} />
                      {a.startDate}
                    </span>
                  </div>
                  <h4 className="text-base font-semibold text-[#2D292B]">{a.program.title}</h4>
                  {a.trainerNote && (
                    <p className="mt-1.5 text-xs text-[#6E666A]">Заметка: {a.trainerNote}</p>
                  )}
                  <p className="mt-2 text-xs text-[#3F5C48] font-medium tabular-nums">
                    Выполнено тренировок: {a.completions.length}
                  </p>
                  {a.completions.slice(0, 2).map((c) => (
                    <p key={c.id} className="mt-1 text-xs text-[#6E666A]">
                      • {c.completedAt.slice(0, 10)} (оценка {c.feelingRating}/5):{' '}
                      {c.clientComment || 'без комментария'}
                    </p>
                  ))}
                </div>
                <div className="flex justify-end pt-2 border-t border-[#F4EAED]">
                  <button
                    type="button"
                    onClick={() => handleDeleteAssignment(a.id)}
                    className="text-xs text-[#8A5460] hover:underline cursor-pointer"
                  >
                    Снять назначение
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/35 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white rounded-xl p-6 sm:p-8 border border-[#EFE2E6] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-display text-2xl font-semibold text-[#2D292B]">
                {editingUser.id ? 'Редактировать пользователя' : 'Новый клиент / ученик'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setShowPassword(false);
                }}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">
                  Имя и фамилия
                </label>
                <input
                  type="text"
                  required
                  value={editingUser.fullName || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                />
              </div>

              {!editingUser.id && (
                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">Логин</label>
                  <input
                    type="text"
                    required
                    value={editingUser.login || ''}
                    onChange={(e) => setEditingUser({ ...editingUser, login: e.target.value })}
                    placeholder="например, maria_fit"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">Email</label>
                <input
                  type="email"
                  value={editingUser.email || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">Роль</label>
                  <select
                    value={editingUser.role || 'CLIENT'}
                    onChange={(e) =>
                      setEditingUser({ ...editingUser, role: e.target.value as UserRole })
                    }
                    className="w-full h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  >
                    <option value="CLIENT">CLIENT (клиент)</option>
                    <option value="FUTURE_STUDENT">FUTURE_STUDENT (ученик)</option>
                    <option value="ADMIN">ADMIN (тренер)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">Тариф</label>
                  <select
                    value={editingUser.accessTier || 'CLIENT_ACTIVE'}
                    onChange={(e) =>
                      setEditingUser({
                        ...editingUser,
                        accessTier: e.target.value as AccessTier,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                  >
                    <option value="FREE">FREE</option>
                    <option value="CLIENT_ACTIVE">CLIENT_ACTIVE</option>
                    <option value="COURSE_PRO">COURSE_PRO</option>
                    <option value="VIP">VIP</option>
                  </select>
                </div>
              </div>

              {!editingUser.id ? (
                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">
                    Пароль для входа (минимум 6 символов)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={editingUser.password || ''}
                      onChange={(e) => setEditingUser({ ...editingUser, password: e.target.value })}
                      className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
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
              ) : (
                <div>
                  <label className="block text-xs font-medium text-[#6E666A] mb-1">
                    Новый пароль (оставьте пустым, чтобы не менять)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={editingUser.newPassword || ''}
                      onChange={(e) =>
                        setEditingUser({ ...editingUser, newPassword: e.target.value })
                      }
                      className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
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
              )}

              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">
                  Заметки тренера
                </label>
                <textarea
                  rows={2}
                  value={editingUser.notes || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, notes: e.target.value })}
                  className="w-full p-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                />
              </div>

              {editingUser.id && (
                <label className="flex items-center gap-2 text-sm text-[#2D292B]">
                  <input
                    type="checkbox"
                    checked={Boolean(editingUser.isActive)}
                    onChange={(e) =>
                      setEditingUser({ ...editingUser, isActive: e.target.checked })
                    }
                  />
                  <span>Доступ к платформе активен</span>
                </label>
              )}

              {error && <p className="text-sm text-[#7D4B57]">{error}</p>}

              <button
                type="submit"
                disabled={saving}
                className="w-full h-11 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
              >
                {saving ? 'Сохранение...' : 'Сохранить'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Assign Program Modal */}
      {assignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D292B]/35 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-xl p-6 sm:p-7 border border-[#EFE2E6]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-2xl font-semibold text-[#2D292B]">
                Назначить программу
              </h3>
              <button
                type="button"
                onClick={() => setAssignModal(null)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E666A] hover:bg-[#FAF2F4] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <p className="text-sm text-[#6E666A] mb-4">Клиент: {assignModal.clientName}</p>
            <form onSubmit={handleAssignProgram} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">
                  Выберите программу
                </label>
                <select
                  required
                  value={selectedProgramId}
                  onChange={(e) => setSelectedProgramId(Number(e.target.value))}
                  className="w-full h-11 px-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">Дата старта</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E666A] mb-1">
                  Личный комментарий для клиента
                </label>
                <textarea
                  rows={3}
                  value={trainerNote}
                  onChange={(e) => setTrainerNote(e.target.value)}
                  placeholder="Пожелания на цикл, акценты по технике..."
                  className="w-full p-3 rounded-xl bg-[#FCF9F9] border border-[#EAE0E3] text-sm"
                />
              </div>
              {error && <p className="text-sm text-[#7D4B57]">{error}</p>}
              <button
                type="submit"
                disabled={saving || programs.length === 0}
                className="w-full h-11 rounded-xl bg-[#E5BAC4] hover:bg-[#DBA7B4] border border-[#D8A4B0] text-[#2D292B] text-sm font-medium cursor-pointer"
              >
                {saving ? 'Назначение...' : 'Назначить программу'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
