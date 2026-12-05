export type PersonId = 'p1' | 'p2';
export type Assignee = 'p1' | 'p2' | 'both';

/** 0 = Lunes, 1 = Martes, 2 = Miércoles, 3 = Jueves, 4 = Viernes, 5 = Sábado, 6 = Domingo */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Category = 'classes' | 'work' | 'together' | 'gym' | 'urgent';

export type PersonColorKey =
  | 'cyan'
  | 'blue'
  | 'indigo'
  | 'emerald'
  | 'orange'
  | 'rose'
  | 'amber'
  | 'violet';

export interface RoomPerson {
  name: string;
  color: PersonColorKey;
}

export interface ScheduleBlock {
  id: string;
  title: string;
  assignee: Assignee;
  days: DayOfWeek[];
  /** HH:MM in 24-hour format (e.g. "09:00", "16:30") */
  startTime: string;
  /** HH:MM in 24-hour format (e.g. "11:00", "18:00") */
  endTime: string;
  category: Category;
  note?: string;
  completed: boolean;
  /** Tracks per-day completion when a block spans multiple days */
  completedDays?: DayOfWeek[];
  updatedAt: number;
}

export interface RoomData {
  code: string;
  p1: RoomPerson;
  p2: RoomPerson;
  blocks: ScheduleBlock[];
  /** Map of deleted block ID -> deletion timestamp for conflict-free merging */
  deletedIds?: Record<string, number>;
  updatedAt: number;
  version: number;
}

export type FilterMode = 'all' | 'p1' | 'p2' | 'both';

export type SyncStatus = 'synced' | 'syncing' | 'local-only' | 'error';

export interface FreeSlot {
  day: DayOfWeek;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
}
