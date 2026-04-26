import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, hashPassword, verifyPassword, clearSession } from '@/lib/auth';
import { query, queryOne } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const stats = await queryOne<{ projects: number; messages: number }>(
    `SELECT
       (SELECT COUNT(*)::int FROM projects WHERE user_id=$1) AS projects,
       (SELECT COUNT(*)::int FROM chat_messages cm JOIN projects p ON p.id = cm.project_id WHERE p.user_id=$1) AS messages`,
    [user.id]
  );
  return NextResponse.json({ user, stats });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const sets: string[] = [];
  const vals: any[] = [];
  let i = 1;

  if (typeof body.name === 'string') {
    const n = body.name.trim().slice(0, 80);
    if (n) {
      sets.push(`name=$${i++}`);
      vals.push(n);
    }
  }

  if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
    if (body.newPassword.length < 8) {
      return NextResponse.json({ error: 'Nova senha precisa ter ao menos 8 caracteres.' }, { status: 400 });
    }
    if (typeof body.currentPassword !== 'string' || !body.currentPassword) {
      return NextResponse.json({ error: 'Senha atual obrigatória.' }, { status: 400 });
    }
    const row = await queryOne<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id=$1',
      [user.id]
    );
    if (!row || !(await verifyPassword(body.currentPassword, row.password_hash))) {
      return NextResponse.json({ error: 'Senha atual incorreta.' }, { status: 400 });
    }
    sets.push(`password_hash=$${i++}`);
    vals.push(await hashPassword(body.newPassword));
  }

  if (!sets.length) return NextResponse.json({ ok: true });

  sets.push(`updated_at = NOW()`);
  vals.push(user.id);
  await query(`UPDATE users SET ${sets.join(', ')} WHERE id=$${i}`, vals);
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  await query('DELETE FROM users WHERE id=$1', [user.id]);
  clearSession();
  return NextResponse.json({ ok: true });
}
