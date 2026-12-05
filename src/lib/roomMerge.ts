import LZString from 'lz-string';
import type { RoomData, ScheduleBlock } from '@/types/schedule';

const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function mergeRooms(a: RoomData, b: RoomData): RoomData {
  const now = Date.now();
  const mergedDeleted: Record<string, number> = {};

  for (const source of [a.deletedIds ?? {}, b.deletedIds ?? {}]) {
    for (const [id, ts] of Object.entries(source)) {
      if (now - ts < TOMBSTONE_TTL_MS) {
        mergedDeleted[id] = Math.max(mergedDeleted[id] ?? 0, ts);
      }
    }
  }

  const blockMap = new Map<string, ScheduleBlock>();
  for (const block of [...a.blocks, ...b.blocks]) {
    const deletedAt = mergedDeleted[block.id];
    if (deletedAt && deletedAt >= block.updatedAt) {
      continue;
    }
    const existing = blockMap.get(block.id);
    if (!existing || block.updatedAt > existing.updatedAt) {
      blockMap.set(block.id, block);
    }
  }

  const newestMeta = b.updatedAt >= a.updatedAt ? b : a;
  const maxUpdatedAt = Math.max(a.updatedAt, b.updatedAt);
  const maxVersion = Math.max(a.version || 1, b.version || 1);

  return {
    code: newestMeta.code,
    p1: newestMeta.p1,
    p2: newestMeta.p2,
    blocks: Array.from(blockMap.values()),
    deletedIds: mergedDeleted,
    updatedAt: maxUpdatedAt,
    version: maxVersion,
  };
}

export function encodeRoomSnapshot(room: RoomData): string {
  const payload = JSON.stringify(room);
  return LZString.compressToEncodedURIComponent(payload);
}

export function decodeRoomSnapshot(encoded: string): RoomData | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const parsed = JSON.parse(json) as RoomData;
    if (!parsed || typeof parsed.code !== 'string' || !Array.isArray(parsed.blocks)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildRoomUrl(origin: string, room: RoomData, includeSnapshot = false): string {
  const base = `${origin}/?sala=${encodeURIComponent(room.code)}`;
  if (!includeSnapshot) return base;
  return `${base}&d=${encodeRoomSnapshot(room)}`;
}
