import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { hashPassword, createSession } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { name, email, password } = await req.json();
    if (!email || !password || password.length < 6) {
      return NextResponse.json({ error: 'Email e senha (6+) obrigatórios' }, { status: 400 });
    }
    const existing = await queryOne('SELECT id FROM users WHERE email=$1', [email]);
    if (existing) return NextResponse.json({ error: 'Email já cadastrado' }, { status: 409 });
    const hash = await hashPassword(password);
    const [user] = await query<{ id: number }>(
      'INSERT INTO users (email, name, password_hash) VALUES ($1,$2,$3) RETURNING id',
      [email, name || null, hash]
    );
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
