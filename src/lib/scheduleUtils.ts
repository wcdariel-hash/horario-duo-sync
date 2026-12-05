import type {
  Assignee,
  Category,
  DayOfWeek,
  FreeSlot,
  PersonColorKey,
  RoomData,
  ScheduleBlock,
} from '@/types/schedule';

export const DAYS: { id: DayOfWeek; short: string; full: string }[] = [
  { id: 0, short: 'Lun', full: 'Lunes' },
  { id: 1, short: 'Mar', full: 'Martes' },
  { id: 2, short: 'Mié', full: 'Miércoles' },
  { id: 3, short: 'Jue', full: 'Jueves' },
  { id: 4, short: 'Vie', full: 'Viernes' },
  { id: 5, short: 'Sáb', full: 'Sábado' },
  { id: 6, short: 'Dom', full: 'Domingo' },
];

export const CATEGORIES: Record<
  Category,
  { label: string; emoji: string; badgeClass: string; dotClass: string }
> = {
  classes: {
    label: 'Clases / Universidad',
    emoji: '🎓',
    badgeClass: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    dotClass: 'bg-sky-400',
  },
  work: {
    label: 'Trabajo / Proyecto',
    emoji: '💼',
    badgeClass: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
    dotClass: 'bg-indigo-400',
  },
  together: {
    label: 'Salida / Juntos',
    emoji: '🤝',
    badgeClass: 'bg-fuchsia-500/15 text-fuchsia-400 border-fuchsia-500/30',
    dotClass: 'bg-fuchsia-400',
  },
  gym: {
    label: 'Gym / Personal',
    emoji: '🏋️',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    dotClass: 'bg-emerald-400',
  },
  urgent: {
    label: 'Urgente',
    emoji: '⚡',
    badgeClass: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    dotClass: 'bg-rose-400',
  },
};

export const PERSON_COLORS: Record<
  PersonColorKey,
  {
    label: string;
    hex: string;
    swatch: string;
    border: string;
    bg: string;
    bgLight: string;
    text: string;
    pill: string;
    ring: string;
  }
> = {
  cyan: {
    label: 'Cian',
    hex: '#06b6d4',
    swatch: 'bg-cyan-500',
    border: 'border-cyan-500/50',
    bg: 'bg-cyan-500/15',
    bgLight: 'bg-cyan-50',
    text: 'text-cyan-400',
    pill: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    ring: 'ring-cyan-500/40',
  },
  blue: {
    label: 'Azul',
    hex: '#3b82f6',
    swatch: 'bg-blue-500',
    border: 'border-blue-500/50',
    bg: 'bg-blue-500/15',
    bgLight: 'bg-blue-50',
    text: 'text-blue-400',
    pill: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    ring: 'ring-blue-500/40',
  },
  indigo: {
    label: 'Índigo',
    hex: '#6366f1',
    swatch: 'bg-indigo-500',
    border: 'border-indigo-500/50',
    bg: 'bg-indigo-500/15',
    bgLight: 'bg-indigo-50',
    text: 'text-indigo-400',
    pill: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    ring: 'ring-indigo-500/40',
  },
  emerald: {
    label: 'Esmeralda',
    hex: '#10b981',
    swatch: 'bg-emerald-500',
    border: 'border-emerald-500/50',
    bg: 'bg-emerald-500/15',
    bgLight: 'bg-emerald-50',
    text: 'text-emerald-400',
    pill: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    ring: 'ring-emerald-500/40',
  },
  orange: {
    label: 'Naranja',
    hex: '#f97316',
    swatch: 'bg-orange-500',
    border: 'border-orange-500/50',
    bg: 'bg-orange-500/15',
    bgLight: 'bg-orange-50',
    text: 'text-orange-400',
    pill: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    ring: 'ring-orange-500/40',
  },
  rose: {
    label: 'Rosa',
    hex: '#f43f5e',
    swatch: 'bg-rose-500',
    border: 'border-rose-500/50',
    bg: 'bg-rose-500/15',
    bgLight: 'bg-rose-50',
    text: 'text-rose-400',
    pill: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    ring: 'ring-rose-500/40',
  },
  amber: {
    label: 'Ámbar',
    hex: '#f59e0b',
    swatch: 'bg-amber-500',
    border: 'border-amber-500/50',
    bg: 'bg-amber-500/15',
    bgLight: 'bg-amber-50',
    text: 'text-amber-400',
    pill: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    ring: 'ring-amber-500/40',
  },
  violet: {
    label: 'Violeta',
    hex: '#8b5cf6',
    swatch: 'bg-violet-500',
    border: 'border-violet-500/50',
    bg: 'bg-violet-500/15',
    bgLight: 'bg-violet-50',
    text: 'text-violet-400',
    pill: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
    ring: 'ring-violet-500/40',
  },
};

export const GRID_START_HOUR = 7; // 07:00
export const GRID_END_HOUR = 23; // 23:00

export function timeToMinutes(time: string): number {
  const [hStr, mStr] = time.split(':');
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  return h * 60 + m;
}

export function minutesToTime24(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, minutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function minutesToTime12(minutes: number): string {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatTimeRange12(startTime: string, endTime: string): string {
  return `${minutesToTime12(timeToMinutes(startTime))} - ${minutesToTime12(timeToMinutes(endTime))}`;
}

export function getTodayDayOfWeek(date = new Date()): DayOfWeek {
  // JS getDay(): 0 = Sunday, 1 = Monday ... 6 = Saturday
  // Our DayOfWeek: 0 = Monday ... 6 = Sunday
  return ((date.getDay() + 6) % 7) as DayOfWeek;
}

export function isBlockCompletedOnDay(block: ScheduleBlock, day: DayOfWeek): boolean {
  if (block.completedDays && block.completedDays.length > 0) {
    return block.completedDays.includes(day);
  }
  return block.completed;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
}

export function generateRoomCode(): string {
  const words = ['duo', 'sync', 'pair', 'plan', 'team'];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${word}-${num}`;
}

export function extractRoomCodeFromInput(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('http://') || trimmed.includes('https://') || trimmed.includes('sala=')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://dummy.local/${trimmed.replace(/^\?/, '?')}`);
      const sala = url.searchParams.get('sala');
      if (sala) return normalizeRoomCode(sala);
    }
  } catch {
    // Fallback to raw code normalization
  }
  return normalizeRoomCode(trimmed);
}

/**
 * Computes intervals inside [windowStart, windowEnd] where NEITHER Persona 1 NOR Persona 2
 * has a scheduled activity on the given day.
 */
export function findCommonFreeSlots(
  blocks: ScheduleBlock[],
  day: DayOfWeek,
  windowStart = 8 * 60, // 8:00 AM
  windowEnd = 22 * 60, // 10:00 PM
  minDuration = 30
): FreeSlot[] {
  const dayBlocks = blocks.filter((b) => b.days.includes(day));
  const busy: Array<{ start: number; end: number }> = [];

  for (const b of dayBlocks) {
    const start = Math.max(windowStart, timeToMinutes(b.startTime));
    const end = Math.min(windowEnd, timeToMinutes(b.endTime));
    if (end > start) {
      busy.push({ start, end });
    }
  }

  busy.sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const interval of busy) {
    const last = merged[merged.length - 1];
    if (!last || interval.start > last.end) {
      merged.push({ ...interval });
    } else {
      last.end = Math.max(last.end, interval.end);
    }
  }

  const free: FreeSlot[] = [];
  let cursor = windowStart;

  for (const m of merged) {
    if (m.start - cursor >= minDuration) {
      free.push({
        day,
        startMinutes: cursor,
        endMinutes: m.start,
        durationMinutes: m.start - cursor,
      });
    }
    cursor = Math.max(cursor, m.end);
  }

  if (windowEnd - cursor >= minDuration) {
    free.push({
      day,
      startMinutes: cursor,
      endMinutes: windowEnd,
      durationMinutes: windowEnd - cursor,
    });
  }

  return free;
}

export function formatDurationEs(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function buildWhatsAppChangeUrl(params: {
  roomCode: string;
  roomUrl: string;
  title: string;
  days: DayOfWeek[];
  startTime: string;
  endTime: string;
  assigneeLabel: string;
}): string {
  const dayNames = params.days
    .slice()
    .sort((a, b) => a - b)
    .map((d) => DAYS[d]?.short ?? '')
    .join(', ');
  const timeRange = formatTimeRange12(params.startTime, params.endTime);
  const msg = `Actualicé nuestro horario en la sala ${params.roomCode}: ${params.title} (${params.assigneeLabel}) - ${dayNames} ${timeRange}. Míralo aquí: ${params.roomUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export function buildTodayAgendaWhatsAppUrl(params: {
  room: RoomData;
  roomUrl: string;
  day: DayOfWeek;
}): string {
  const dayInfo = DAYS[params.day];
  const dayBlocks = params.room.blocks
    .filter((b) => b.days.includes(params.day))
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  const formatItem = (b: ScheduleBlock) => {
    const cat = CATEGORIES[b.category];
    const done = isBlockCompletedOnDay(b, params.day) ? '✅ ' : '';
    return `  • ${done}${minutesToTime12(timeToMinutes(b.startTime))} - ${minutesToTime12(
      timeToMinutes(b.endTime)
    )}: ${cat.emoji} *${b.title}*${b.note ? ` (${b.note})` : ''}`;
  };

  const together = dayBlocks.filter((b) => b.assignee === 'both');
  const p1Blocks = dayBlocks.filter((b) => b.assignee === 'p1');
  const p2Blocks = dayBlocks.filter((b) => b.assignee === 'p2');
  const freeSlots = findCommonFreeSlots(params.room.blocks, params.day);

  const lines: string[] = [
    `📅 *Agenda de Hoy (${dayInfo.full})* — Sala \`${params.room.code}\``,
    '',
  ];

  lines.push(`🤝 *Juntos:*`);
  if (together.length === 0) {
    lines.push('  • Sin actividades juntos aún');
  } else {
    lines.push(...together.map(formatItem));
  }

  lines.push('');
  lines.push(`👤 *${params.room.p1.name}:*`);
  if (p1Blocks.length === 0) {
    lines.push('  • Día libre');
  } else {
    lines.push(...p1Blocks.map(formatItem));
  }

  lines.push('');
  lines.push(`👤 *${params.room.p2.name}:*`);
  if (p2Blocks.length === 0) {
    lines.push('  • Día libre');
  } else {
    lines.push(...p2Blocks.map(formatItem));
  }

  lines.push('');
  if (freeSlots.length > 0) {
    const topSlots = freeSlots
      .slice(0, 3)
      .map((s) => `${minutesToTime12(s.startMinutes)} a ${minutesToTime12(s.endMinutes)} (${formatDurationEs(s.durationMinutes)})`)
      .join(' | ');
    lines.push(`✨ *Coinciden libres:* ${topSlots}`);
  } else {
    lines.push(`⏳ Hoy no tienen huecos libres en común (8:00 AM - 10:00 PM)`);
  }

  lines.push('');
  lines.push(`🔗 Ver y editar en vivo: ${params.roomUrl}`);

  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function createSampleBlocks(): ScheduleBlock[] {
  const now = Date.now();
  return [
    {
      id: 'sample-1',
      title: 'Cálculo / Clases Uni',
      assignee: 'p1',
      days: [0, 2, 4],
      startTime: '08:00',
      endTime: '10:30',
      category: 'classes',
      note: 'Aula B-204',
      completed: false,
      updatedAt: now,
    },
    {
      id: 'sample-2',
      title: 'Daily Standup & Diseño',
      assignee: 'p2',
      days: [0, 1, 2, 3, 4],
      startTime: '09:00',
      endTime: '11:00',
      category: 'work',
      note: 'https://meet.google.com/duo-sync',
      completed: false,
      updatedAt: now,
    },
    {
      id: 'sample-3',
      title: 'Almuerzo & Café Juntos',
      assignee: 'both',
      days: [1, 3],
      startTime: '13:00',
      endTime: '14:15',
      category: 'together',
      note: 'Cafetería Central',
      completed: false,
      updatedAt: now,
    },
    {
      id: 'sample-4',
      title: 'Proyecto Full-Stack',
      assignee: 'p1',
      days: [1, 3, 4],
      startTime: '14:30',
      endTime: '16:30',
      category: 'work',
      note: 'Sprint semanal',
      completed: false,
      updatedAt: now,
    },
    {
      id: 'sample-5',
      title: 'Entrega Reporte Mensual',
      assignee: 'p2',
      days: [0, 2],
      startTime: '14:00',
      endTime: '16:00',
      category: 'urgent',
      note: 'Revisar antes de las 4 PM',
      completed: false,
      updatedAt: now,
    },
    {
      id: 'sample-6',
      title: 'Gym / Entrenamiento',
      assignee: 'both',
      days: [0, 2, 4],
      startTime: '18:30',
      endTime: '20:00',
      category: 'gym',
      note: 'Rutina fuerza + cardio',
      completed: false,
      updatedAt: now,
    },
    {
      id: 'sample-7',
      title: 'Noche de Película / Cena',
      assignee: 'both',
      days: [5],
      startTime: '19:30',
      endTime: '22:00',
      category: 'together',
      note: 'Pizza y serie nueva',
      completed: false,
      updatedAt: now,
    },
    {
      id: 'sample-8',
      title: 'Planificación Semanal',
      assignee: 'both',
      days: [6],
      startTime: '17:00',
      endTime: '18:00',
      category: 'together',
      note: 'Organizar metas de la semana',
      completed: false,
      updatedAt: now,
    },
  ];
}

export function getAssigneeLabel(assignee: Assignee, room: RoomData): string {
  if (assignee === 'p1') return room.p1.name;
  if (assignee === 'p2') return room.p2.name;
  return 'Ambos / Juntos';
}

export function isValidRoomCode(code: string): boolean {
  return /^[a-z0-9][a-z0-9-_]{1,31}$/.test(code);
}
