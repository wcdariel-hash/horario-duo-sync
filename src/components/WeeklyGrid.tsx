'use client';

import React, { useMemo } from 'react';
import {
  Check,
  ExternalLink,
  Handshake,
  MessageCircle,
  Plus,
} from 'lucide-react';
import {
  CATEGORIES,
  DAYS,
  GRID_END_HOUR,
  GRID_START_HOUR,
  PERSON_COLORS,
  buildWhatsAppChangeUrl,
  formatTimeRange12,
  getAssigneeLabel,
  isBlockCompletedOnDay,
  minutesToTime12,
  minutesToTime24,
  timeToMinutes,
} from '@/lib/scheduleUtils';
import type {
  DayOfWeek,
  FilterMode,
  PersonId,
  RoomData,
  ScheduleBlock,
} from '@/types/schedule';

const HOUR_HEIGHT = 58; // px per hour
const TOTAL_HOURS = GRID_END_HOUR - GRID_START_HOUR;

interface PositionedBlock {
  block: ScheduleBlock;
  startMin: number;
  endMin: number;
  col: number;
  totalCols: number;
}

function layoutDayBlocks(dayBlocks: ScheduleBlock[]): PositionedBlock[] {
  const sorted = dayBlocks
    .map((block) => ({
      block,
      startMin: Math.max(GRID_START_HOUR * 60, timeToMinutes(block.startTime)),
      endMin: Math.min(GRID_END_HOUR * 60, timeToMinutes(block.endTime)),
    }))
    .filter((item) => item.endMin > item.startMin)
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  const result: PositionedBlock[] = [];
  let cluster: typeof sorted = [];
  let clusterEnd = -1;

  const flushCluster = (items: typeof sorted) => {
    if (items.length === 0) return;
    const colEnds: number[] = [];
    const assigned: Array<{ item: (typeof sorted)[0]; col: number }> = [];

    for (const item of items) {
      let placedCol = -1;
      for (let c = 0; c < colEnds.length; c++) {
        if (colEnds[c] <= item.startMin) {
          placedCol = c;
          colEnds[c] = item.endMin;
          break;
        }
      }
      if (placedCol === -1) {
        placedCol = colEnds.length;
        colEnds.push(item.endMin);
      }
      assigned.push({ item, col: placedCol });
    }

    const totalCols = Math.max(1, colEnds.length);
    for (const { item, col } of assigned) {
      result.push({
        ...item,
        col,
        totalCols,
      });
    }
  };

  for (const item of sorted) {
    if (cluster.length === 0 || item.startMin < clusterEnd) {
      cluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.endMin);
    } else {
      flushCluster(cluster);
      cluster = [item];
      clusterEnd = item.endMin;
    }
  }
  flushCluster(cluster);
  return result;
}

function extractUrl(note?: string): string | null {
  if (!note) return null;
  const match = note.match(/https?:\/\/[^\s]+/i);
  return match ? match[0] : null;
}

interface WeeklyGridProps {
  room: RoomData;
  roomUrl: string;
  filter: FilterMode;
  currentIdentity: PersonId;
  today: DayOfWeek;
  nowMinutes: number;
  selectedMobileDay: DayOfWeek;
  onSelectMobileDay: (day: DayOfWeek) => void;
  mobileViewMode: 'day' | 'grid';
  onChangeMobileViewMode: (mode: 'day' | 'grid') => void;
  exportRef: React.RefObject<HTMLDivElement | null>;
  onEditBlock: (block: ScheduleBlock) => void;
  onToggleComplete: (block: ScheduleBlock, day: DayOfWeek) => void;
  onQuickCreate: (day: DayOfWeek, startTime: string, endTime: string) => void;
}

export function WeeklyGrid({
  room,
  roomUrl,
  filter,
  currentIdentity,
  today,
  nowMinutes,
  selectedMobileDay,
  onSelectMobileDay,
  mobileViewMode,
  onChangeMobileViewMode,
  exportRef,
  onEditBlock,
  onToggleComplete,
  onQuickCreate,
}: WeeklyGridProps) {
  const p1Style = PERSON_COLORS[room.p1.color];
  const p2Style = PERSON_COLORS[room.p2.color];

  const filteredBlocks = useMemo(() => {
    return room.blocks.filter((b) => {
      if (filter === 'all') return true;
      if (filter === 'both') return b.assignee === 'both';
      if (filter === 'p1') return b.assignee === 'p1' || b.assignee === 'both';
      if (filter === 'p2') return b.assignee === 'p2' || b.assignee === 'both';
      return true;
    });
  }, [room.blocks, filter]);

  const positionedByDay = useMemo(() => {
    return DAYS.map((d) => {
      const dayBlocks = filteredBlocks.filter((b) => b.days.includes(d.id));
      return layoutDayBlocks(dayBlocks);
    });
  }, [filteredBlocks]);

  const hours = useMemo(
    () => Array.from({ length: TOTAL_HOURS }, (_, i) => GRID_START_HOUR + i),
    []
  );

  const showLiveLine =
    nowMinutes >= GRID_START_HOUR * 60 && nowMinutes <= GRID_END_HOUR * 60;
  const liveLineTop = ((nowMinutes - GRID_START_HOUR * 60) / 60) * HOUR_HEIGHT;

  function getBlockTheme(block: ScheduleBlock, completed: boolean) {
    const isMine =
      block.assignee === currentIdentity || block.assignee === 'both';
    const baseOpacity = completed ? 'opacity-60' : isMine ? 'opacity-100' : 'opacity-85';

    if (block.assignee === 'both') {
      return {
        container: `border-fuchsia-500/50 bg-gradient-to-br from-cyan-500/15 via-indigo-500/15 to-fuchsia-500/20 dark:from-cyan-500/20 dark:via-indigo-500/15 dark:to-fuchsia-500/25 ring-1 ring-fuchsia-500/25 ${baseOpacity}`,
        badge: 'bg-fuchsia-500/20 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/40',
        label: 'Juntos',
      };
    }

    const style = block.assignee === 'p1' ? p1Style : p2Style;
    const highlightRing =
      block.assignee === currentIdentity
        ? `ring-2 ${style.ring} shadow-md`
        : 'ring-0';
    return {
      container: `${style.border} ${style.bg} ${highlightRing} ${baseOpacity}`,
      badge: style.pill,
      label: block.assignee === 'p1' ? room.p1.name : room.p2.name,
    };
  }

  const mobileDayBlocks = useMemo(() => {
    return filteredBlocks
      .filter((b) => b.days.includes(selectedMobileDay))
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }, [filteredBlocks, selectedMobileDay]);

  return (
    <div className="space-y-3">
      {/* Mobile View Switcher */}
      <div className="flex items-center justify-between md:hidden">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Vista en móvil
        </span>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => onChangeMobileViewMode('day')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              mobileViewMode === 'day'
                ? 'bg-cyan-500 text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Por Día
          </button>
          <button
            type="button"
            onClick={() => onChangeMobileViewMode('grid')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              mobileViewMode === 'grid'
                ? 'bg-cyan-500 text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Semana Completa
          </button>
        </div>
      </div>

      {/* Mobile Day-by-Day Ergonomic View */}
      {mobileViewMode === 'day' && (
        <div className="space-y-3 md:hidden">
          <div className="grid grid-cols-7 gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-[#111827]">
            {DAYS.map((d) => {
              const count = filteredBlocks.filter((b) => b.days.includes(d.id)).length;
              const isSelected = selectedMobileDay === d.id;
              const isToday = d.id === today;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onSelectMobileDay(d.id)}
                  className={`flex flex-col items-center rounded-xl py-2 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-gradient-to-b from-cyan-500 to-indigo-600 text-white shadow-md'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{d.short}</span>
                  <span
                    className={`mt-0.5 text-[10px] ${
                      isSelected
                        ? 'text-cyan-100'
                        : isToday
                        ? 'font-bold text-cyan-500'
                        : 'text-slate-400'
                    }`}
                  >
                    {count > 0 ? `${count}` : isToday ? 'Hoy' : '·'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5">
            {mobileDayBlocks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center dark:border-slate-800 dark:bg-[#111827]/60">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  No hay actividades para {DAYS[selectedMobileDay].full}
                </p>
                <button
                  type="button"
                  onClick={() => onQuickCreate(selectedMobileDay, '10:00', '11:30')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Agregar actividad
                </button>
              </div>
            ) : (
              mobileDayBlocks.map((block) => {
                const completed = isBlockCompletedOnDay(block, selectedMobileDay);
                const theme = getBlockTheme(block, completed);
                const cat = CATEGORIES[block.category];
                const url = extractUrl(block.note);
                const waUrl = buildWhatsAppChangeUrl({
                  roomCode: room.code,
                  roomUrl,
                  title: block.title,
                  days: [selectedMobileDay],
                  startTime: block.startTime,
                  endTime: block.endTime,
                  assigneeLabel: getAssigneeLabel(block.assignee, room),
                });

                return (
                  <div
                    key={block.id}
                    onClick={() => onEditBlock(block)}
                    className={`cursor-pointer rounded-2xl border p-3.5 transition ${theme.container}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${theme.badge}`}
                          >
                            {block.assignee === 'both' && (
                              <Handshake className="h-3 w-3" />
                            )}
                            {theme.label}
                          </span>
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            {cat.emoji} {cat.label}
                          </span>
                        </div>
                        <h3
                          className={`text-sm font-bold text-slate-900 dark:text-white ${
                            completed ? 'line-through opacity-75' : ''
                          }`}
                        >
                          {block.title}
                        </h3>
                        <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                          {formatTimeRange12(block.startTime, block.endTime)}
                        </p>
                        {block.note && (
                          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span className="truncate">{block.note}</span>
                            {url && (
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/70 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-600 dark:bg-slate-900/70 dark:text-cyan-400"
                              >
                                Abrir <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 p-2 text-emerald-600 dark:text-emerald-400"
                          title="Avisar por WhatsApp"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleComplete(block, selectedMobileDay);
                          }}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                            completed
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : 'border-slate-300 bg-white/80 text-slate-400 dark:border-slate-700 dark:bg-slate-900'
                          }`}
                          title="Marcar completado"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Full Weekly Collaborative Grid (Desktop always, Mobile when toggled) */}
      <div
        className={`${
          mobileViewMode === 'grid' ? 'block' : 'hidden md:block'
        } overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#111827]`}
      >
        <div
          ref={exportRef}
          className="min-w-[960px] bg-white p-3 dark:bg-[#0B0F19]"
        >
          {/* Export-friendly Room Banner */}
          <div className="mb-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/90 px-4 py-2 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                Sala {room.code}
              </span>
              <span className="h-3.5 w-px bg-slate-300 dark:bg-slate-700" />
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span className={`h-2.5 w-2.5 rounded-full ${p1Style.swatch}`} />
                {room.p1.name}
                {currentIdentity === 'p1' && (
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Tú
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span className={`h-2.5 w-2.5 rounded-full ${p2Style.swatch}`} />
                {room.p2.name}
                {currentIdentity === 'p2' && (
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Tú
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1 text-xs font-semibold text-fuchsia-600 dark:text-fuchsia-400">
                <Handshake className="h-3.5 w-3.5" />
                Juntos
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              Clic en cualquier espacio vacío para agendar
            </span>
          </div>

          {/* Day Headers */}
          <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-slate-200 pb-2 dark:border-slate-800">
            <div className="flex items-center justify-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Hora
            </div>
            {DAYS.map((d) => {
              const isToday = d.id === today;
              return (
                <div
                  key={d.id}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1 text-xs font-bold ${
                    isToday
                      ? 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>{d.full}</span>
                  {isToday && (
                    <span className="rounded-full bg-cyan-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                      Hoy
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Grid Body */}
          <div
            className="relative grid grid-cols-[64px_repeat(7,minmax(0,1fr))]"
            style={{ height: TOTAL_HOURS * HOUR_HEIGHT }}
          >
            {/* Time Axis */}
            <div className="relative border-r border-slate-200 dark:border-slate-800/90">
              {hours.map((hour, idx) => (
                <div
                  key={hour}
                  className="relative border-b border-slate-100 pr-2 text-right dark:border-slate-800/60"
                  style={{ height: HOUR_HEIGHT }}
                >
                  <span className="relative -top-2 font-mono text-[10px] font-medium text-slate-400 dark:text-slate-500">
                    {idx === 0 ? '' : minutesToTime12(hour * 60).replace(':00 ', ' ')}
                  </span>
                </div>
              ))}
              {showLiveLine && (
                <div
                  className="pointer-events-none absolute right-1 z-20 -translate-y-1/2 rounded bg-rose-500 px-1 py-0.5 font-mono text-[9px] font-bold text-white shadow"
                  style={{ top: liveLineTop }}
                >
                  {minutesToTime12(nowMinutes).replace(' ', '')}
                </div>
              )}
            </div>

            {/* 7 Day Columns */}
            {DAYS.map((d) => {
              const isToday = d.id === today;
              const items = positionedByDay[d.id] ?? [];

              return (
                <div
                  key={d.id}
                  className={`relative border-r border-slate-200 last:border-r-0 dark:border-slate-800/80 ${
                    isToday ? 'bg-cyan-500/[0.025]' : ''
                  }`}
                >
                  {/* Hour cells (clickable to add) */}
                  {hours.map((hour) => (
                    <div
                      key={hour}
                      onClick={() =>
                        onQuickCreate(
                          d.id,
                          minutesToTime24(hour * 60),
                          minutesToTime24(Math.min(23 * 60, (hour + 1) * 60))
                        )
                      }
                      className="group relative cursor-pointer border-b border-slate-100 transition hover:bg-cyan-500/[0.06] dark:border-slate-800/50"
                      style={{ height: HOUR_HEIGHT }}
                    >
                      <span className="pointer-events-none absolute right-1.5 top-1 hidden rounded bg-cyan-500/15 px-1 py-0.5 text-[9px] font-semibold text-cyan-500 group-hover:inline-block">
                        + {hour}:00
                      </span>
                    </div>
                  ))}

                  {/* Live Current Time Line */}
                  {isToday && showLiveLine && (
                    <div
                      className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                      style={{ top: liveLineTop }}
                    >
                      <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 shadow-sm shadow-rose-500/80" />
                      <div className="h-[2px] flex-1 bg-rose-500 shadow-sm shadow-rose-500/50" />
                    </div>
                  )}

                  {/* Activity Blocks */}
                  {items.map(({ block, startMin, endMin, col, totalCols }) => {
                    const top =
                      ((startMin - GRID_START_HOUR * 60) / 60) * HOUR_HEIGHT + 2;
                    const height = Math.max(
                      30,
                      ((endMin - startMin) / 60) * HOUR_HEIGHT - 4
                    );
                    const widthPct = 100 / totalCols;
                    const leftPct = col * widthPct;
                    const completed = isBlockCompletedOnDay(block, d.id);
                    const theme = getBlockTheme(block, completed);
                    const cat = CATEGORIES[block.category];
                    const url = extractUrl(block.note);
                    const compact = height < 52;
                    const waUrl = buildWhatsAppChangeUrl({
                      roomCode: room.code,
                      roomUrl,
                      title: block.title,
                      days: [d.id],
                      startTime: block.startTime,
                      endTime: block.endTime,
                      assigneeLabel: getAssigneeLabel(block.assignee, room),
                    });

                    return (
                      <div
                        key={`${block.id}-${d.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditBlock(block);
                        }}
                        style={{
                          top,
                          height,
                          left: `calc(${leftPct}% + 2px)`,
                          width: `calc(${widthPct}% - 4px)`,
                        }}
                        className={`group absolute z-10 flex cursor-pointer flex-col justify-between overflow-hidden rounded-xl border p-1.5 transition hover:z-30 hover:brightness-105 ${theme.container}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-1">
                            <span
                              className={`inline-flex max-w-[75%] items-center gap-0.5 truncate rounded border px-1 py-0 text-[9px] font-bold ${theme.badge}`}
                            >
                              {block.assignee === 'both' && (
                                <Handshake className="h-2.5 w-2.5 shrink-0" />
                              )}
                              <span className="truncate">{theme.label}</span>
                            </span>
                            <div className="flex shrink-0 items-center gap-0.5">
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="hidden rounded p-0.5 text-emerald-500 hover:bg-emerald-500/20 group-hover:inline-flex"
                                title="Avisar cambio por WhatsApp"
                              >
                                <MessageCircle className="h-3 w-3" />
                              </a>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleComplete(block, d.id);
                                }}
                                className={`flex h-4 w-4 items-center justify-center rounded border transition ${
                                  completed
                                    ? 'border-emerald-500 bg-emerald-500 text-white'
                                    : 'border-slate-400/50 bg-white/40 text-transparent hover:border-emerald-400 hover:text-emerald-400 dark:bg-slate-900/40'
                                }`}
                                title="Completado"
                              >
                                <Check className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          </div>

                          <p
                            className={`mt-0.5 truncate text-[11px] font-bold leading-tight text-slate-900 dark:text-white ${
                              completed ? 'line-through opacity-75' : ''
                            }`}
                          >
                            {cat.emoji} {block.title}
                          </p>
                        </div>

                        {!compact && (
                          <div className="flex items-center justify-between gap-1 text-[10px] text-slate-600 dark:text-slate-300">
                            <span className="truncate font-mono">
                              {block.startTime}–{block.endTime}
                            </span>
                            {url ? (
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex shrink-0 items-center gap-0.5 rounded bg-white/60 px-1 text-[9px] font-semibold text-cyan-600 hover:underline dark:bg-slate-950/60 dark:text-cyan-400"
                              >
                                Link <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            ) : block.note ? (
                              <span className="truncate text-[9px] opacity-75">
                                {block.note}
                              </span>
                            ) : null}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
