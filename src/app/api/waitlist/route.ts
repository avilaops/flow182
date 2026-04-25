import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { email, source, utm } = await req.json();
    if (!email) return NextResponse.json({ error: 'email obrigatório' }, { status: 400 });
    await query(
      'INSERT INTO waitlist (email, source, utm) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING',
      [email, source || null, utm || null]
    );
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
