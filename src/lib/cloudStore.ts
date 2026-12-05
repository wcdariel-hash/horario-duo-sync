import crypto from 'node:crypto';
import zlib from 'node:zlib';
import type { RoomData } from '@/types/schedule';
import { mergeRooms } from './roomMerge';

const MEMORY_KEY = '__hdsRoomCache_v1';
const KV_APP_KEY = process.env.KEYVALUE_APP_KEY || '9e5be27e';
const CHUNK_SIZE = 180;

function getMemoryCache(): Map<string, RoomData> {
  const g = globalThis as unknown as Record<string, Map<string, RoomData> | undefined>;
  if (!g[MEMORY_KEY]) {
    g[MEMORY_KEY] = new Map<string, RoomData>();
  }
  return g[MEMORY_KEY]!;
}

function getRoomHash(code: string): string {
  return crypto
    .createHash('sha256')
    .update(`horario-duo-sync-v1:${code.toLowerCase()}`)
    .digest('hex')
    .slice(0, 16);
}

// --- Tier 1: Vercel KV / Upstash Redis REST ---
function getRedisConfig(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return { url: url.replace(/\/$/, ''), token };
  return null;
}

async function redisGet(code: string, cfg: { url: string; token: string }): Promise<RoomData | null> {
  const key = `hds:room:${code}`;
  const res = await fetch(`${cfg.url}/get/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${cfg.token}` },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Redis GET ${res.status}`);
  const data = (await res.json()) as { result: string | null };
  if (!data.result) return null;
  return JSON.parse(data.result) as RoomData;
}

async function redisSet(code: string, room: RoomData, cfg: { url: string; token: string }): Promise<void> {
  const key = `hds:room:${code}`;
  const res = await fetch(`${cfg.url}/set/${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(JSON.stringify(room)),
  });
  if (!res.ok) throw new Error(`Redis SET ${res.status}`);
}

// --- Tier 2: Supabase REST ---
function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) return { url: url.replace(/\/$/, ''), key };
  return null;
}

async function supabaseGet(code: string, cfg: { url: string; key: string }): Promise<RoomData | null> {
  const res = await fetch(
    `${cfg.url}/rest/v1/rooms?code=eq.${encodeURIComponent(code)}&select=data`,
    {
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
      },
      cache: 'no-store',
    }
  );
  if (!res.ok) throw new Error(`Supabase GET ${res.status}`);
  const rows = (await res.json()) as Array<{ data: RoomData }>;
  return rows[0]?.data ?? null;
}

async function supabaseSet(code: string, room: RoomData, cfg: { url: string; key: string }): Promise<void> {
  const res = await fetch(`${cfg.url}/rest/v1/rooms`, {
    method: 'POST',
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify({ code, data: room, updated_at: room.updatedAt }),
  });
  if (!res.ok) throw new Error(`Supabase SET ${res.status}`);
}

// --- Tier 3: Zero-Config Cloud KV (keyvalue.immanuel.co) with zlib+base64url chunking ---
async function kvGetValue(key: string): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://keyvalue.immanuel.co/api/KeyVal/GetValue/${KV_APP_KEY}/${key}`,
      { cache: 'no-store', signal: controller.signal }
    );
    if (!res.ok) return null;
    const text = (await res.text()).trim();
    const cleaned = text.replace(/^"|"$/g, '');
    if (!cleaned || cleaned === 'null') return null;
    return cleaned;
  } finally {
    clearTimeout(timeout);
  }
}

async function kvSetValue(key: string, value: string): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(
      `https://keyvalue.immanuel.co/api/KeyVal/UpdateValue/${KV_APP_KEY}/${key}/${value}`,
      { method: 'POST', signal: controller.signal }
    );
    if (!res.ok) {
      throw new Error(`KV UpdateValue failed with ${res.status}`);
    }
  } finally {
    clearTimeout(timeout);
  }
}

async function freeCloudGet(code: string): Promise<RoomData | null> {
  const hash = getRoomHash(code);
  const head = await kvGetValue(`${hash}_0`);
  if (!head) return null;

  // Format: h1~<gen>~<total>~<chunk0>
  if (!head.startsWith('h1~')) return null;
  const parts = head.split('~');
  if (parts.length < 4) return null;
  const gen = parts[1];
  const total = Number(parts[2]);
  if (!Number.isInteger(total) || total < 1 || total > 64) return null;

  const chunks: string[] = [parts.slice(3).join('~')];
  if (total > 1) {
    const rest = await Promise.all(
      Array.from({ length: total - 1 }, (_, i) => kvGetValue(`${hash}_${i + 1}`))
    );
    for (const item of rest) {
      if (!item || !item.startsWith(`${gen}~`)) return null;
      chunks.push(item.slice(gen.length + 1));
    }
  }

  const b64url = chunks.join('');
  const buf = Buffer.from(b64url, 'base64url');
  const json = zlib.inflateSync(buf).toString('utf8');
  return JSON.parse(json) as RoomData;
}

async function freeCloudSet(code: string, room: RoomData): Promise<void> {
  const hash = getRoomHash(code);
  const compressed = zlib.deflateSync(Buffer.from(JSON.stringify(room), 'utf8')).toString('base64url');
  const gen = crypto.randomBytes(3).toString('hex');

  const slices: string[] = [];
  for (let i = 0; i < compressed.length; i += CHUNK_SIZE) {
    slices.push(compressed.slice(i, i + CHUNK_SIZE));
  }
  if (slices.length === 0) slices.push('');

  const total = slices.length;
  // Write body chunks 1..N-1 first, then write header chunk 0 last for atomic manifest update
  if (total > 1) {
    await Promise.all(
      slices.slice(1).map((slice, idx) => kvSetValue(`${hash}_${idx + 1}`, `${gen}~${slice}`))
    );
  }
  await kvSetValue(`${hash}_0`, `h1~${gen}~${total}~${slices[0]}`);
}

export interface StoreResult {
  room: RoomData | null;
  backend: 'redis' | 'supabase' | 'cloud-kv' | 'memory';
}

export async function readRoomFromCloud(code: string): Promise<StoreResult> {
  const cache = getMemoryCache();
  const cached = cache.get(code) ?? null;

  const redis = getRedisConfig();
  if (redis) {
    try {
      const remote = await redisGet(code, redis);
      if (remote) cache.set(code, remote);
      return { room: remote ?? cached, backend: 'redis' };
    } catch {
      return { room: cached, backend: 'memory' };
    }
  }

  const supa = getSupabaseConfig();
  if (supa) {
    try {
      const remote = await supabaseGet(code, supa);
      if (remote) cache.set(code, remote);
      return { room: remote ?? cached, backend: 'supabase' };
    } catch {
      return { room: cached, backend: 'memory' };
    }
  }

  try {
    const remote = await freeCloudGet(code);
    if (remote) {
      const merged = cached ? mergeRooms(cached, remote) : remote;
      cache.set(code, merged);
      return { room: merged, backend: 'cloud-kv' };
    }
    return { room: cached, backend: 'cloud-kv' };
  } catch {
    return { room: cached, backend: 'memory' };
  }
}

export async function writeRoomToCloud(code: string, incoming: RoomData): Promise<StoreResult> {
  const cache = getMemoryCache();
  const current = await readRoomFromCloud(code);
  const merged = current.room ? mergeRooms(current.room, incoming) : incoming;

  const nextRoom: RoomData = {
    ...merged,
    code,
    updatedAt: Math.max(merged.updatedAt, Date.now()),
    version: Math.max(current.room?.version ?? 0, incoming.version ?? 0) + 1,
  };

  cache.set(code, nextRoom);

  const redis = getRedisConfig();
  if (redis) {
    try {
      await redisSet(code, nextRoom, redis);
      return { room: nextRoom, backend: 'redis' };
    } catch {
      return { room: nextRoom, backend: 'memory' };
    }
  }

  const supa = getSupabaseConfig();
  if (supa) {
    try {
      await supabaseSet(code, nextRoom, supa);
      return { room: nextRoom, backend: 'supabase' };
    } catch {
      return { room: nextRoom, backend: 'memory' };
    }
  }

  try {
    await freeCloudSet(code, nextRoom);
    return { room: nextRoom, backend: 'cloud-kv' };
  } catch {
    return { room: nextRoom, backend: 'memory' };
  }
}
