import { NextResponse } from 'next/server';
import { readRoomFromCloud, writeRoomToCloud } from '@/lib/cloudStore';
import { isValidRoomCode, normalizeRoomCode } from '@/lib/scheduleUtils';
import type { RoomData } from '@/types/schedule';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code: rawCode } = await context.params;
  const code = normalizeRoomCode(rawCode);

  if (!isValidRoomCode(code)) {
    return NextResponse.json(
      { ok: false, error: 'Código de sala inválido (mínimo 2 caracteres alfanuméricos).' },
      { status: 400 }
    );
  }

  const result = await readRoomFromCloud(code);
  return NextResponse.json(
    {
      ok: true,
      exists: Boolean(result.room),
      room: result.room,
      backend: result.backend,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code: rawCode } = await context.params;
  const code = normalizeRoomCode(rawCode);

  if (!isValidRoomCode(code)) {
    return NextResponse.json(
      { ok: false, error: 'Código de sala inválido.' },
      { status: 400 }
    );
  }

  let body: RoomData;
  try {
    body = (await request.json()) as RoomData;
  } catch {
    return NextResponse.json({ ok: false, error: 'JSON inválido.' }, { status: 400 });
  }

  if (!body || !body.p1 || !body.p2 || !Array.isArray(body.blocks)) {
    return NextResponse.json(
      { ok: false, error: 'Estructura de sala incompleta.' },
      { status: 400 }
    );
  }

  const result = await writeRoomToCloud(code, { ...body, code });
  return NextResponse.json(
    {
      ok: true,
      room: result.room,
      backend: result.backend,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
