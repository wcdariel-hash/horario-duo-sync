'use client';

import React, { useMemo, useState } from 'react';
import { CalendarPlus, ChevronDown, ChevronUp, Clock, Radio, Sparkles } from 'lucide-react';
import {
  DAYS,
  PERSON_COLORS,
  findCommonFreeSlots,
  formatDurationEs,
  minutesToTime12,
  minutesToTime24,
  timeToMinutes,
} from '@/lib/scheduleUtils';
import type { DayOfWeek, FreeSlot, RoomData, ScheduleBlock } from '@/types/schedule';

interface CommonFreePanelProps {
  room: RoomData;
  today: DayOfWeek;
  nowMinutes: number;
  onBookSlot: (day: DayOfWeek, startTime: string, endTime: string) => void;
}

export function CommonFreePanel({
  room,
  today,
  nowMinutes,
  onBookSlot,
}: CommonFreePanelProps) {
  const [expandedWeek, setExpandedWeek] = useState(false);

  const todaySlots = useMemo(
    () => findCommonFreeSlots(room.blocks, today),
    [room.blocks, today]
  );

  const weekSlots = useMemo(
    () =>
      DAYS.map((d) => ({
        day: d,
        slots: findCommonFreeSlots(room.blocks, d.id),
      })),
    [room.blocks]
  );

  const currentStatus = useMemo(() => {
    const todayBlocks = room.blocks.filter((b) => b.days.includes(today));
    const findActive = (person: 'p1' | 'p2'): ScheduleBlock | undefined =>
      todayBlocks.find((b) => {
        if (b.assignee !== person && b.assignee !== 'both') return false;
        const s = timeToMinutes(b.startTime);
        const e = timeToMinutes(b.endTime);
        return nowMinutes >= s && nowMinutes < e;
      });
    return {
      p1: findActive('p1'),
      p2: findActive('p2'),
    };
  }, [room.blocks, today, nowMinutes]);

  const p1Style = PERSON_COLORS[room.p1.color];
  const p2Style = PERSON_COLORS[room.p2.color];

  // Prioritize upcoming or longest slot for today's headline
  const upcomingToday = todaySlots.filter((s) => s.endMinutes > nowMinutes);
  const headlineSlot: FreeSlot | undefined = upcomingToday[0] ?? todaySlots[0];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/90 dark:bg-[#111827]/90">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Automatic Free Time Detector */}
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <Sparkles className="h-3 w-3" />
              Tiempo Libre en Común
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              ({DAYS[today].full}, 8:00 AM – 10:00 PM)
            </span>
          </div>

          {headlineSlot ? (
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              Hoy coinciden libres de{' '}
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {minutesToTime12(headlineSlot.startMinutes)} a{' '}
                {minutesToTime12(headlineSlot.endMinutes)}
              </span>{' '}
              <span className="text-xs text-slate-500 dark:text-slate-400">
                ({formatDurationEs(headlineSlot.durationMinutes)})
              </span>
            </p>
          ) : (
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Hoy no tienen huecos libres en común de 30m+. Revisa otros días de la semana.
            </p>
          )}

          {todaySlots.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {todaySlots.map((slot, idx) => (
                <button
                  key={`${slot.day}-${idx}`}
                  type="button"
                  onClick={() =>
                    onBookSlot(
                      today,
                      minutesToTime24(slot.startMinutes),
                      minutesToTime24(slot.endMinutes)
                    )
                  }
                  className="group inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 transition hover:border-emerald-500/50 hover:bg-emerald-500/20 dark:text-emerald-300"
                  title="Clic para agendar actividad juntos en este hueco"
                >
                  <Clock className="h-3 w-3 opacity-70" />
                  <span>
                    {minutesToTime12(slot.startMinutes)} – {minutesToTime12(slot.endMinutes)}
                  </span>
                  <CalendarPlus className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Live "Right Now" Status + Expand Week */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center lg:justify-end">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70">
            <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-rose-500">
              <Radio className="h-3 w-3 animate-pulse" />
              Ahora
            </span>
            <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" />
            <div className="flex items-center gap-1.5 text-xs">
              <span className={`h-2 w-2 rounded-full ${p1Style.swatch}`} />
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {room.p1.name}:
              </span>
              <span className="max-w-[140px] truncate text-slate-600 dark:text-slate-400">
                {currentStatus.p1 ? currentStatus.p1.title : 'Libre'}
              </span>
            </div>
            <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" />
            <div className="flex items-center gap-1.5 text-xs">
              <span className={`h-2 w-2 rounded-full ${p2Style.swatch}`} />
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {room.p2.name}:
              </span>
              <span className="max-w-[140px] truncate text-slate-600 dark:text-slate-400">
                {currentStatus.p2 ? currentStatus.p2.title : 'Libre'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setExpandedWeek((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {expandedWeek ? (
              <>
                Ocultar semana
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Ver huecos Lun–Dom
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expandable 7-day free time summary */}
      {expandedWeek && (
        <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-200 pt-4 dark:border-slate-800 sm:grid-cols-2 lg:grid-cols-7">
          {weekSlots.map(({ day, slots }) => (
            <div
              key={day.id}
              className={`rounded-xl border p-2.5 ${
                day.id === today
                  ? 'border-emerald-500/40 bg-emerald-500/5'
                  : 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/40'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {day.full}
                </span>
                {day.id === today && (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-500">
                    Hoy
                  </span>
                )}
              </div>
              {slots.length === 0 ? (
                <p className="text-[11px] text-slate-400">Sin huecos libres</p>
              ) : (
                <div className="space-y-1">
                  {slots.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        onBookSlot(
                          day.id,
                          minutesToTime24(s.startMinutes),
                          minutesToTime24(s.endMinutes)
                        )
                      }
                      className="flex w-full items-center justify-between rounded-lg bg-white px-2 py-1 text-left text-[11px] font-medium text-slate-700 shadow-xs transition hover:bg-emerald-500/15 hover:text-emerald-600 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300"
                      title="Agendar juntos aquí"
                    >
                      <span>
                        {minutesToTime12(s.startMinutes).replace(':00 ', '')}–
                        {minutesToTime12(s.endMinutes).replace(':00 ', '')}
                      </span>
                      <span className="text-[10px] text-emerald-500">
                        {formatDurationEs(s.durationMinutes)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
