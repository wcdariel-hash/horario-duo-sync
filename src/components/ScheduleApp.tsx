'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  CalendarHeart,
  Check,
  Copy,
  Download,
  Eraser,
  Handshake,
  MessageCircle,
  Moon,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  Sun,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { BlockModal } from './BlockModal';
import { CommonFreePanel } from './CommonFreePanel';
import { RoomSetup } from './RoomSetup';
import { WeeklyGrid } from './WeeklyGrid';
import { buildRoomUrl, decodeRoomSnapshot, mergeRooms } from '@/lib/roomMerge';
import {
  PERSON_COLORS,
  buildTodayAgendaWhatsAppUrl,
  buildWhatsAppChangeUrl,
  createSampleBlocks,
  getAssigneeLabel,
  getTodayDayOfWeek,
  isBlockCompletedOnDay,
  isValidRoomCode,
  normalizeRoomCode,
} from '@/lib/scheduleUtils';
import type {
  Assignee,
  Category,
  DayOfWeek,
  FilterMode,
  PersonId,
  RoomData,
  ScheduleBlock,
  SyncStatus,
} from '@/types/schedule';

const POLL_INTERVAL_MS = 5000;

interface ModalDraft {
  block: ScheduleBlock | null;
  day?: DayOfWeek;
  startTime?: string;
  endTime?: string;
  assignee?: Assignee;
  category?: Category;
}

interface ToastState {
  message: string;
  whatsappUrl?: string;
}

function subscribeTheme(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener('hds-theme-change', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('hds-theme-change', callback);
  };
}

function getThemeSnapshot(): boolean {
  return localStorage.getItem('hds_theme') !== 'light';
}

function getThemeServerSnapshot(): boolean {
  return true;
}

let cachedBucket = 0;
function subscribeClock(callback: () => void) {
  const id = setInterval(() => {
    cachedBucket = Math.floor(Date.now() / 30000) * 30000;
    callback();
  }, 15000);
  return () => clearInterval(id);
}

function getClockSnapshot(): number {
  const bucket = Math.floor(Date.now() / 30000) * 30000;
  if (bucket !== cachedBucket) cachedBucket = bucket;
  return cachedBucket;
}

function getClockServerSnapshot(): number {
  return 0;
}

export function ScheduleApp() {
  const [room, setRoom] = useState<RoomData | null>(null);
  const [booting, setBooting] = useState(true);
  const [identity, setIdentity] = useState<PersonId>('p1');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [syncBackend, setSyncBackend] = useState<string>('cloud-kv');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [modalDraft, setModalDraft] = useState<ModalDraft | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const clockMs = useSyncExternalStore(
    subscribeClock,
    getClockSnapshot,
    getClockServerSnapshot
  );
  const { today, nowMinutes } = useMemo(() => {
    if (!clockMs) {
      return { today: 0 as DayOfWeek, nowMinutes: 9 * 60 };
    }
    const d = new Date(clockMs);
    return {
      today: getTodayDayOfWeek(d),
      nowMinutes: d.getHours() * 60 + d.getMinutes(),
    };
  }, [clockMs]);

  const [selectedMobileDay, setSelectedMobileDay] = useState<DayOfWeek | null>(null);
  const activeMobileDay = selectedMobileDay ?? today;
  const [mobileViewMode, setMobileViewMode] = useState<'day' | 'grid'>('day');

  const exportRef = useRef<HTMLDivElement | null>(null);
  const roomRef = useRef<RoomData | null>(null);
  const syncingWriteRef = useRef(false);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  // Auto-hide toast after 8s
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(id);
  }, [toast]);

  // Sync theme class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  function toggleTheme() {
    const next = !isDark;
    localStorage.setItem('hds_theme', next ? 'dark' : 'light');
    window.dispatchEvent(new Event('hds-theme-change'));
  }

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://horario-duo-sync.vercel.app';

  const roomUrl = useMemo(() => {
    if (!room) return origin;
    return buildRoomUrl(origin, room, syncStatus === 'local-only');
  }, [origin, room, syncStatus]);

  const persistLocalRoom = useCallback((nextRoom: RoomData) => {
    try {
      localStorage.setItem(`hds_room_${nextRoom.code}`, JSON.stringify(nextRoom));
      localStorage.setItem('hds_last_room', nextRoom.code);
    } catch {
      // Ignore quota errors
    }
  }, []);

  const pushRoomToCloud = useCallback(
    async (nextRoom: RoomData) => {
      syncingWriteRef.current = true;
      setSyncStatus('syncing');
      persistLocalRoom(nextRoom);

      try {
        const res = await fetch(`/api/room/${encodeURIComponent(nextRoom.code)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextRoom),
        });
        if (!res.ok) throw new Error('PUT failed');
        const data = (await res.json()) as {
          ok: boolean;
          room?: RoomData;
          backend?: string;
        };
        if (data.ok && data.room) {
          const merged = mergeRooms(roomRef.current ?? nextRoom, data.room);
          setRoom(merged);
          persistLocalRoom(merged);
          setSyncBackend(data.backend ?? 'cloud-kv');
          setSyncStatus(data.backend === 'memory' ? 'local-only' : 'synced');
          setLastSyncedAt(Date.now());
        }
      } catch {
        setSyncStatus('local-only');
      } finally {
        syncingWriteRef.current = false;
      }
    },
    [persistLocalRoom]
  );

  const pullRoomFromCloud = useCallback(
    async (code: string, quiet = false) => {
      if (syncingWriteRef.current) return;
      if (!quiet) setSyncStatus('syncing');
      try {
        const res = await fetch(`/api/room/${encodeURIComponent(code)}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('GET failed');
        const data = (await res.json()) as {
          ok: boolean;
          exists?: boolean;
          room?: RoomData | null;
          backend?: string;
        };
        if (data.ok && data.room) {
          const current = roomRef.current;
          const merged = current ? mergeRooms(current, data.room) : data.room;
          setRoom(merged);
          persistLocalRoom(merged);
          setSyncBackend(data.backend ?? 'cloud-kv');
          setSyncStatus(data.backend === 'memory' ? 'local-only' : 'synced');
          setLastSyncedAt(Date.now());
        } else if (data.ok && !data.exists && roomRef.current) {
          // If local exists but remote doesn't yet, push local up
          await pushRoomToCloud(roomRef.current);
        }
      } catch {
        setSyncStatus('local-only');
      }
    },
    [persistLocalRoom, pushRoomToCloud]
  );

  // Initial load from URL ?sala= or last localStorage room
  useEffect(() => {
    async function init() {
      const params = new URLSearchParams(window.location.search);
      const rawSala = params.get('sala');
      const snapshotParam = params.get('d');
      const code = rawSala
        ? normalizeRoomCode(rawSala)
        : normalizeRoomCode(localStorage.getItem('hds_last_room') || '');

      if (!code || !isValidRoomCode(code)) {
        setBooting(false);
        return;
      }

      const savedIdentity = localStorage.getItem(`hds_identity_${code}`);
      if (savedIdentity === 'p1' || savedIdentity === 'p2') {
        setIdentity(savedIdentity);
      }

      // Restore local cache or snapshot param immediately
      let initialLocal: RoomData | null = null;
      const cachedRaw = localStorage.getItem(`hds_room_${code}`);
      if (cachedRaw) {
        try {
          initialLocal = JSON.parse(cachedRaw) as RoomData;
        } catch {
          // ignore
        }
      }
      if (snapshotParam) {
        const decoded = decodeRoomSnapshot(snapshotParam);
        if (decoded) {
          initialLocal = initialLocal
            ? mergeRooms(initialLocal, { ...decoded, code })
            : { ...decoded, code };
        }
      }

      if (initialLocal) {
        setRoom(initialLocal);
      }

      try {
        const res = await fetch(`/api/room/${encodeURIComponent(code)}`, {
          cache: 'no-store',
        });
        const data = (await res.json()) as {
          ok: boolean;
          exists?: boolean;
          room?: RoomData | null;
          backend?: string;
        };

        if (data.ok && data.room) {
          const merged = initialLocal ? mergeRooms(initialLocal, data.room) : data.room;
          setRoom(merged);
          persistLocalRoom(merged);
          setSyncBackend(data.backend ?? 'cloud-kv');
          setSyncStatus(data.backend === 'memory' ? 'local-only' : 'synced');
          setLastSyncedAt(Date.now());
        } else if (initialLocal) {
          setRoom(initialLocal);
          await pushRoomToCloud(initialLocal);
        }
      } catch {
        if (initialLocal) setSyncStatus('local-only');
      } finally {
        window.history.replaceState(null, '', `?sala=${encodeURIComponent(code)}`);
        setBooting(false);
      }
    }

    void init();
  }, [persistLocalRoom, pushRoomToCloud]);

  // 5-second live polling + instant sync on tab focus
  useEffect(() => {
    if (!room?.code) return;
    const code = room.code;

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullRoomFromCloud(code, true);
      }
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pullRoomFromCloud(code, true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [room?.code, pullRoomFromCloud]);

  function handleSelectIdentity(next: PersonId) {
    setIdentity(next);
    if (room) {
      localStorage.setItem(`hds_identity_${room.code}`, next);
    }
  }

  async function handleCreateOrJoinRoom(nextRoom: RoomData, isNew: boolean) {
    setRoom(nextRoom);
    persistLocalRoom(nextRoom);
    window.history.replaceState(null, '', `?sala=${encodeURIComponent(nextRoom.code)}`);

    const savedId = localStorage.getItem(`hds_identity_${nextRoom.code}`);
    setIdentity(savedId === 'p2' ? 'p2' : 'p1');
    setShowRoomModal(false);

    if (isNew) {
      await pushRoomToCloud(nextRoom);
      setToast({
        message: `Sala "${nextRoom.code}" creada. ¡Comparte el enlace con ${nextRoom.p2.name}!`,
      });
    } else {
      await pushRoomToCloud(nextRoom);
      setToast({
        message: `Conectado a la sala "${nextRoom.code}".`,
      });
    }
  }

  function handleSaveBlock(block: ScheduleBlock, isNew: boolean) {
    if (!room) return;
    const nextBlocks = isNew
      ? [...room.blocks, block]
      : room.blocks.map((b) => (b.id === block.id ? block : b));

    const nextRoom: RoomData = {
      ...room,
      blocks: nextBlocks,
      updatedAt: Date.now(),
    };

    setRoom(nextRoom);
    setModalDraft(null);
    void pushRoomToCloud(nextRoom);

    const waUrl = buildWhatsAppChangeUrl({
      roomCode: nextRoom.code,
      roomUrl: buildRoomUrl(origin, nextRoom, syncStatus === 'local-only'),
      title: block.title,
      days: block.days,
      startTime: block.startTime,
      endTime: block.endTime,
      assigneeLabel: getAssigneeLabel(block.assignee, nextRoom),
    });

    setToast({
      message: isNew
        ? `Actividad "${block.title}" agregada y sincronizada.`
        : `Actividad "${block.title}" actualizada.`,
      whatsappUrl: waUrl,
    });
  }

  function handleDeleteBlock(id: string) {
    if (!room) return;
    const nowTs = Date.now();
    const target = room.blocks.find((b) => b.id === id);
    const nextRoom: RoomData = {
      ...room,
      blocks: room.blocks.filter((b) => b.id !== id),
      deletedIds: { ...(room.deletedIds ?? {}), [id]: nowTs },
      updatedAt: nowTs,
    };
    setRoom(nextRoom);
    setModalDraft(null);
    void pushRoomToCloud(nextRoom);
    if (target) {
      setToast({ message: `"${target.title}" eliminado del horario.` });
    }
  }

  function handleToggleComplete(block: ScheduleBlock, day: DayOfWeek) {
    if (!room) return;
    const currentlyDone = isBlockCompletedOnDay(block, day);
    const prevDays = block.completedDays ?? (block.completed ? [...block.days] : []);
    const nextCompletedDays = currentlyDone
      ? prevDays.filter((d) => d !== day)
      : Array.from(new Set([...prevDays, day])).sort((a, b) => a - b);
    const allDone = block.days.every((d) => nextCompletedDays.includes(d));

    const updatedBlock: ScheduleBlock = {
      ...block,
      completed: allDone,
      completedDays: nextCompletedDays,
      updatedAt: Date.now(),
    };

    const nextRoom: RoomData = {
      ...room,
      blocks: room.blocks.map((b) => (b.id === block.id ? updatedBlock : b)),
      updatedAt: Date.now(),
    };
    setRoom(nextRoom);
    void pushRoomToCloud(nextRoom);
  }

  function handleLoadSample() {
    if (!room) return;
    const sample = createSampleBlocks();
    const nowTs = Date.now();
    const deletedOld: Record<string, number> = { ...(room.deletedIds ?? {}) };
    for (const b of room.blocks) {
      deletedOld[b.id] = nowTs;
    }
    const nextRoom: RoomData = {
      ...room,
      blocks: sample,
      deletedIds: deletedOld,
      updatedAt: nowTs,
    };
    setRoom(nextRoom);
    void pushRoomToCloud(nextRoom);
    setToast({ message: 'Plantilla de ejemplo cargada y sincronizada.' });
  }

  function handleClearWeek() {
    if (!room) return;
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 4000);
      return;
    }
    const nowTs = Date.now();
    const deleted: Record<string, number> = { ...(room.deletedIds ?? {}) };
    for (const b of room.blocks) {
      deleted[b.id] = nowTs;
    }
    const nextRoom: RoomData = {
      ...room,
      blocks: [],
      deletedIds: deleted,
      updatedAt: nowTs,
    };
    setRoom(nextRoom);
    setConfirmClear(false);
    void pushRoomToCloud(nextRoom);
    setToast({ message: 'Semana limpiada por completo.' });
  }

  async function handleCopyLink() {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(roomUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setToast({ message: `Copia este enlace: ${roomUrl}` });
    }
  }

  async function handleExportPng() {
    if (!room) return;
    setExportingPng(true);
    const wasMobileDay =
      typeof window !== 'undefined' &&
      window.innerWidth < 768 &&
      mobileViewMode === 'day';

    try {
      if (wasMobileDay) {
        setMobileViewMode('grid');
        await new Promise((r) => setTimeout(r, 150));
      }
      if (!exportRef.current) return;
      const dataUrl = await toPng(exportRef.current, {
        pixelRatio: 2,
        backgroundColor: isDark ? '#0B0F19' : '#ffffff',
      });
      const link = document.createElement('a');
      link.download = `horario-${room.code}.png`;
      link.href = dataUrl;
      link.click();
      setToast({
        message: 'Imagen PNG descargada. ¡Lista para enviar por WhatsApp!',
      });
    } catch {
      setToast({ message: 'No se pudo exportar la imagen PNG.' });
    } finally {
      if (wasMobileDay) setMobileViewMode('day');
      setExportingPng(false);
    }
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#0B0F19]">
        <div className="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
          <RefreshCw className="h-7 w-7 animate-spin text-cyan-500" />
          <p className="text-sm font-medium">Conectando con tu sala compartida...</p>
        </div>
      </div>
    );
  }

  if (!room) {
    return <RoomSetup onCreateOrJoin={handleCreateOrJoinRoom} />;
  }

  const p1Style = PERSON_COLORS[room.p1.color];
  const p2Style = PERSON_COLORS[room.p2.color];
  const todayWhatsAppUrl = buildTodayAgendaWhatsAppUrl({
    room,
    roomUrl,
    day: today,
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-[#0B0F19] dark:text-slate-100">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0B0F19]/85">
        <div className="mx-auto max-w-[1440px] px-3 py-3 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Brand + Room Code + Sync Badge */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 lg:justify-start">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white shadow-md shadow-cyan-500/20">
                  <CalendarHeart className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold tracking-tight">
                      Horario Duo Sync
                    </span>
                    <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-600 dark:text-cyan-400">
                      {room.code}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {syncStatus === 'local-only' ? (
                      <span className="inline-flex items-center gap-1 text-amber-500">
                        <WifiOff className="h-3 w-3" />
                        Solo local (usa enlace con respaldo)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-500">
                        <Wifi className="h-3 w-3" />
                        {syncStatus === 'syncing'
                          ? 'Sincronizando...'
                          : `En vivo (${syncBackend === 'memory' ? 'local' : 'nube'})`}
                      </span>
                    )}
                    {lastSyncedAt && (
                      <span>
                        ·{' '}
                        {new Date(lastSyncedAt).toLocaleTimeString('es', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void pullRoomFromCloud(room.code)}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  title="Actualizar ahora"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${syncStatus === 'syncing' ? 'animate-spin text-cyan-500' : ''}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  title="Copiar enlace de la sala"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      <span className="text-emerald-500">¡Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Copiar Link</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowRoomModal(true)}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  title="Configurar o cambiar sala"
                >
                  <Settings2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  title={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
                >
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Identity Selector ("¿Quién eres en esta PC?") */}
            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100/70 p-1 dark:border-slate-800 dark:bg-slate-900/90">
                <span className="flex items-center gap-1 pl-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <UserCheck className="h-3.5 w-3.5" />
                  ¿Quién eres?
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectIdentity('p1')}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    identity === 'p1'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${p1Style.swatch}`} />
                  {room.p1.name}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectIdentity('p2')}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    identity === 'p2'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${p2Style.swatch}`} />
                  {room.p2.name}
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setModalDraft({
                    block: null,
                    day: today,
                    startTime: '10:00',
                    endTime: '11:30',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-cyan-500/20 transition hover:brightness-110"
              >
                <Plus className="h-4 w-4" />
                Nueva Actividad
              </button>
            </div>
          </div>

          {/* Second Row: Quick Filters + WhatsApp + Export + Templates */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200/70 pt-3 dark:border-slate-800/80">
            {/* Quick Filters */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Todo el Horario' },
                  { id: 'p1', label: `Solo ${room.p1.name}` },
                  { id: 'p2', label: `Solo ${room.p2.name}` },
                  { id: 'both', label: 'Solo Juntos' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    filter === f.id
                      ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {f.id === 'p1' && <span className={`h-2 w-2 rounded-full ${p1Style.swatch}`} />}
                  {f.id === 'p2' && <span className={`h-2 w-2 rounded-full ${p2Style.swatch}`} />}
                  {f.id === 'both' && <Handshake className="h-3.5 w-3.5 text-fuchsia-400" />}
                  {f.label}
                </button>
              ))}
            </div>

            {/* WhatsApp & Utility Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={todayWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/25 dark:text-emerald-300"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Mandar Resumen de Hoy
              </a>

              <button
                type="button"
                onClick={handleExportPng}
                disabled={exportingPng}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                {exportingPng ? 'Exportando...' : 'Exportar PNG'}
              </button>

              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                title="Cargar semana de prueba de 2 personas"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                Plantilla Ejemplo
              </button>

              <button
                type="button"
                onClick={handleClearWeek}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  confirmClear
                    ? 'border-rose-500 bg-rose-500 text-white'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-rose-500/40 hover:text-rose-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" />
                {confirmClear ? 'Confirmar Limpiar' : 'Limpiar'}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] space-y-4 px-3 py-4 sm:px-6 sm:py-5">
        <CommonFreePanel
          room={room}
          today={today}
          nowMinutes={nowMinutes}
          onBookSlot={(day, startTime, endTime) =>
            setModalDraft({
              block: null,
              day,
              startTime,
              endTime,
              assignee: 'both',
              category: 'together',
            })
          }
        />

        <WeeklyGrid
          room={room}
          roomUrl={roomUrl}
          filter={filter}
          currentIdentity={identity}
          today={today}
          nowMinutes={nowMinutes}
          selectedMobileDay={activeMobileDay}
          onSelectMobileDay={setSelectedMobileDay}
          mobileViewMode={mobileViewMode}
          onChangeMobileViewMode={setMobileViewMode}
          exportRef={exportRef}
          onEditBlock={(block) => setModalDraft({ block })}
          onToggleComplete={handleToggleComplete}
          onQuickCreate={(day, startTime, endTime) =>
            setModalDraft({
              block: null,
              day,
              startTime,
              endTime,
            })
          }
        />
      </main>

      {/* Create / Edit Modal */}
      {modalDraft && (
        <BlockModal
          room={room}
          roomUrl={roomUrl}
          currentIdentity={identity}
          initialBlock={modalDraft.block}
          prefillDay={modalDraft.day}
          prefillStartTime={modalDraft.startTime}
          prefillEndTime={modalDraft.endTime}
          prefillAssignee={modalDraft.assignee}
          prefillCategory={modalDraft.category}
          onSave={handleSaveBlock}
          onDelete={handleDeleteBlock}
          onClose={() => setModalDraft(null)}
        />
      )}

      {/* Room Config / Switch Modal */}
      {showRoomModal && (
        <RoomSetup
          existingRoom={room}
          onCreateOrJoin={handleCreateOrJoinRoom}
          onClose={() => setShowRoomModal(false)}
          isModal
        />
      )}

      {/* Bottom-right Toast with 1-Click WhatsApp Notify */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
            {toast.message}
          </p>
          <div className="flex items-center justify-end gap-2">
            {toast.whatsappUrl && (
              <a
                href={toast.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white shadow hover:bg-emerald-600"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Avisar cambio por WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
