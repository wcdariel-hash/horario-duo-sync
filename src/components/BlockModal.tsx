'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Link2,
  MessageCircle,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  DAYS,
  PERSON_COLORS,
  buildWhatsAppChangeUrl,
  getAssigneeLabel,
  minutesToTime24,
  timeToMinutes,
} from '@/lib/scheduleUtils';
import type {
  Assignee,
  Category,
  DayOfWeek,
  PersonId,
  RoomData,
  ScheduleBlock,
} from '@/types/schedule';

interface BlockModalProps {
  room: RoomData;
  roomUrl: string;
  currentIdentity: PersonId;
  initialBlock?: ScheduleBlock | null;
  prefillDay?: DayOfWeek;
  prefillStartTime?: string;
  prefillEndTime?: string;
  prefillAssignee?: Assignee;
  prefillCategory?: Category;
  onSave: (block: ScheduleBlock, isNew: boolean) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];

export function BlockModal({
  room,
  roomUrl,
  currentIdentity,
  initialBlock,
  prefillDay,
  prefillStartTime,
  prefillEndTime,
  prefillAssignee,
  prefillCategory,
  onSave,
  onDelete,
  onClose,
}: BlockModalProps) {
  const isEditing = Boolean(initialBlock);

  const [title, setTitle] = useState(initialBlock?.title ?? '');
  const [assignee, setAssignee] = useState<Assignee>(
    initialBlock?.assignee ?? prefillAssignee ?? currentIdentity
  );
  const [days, setDays] = useState<DayOfWeek[]>(
    initialBlock?.days ?? (prefillDay !== undefined ? [prefillDay] : [0])
  );
  const [startTime, setStartTime] = useState(
    initialBlock?.startTime ?? prefillStartTime ?? '09:00'
  );
  const [endTime, setEndTime] = useState(
    initialBlock?.endTime ?? prefillEndTime ?? '10:30'
  );
  const [category, setCategory] = useState<Category>(
    initialBlock?.category ?? prefillCategory ?? 'work'
  );
  const [note, setNote] = useState(initialBlock?.note ?? '');
  const [completed, setCompleted] = useState(initialBlock?.completed ?? false);
  const [error, setError] = useState<string | null>(null);

  const p1Style = PERSON_COLORS[room.p1.color];
  const p2Style = PERSON_COLORS[room.p2.color];

  function toggleDay(day: DayOfWeek) {
    setDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev; // Keep at least 1 day selected
        return prev.filter((d) => d !== day);
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  }

  function applyDuration(minutes: number) {
    const start = timeToMinutes(startTime);
    const nextEnd = Math.min(23 * 60 + 45, start + minutes);
    setEndTime(minutesToTime24(nextEnd));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Escribe un título para la actividad.');
      return;
    }
    if (days.length === 0) {
      setError('Selecciona al menos un día.');
      return;
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setError('La hora de fin debe ser posterior a la hora de inicio.');
      return;
    }

    const now = Date.now();
    const block: ScheduleBlock = {
      id:
        initialBlock?.id ??
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `blk-${now}-${Math.random().toString(36).slice(2, 7)}`),
      title: title.trim(),
      assignee,
      days: [...days].sort((a, b) => a - b),
      startTime,
      endTime,
      category,
      note: note.trim() || undefined,
      completed,
      completedDays: completed ? [...days] : [],
      updatedAt: now,
    };

    onSave(block, !isEditing);
  }

  const waUrl = buildWhatsAppChangeUrl({
    roomCode: room.code,
    roomUrl,
    title: title.trim() || 'Actividad',
    days,
    startTime,
    endTime,
    assigneeLabel: getAssigneeLabel(assignee, room),
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-[#111827] sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {isEditing ? 'Editar Actividad' : 'Nueva Actividad'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Cerrar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-500 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Título */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Título
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Clase de Redes, Reunión, Café juntos..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              autoFocus
            />
          </div>

          {/* Asignado a */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Asignado a
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setAssignee('p1')}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  assignee === 'p1'
                    ? `${p1Style.border} ${p1Style.bg} text-slate-900 dark:text-white ring-2 ${p1Style.ring}`
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${p1Style.swatch}`} />
                <span className="truncate">{room.p1.name}</span>
              </button>
              <button
                type="button"
                onClick={() => setAssignee('p2')}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  assignee === 'p2'
                    ? `${p2Style.border} ${p2Style.bg} text-slate-900 dark:text-white ring-2 ${p2Style.ring}`
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${p2Style.swatch}`} />
                <span className="truncate">{room.p2.name}</span>
              </button>
              <button
                type="button"
                onClick={() => setAssignee('both')}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  assignee === 'both'
                    ? 'border-fuchsia-500/60 bg-gradient-to-r from-cyan-500/15 to-fuchsia-500/15 text-slate-900 dark:text-white ring-2 ring-fuchsia-500/30'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                <Users className="h-3.5 w-3.5 text-fuchsia-400" />
                Ambos
              </button>
            </div>
          </div>

          {/* Días (selección múltiple) */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Día(s)
              </label>
              <div className="flex gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setDays([0, 1, 2, 3, 4])}
                  className="rounded-md px-1.5 py-0.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  L-V
                </button>
                <button
                  type="button"
                  onClick={() => setDays([5, 6])}
                  className="rounded-md px-1.5 py-0.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  Finde
                </button>
                <button
                  type="button"
                  onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])}
                  className="rounded-md px-1.5 py-0.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  Todos
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {DAYS.map((d) => {
                const selected = days.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDay(d.id)}
                    className={`rounded-xl border py-2 text-xs font-semibold transition ${
                      selected
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                        : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hora Inicio y Hora Fin */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5" />
                Hora Inicio y Hora Fin
              </label>
              <div className="flex gap-1 text-[11px]">
                {[30, 60, 90, 120].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => applyDuration(mins)}
                    className="rounded-md border border-slate-200 px-1.5 py-0.5 text-slate-500 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    +{mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Categoría */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Categoría
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_KEYS.map((key) => {
                const cat = CATEGORIES[key];
                const active = category === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCategory(key)}
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? `${cat.badgeClass} ring-2 ring-current/25`
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    <span>{cat.emoji}</span>
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nota o Link */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <Link2 className="h-3.5 w-3.5" />
              Nota o Link (Meet / Zoom / Ubicación)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej. https://meet.google.com/abc o Salón 302"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          {/* Check de Completado */}
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/70">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <CheckCircle2
                className={`h-4 w-4 ${
                  completed ? 'text-emerald-400' : 'text-slate-400'
                }`}
              />
              Marcar como completado
            </span>
            <input
              type="checkbox"
              checked={completed}
              onChange={(e) => setCompleted(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-500 focus:ring-emerald-500"
            />
          </label>

          {/* Footer Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2">
              {isEditing && initialBlock && onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(initialBlock.id)}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              )}
              {isEditing && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-600 hover:bg-emerald-500/20 dark:text-emerald-400"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Avisar por WhatsApp
                </a>
              )}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-cyan-500/20 hover:brightness-110"
              >
                {isEditing ? 'Guardar Cambios' : 'Agregar al Horario'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
