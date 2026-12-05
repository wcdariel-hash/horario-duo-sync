'use client';

import React, { useState } from 'react';
import {
  CalendarHeart,
  Check,
  Dices,
  Link2,
  Plus,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  PERSON_COLORS,
  createSampleBlocks,
  extractRoomCodeFromInput,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
} from '@/lib/scheduleUtils';
import { decodeRoomSnapshot } from '@/lib/roomMerge';
import type { PersonColorKey, RoomData } from '@/types/schedule';

interface RoomSetupProps {
  existingRoom?: RoomData | null;
  onCreateOrJoin: (room: RoomData, isNew: boolean) => Promise<void>;
  onClose?: () => void;
  isModal?: boolean;
}

const COLOR_KEYS = Object.keys(PERSON_COLORS) as PersonColorKey[];

export function RoomSetup({
  existingRoom,
  onCreateOrJoin,
  onClose,
  isModal = false,
}: RoomSetupProps) {
  const [tab, setTab] = useState<'create' | 'join' | 'edit'>(
    existingRoom ? 'edit' : 'create'
  );
  const [roomCode, setRoomCode] = useState(() => existingRoom?.code || 'duo-2026');
  const [p1Name, setP1Name] = useState(() => existingRoom?.p1.name || 'Persona 1');
  const [p1Color, setP1Color] = useState<PersonColorKey>(
    () => existingRoom?.p1.color || 'cyan'
  );
  const [p2Name, setP2Name] = useState(() => existingRoom?.p2.name || 'Persona 2');
  const [p2Color, setP2Color] = useState<PersonColorKey>(
    () => existingRoom?.p2.color || 'orange'
  );
  const [withSample, setWithSample] = useState(true);
  const [joinInput, setJoinInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const code = normalizeRoomCode(roomCode);
    if (!isValidRoomCode(code)) {
      setError('El código debe tener al menos 2 caracteres (letras, números o guiones).');
      return;
    }

    setBusy(true);
    try {
      // Check if room already exists in cloud so we don't accidentally overwrite someone else's active room
      const check = await fetch(`/api/room/${encodeURIComponent(code)}`, {
        cache: 'no-store',
      });
      if (check.ok) {
        const data = (await check.json()) as { exists?: boolean; room?: RoomData | null };
        if (data.exists && data.room) {
          setError(
            `La sala "${code}" ya existe en la nube. Usa otro código o entra desde la pestaña "Unirse".`
          );
          setBusy(false);
          return;
        }
      }

      const newRoom: RoomData = {
        code,
        p1: { name: p1Name.trim() || 'Persona 1', color: p1Color },
        p2: { name: p2Name.trim() || 'Persona 2', color: p2Color },
        blocks: withSample ? createSampleBlocks() : [],
        deletedIds: {},
        updatedAt: Date.now(),
        version: 1,
      };
      await onCreateOrJoin(newRoom, true);
    } catch {
      setError('No se pudo crear la sala. Intenta nuevamente.');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const code = extractRoomCodeFromInput(joinInput);
    if (!isValidRoomCode(code)) {
      setError('Ingresa un código válido (ej. duo-2026) o pega el enlace completo.');
      return;
    }

    setBusy(true);
    try {
      // Check if pasted URL has an embedded compressed snapshot (?d=...)
      let snapshotRoom: RoomData | null = null;
      if (joinInput.includes('d=')) {
        try {
          const url = new URL(
            joinInput.trim().startsWith('http')
              ? joinInput.trim()
              : `https://dummy.local/?${joinInput.trim().replace(/^\?/, '')}`
          );
          const d = url.searchParams.get('d');
          if (d) snapshotRoom = decodeRoomSnapshot(d);
        } catch {
          // ignore invalid URL parse
        }
      }

      const res = await fetch(`/api/room/${encodeURIComponent(code)}`, {
        cache: 'no-store',
      });
      const data = (await res.json()) as { exists?: boolean; room?: RoomData | null };

      if (data.exists && data.room) {
        await onCreateOrJoin(data.room, false);
        return;
      }

      if (snapshotRoom) {
        await onCreateOrJoin({ ...snapshotRoom, code }, false);
        return;
      }

      setError(
        `No encontramos la sala "${code}" en la nube todavía. Verifica el código o créala desde "Crear Sala".`
      );
    } catch {
      setError('Error de conexión al buscar la sala.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEditCurrent(e: React.FormEvent) {
    e.preventDefault();
    if (!existingRoom) return;
    setBusy(true);
    setError(null);
    try {
      const updated: RoomData = {
        ...existingRoom,
        p1: { name: p1Name.trim() || 'Persona 1', color: p1Color },
        p2: { name: p2Name.trim() || 'Persona 2', color: p2Color },
        updatedAt: Date.now(),
      };
      await onCreateOrJoin(updated, false);
      onClose?.();
    } catch {
      setError('No se pudieron guardar los cambios.');
    } finally {
      setBusy(false);
    }
  }

  const card = (
    <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#111827]">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white shadow-lg shadow-cyan-500/20">
            <CalendarHeart className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Horario Duo Sync
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Horario compartido en vivo para 2 personas · Sin registro
            </p>
          </div>
        </div>
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-900/90">
        {existingRoom && (
          <button
            type="button"
            onClick={() => {
              setTab('edit');
              setError(null);
            }}
            className={`col-span-2 mb-0.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              tab === 'edit'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Configurar sala actual ({existingRoom.code})
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setTab('create');
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
            tab === 'create'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
          Crear Sala Nueva
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('join');
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
            tab === 'join'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
          Unirse con Código
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-500 dark:text-rose-300">
          {error}
        </div>
      )}

      {tab === 'join' ? (
        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Código de sala o enlace compartido
            </label>
            <input
              type="text"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              placeholder="Ej. duo-2026 o https://.../?sala=duo-2026"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              autoFocus
            />
          </div>
          <button
            type="submit"
            disabled={busy || !joinInput.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-cyan-500/20 transition hover:brightness-110 disabled:opacity-50"
          >
            <Users className="h-4 w-4" />
            {busy ? 'Conectando...' : 'Entrar a la Sala'}
          </button>
        </form>
      ) : (
        <form
          onSubmit={tab === 'edit' ? handleEditCurrent : handleCreate}
          className="space-y-4"
        >
          {tab === 'create' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Código corto de la sala
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                  placeholder="ej. duo-2026"
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-mono text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setRoomCode(generateRoomCode())}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  title="Generar código aleatorio"
                >
                  <Dices className="h-4 w-4" />
                  Aleatorio
                </button>
              </div>
            </div>
          )}

          {/* Persona 1 */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Persona 1
              </span>
              <span className="text-[11px] text-slate-400">Tu primer integrante</span>
            </div>
            <input
              type="text"
              value={p1Name}
              onChange={(e) => setP1Name(e.target.value)}
              placeholder="Nombre (ej. Alex)"
              maxLength={24}
              className="mb-2.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <div className="flex flex-wrap gap-2">
              {COLOR_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setP1Color(key)}
                  className={`flex h-6 w-6 items-center justify-center rounded-full ${PERSON_COLORS[key].swatch} transition ${
                    p1Color === key
                      ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900 scale-110'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                  title={PERSON_COLORS[key].label}
                >
                  {p1Color === key && <Check className="h-3.5 w-3.5 text-white" />}
                </button>
              ))}
            </div>
          </div>

          {/* Persona 2 */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Persona 2
              </span>
              <span className="text-[11px] text-slate-400">Tu pareja / compañero</span>
            </div>
            <input
              type="text"
              value={p2Name}
              onChange={(e) => setP2Name(e.target.value)}
              placeholder="Nombre (ej. Sam)"
              maxLength={24}
              className="mb-2.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <div className="flex flex-wrap gap-2">
              {COLOR_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setP2Color(key)}
                  className={`flex h-6 w-6 items-center justify-center rounded-full ${PERSON_COLORS[key].swatch} transition ${
                    p2Color === key
                      ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900 scale-110'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                  title={PERSON_COLORS[key].label}
                >
                  {p2Color === key && <Check className="h-3.5 w-3.5 text-white" />}
                </button>
              ))}
            </div>
          </div>

          {tab === 'create' && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-300">
              <input
                type="checkbox"
                checked={withSample}
                onChange={(e) => setWithSample(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-cyan-500 focus:ring-cyan-500"
              />
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              Cargar plantilla semanal de ejemplo (puedes limpiarla en 1 clic)
            </label>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-cyan-500/20 transition hover:brightness-110 disabled:opacity-50"
          >
            {busy
              ? 'Guardando...'
              : tab === 'edit'
              ? 'Guardar Configuración'
              : 'Crear Sala y Sincronizar'}
          </button>
        </form>
      )}
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
        {card}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10 dark:bg-[#0B0F19]">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl" />
      </div>
      <div className="relative z-10 w-full max-w-lg">{card}</div>
    </div>
  );
}
