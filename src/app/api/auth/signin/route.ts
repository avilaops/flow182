import { NextRequest, NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { verifyPassword, createSession } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    const user = await queryOne<{ id: number; password_hash: string }>(
      'SELECT id, password_hash FROM users WHERE email=$1', [email]
    );
    if (!user) return NextResponse.json({ error: 'Credenciais inválidas' }, { status: 401 });
    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) return NextResponse.json({ error: 'Credenciais inválidas' }, { status: 401 });
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
