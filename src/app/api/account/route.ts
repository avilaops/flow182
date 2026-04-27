import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, hashPassword, verifyPassword, clearSession } from '@/modules/auth';
import { pool, query, queryOne } from '@/infra/db';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';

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

  // Limita PATCHs (avatar grande, troca de senha) a 30/h por usuário.
  const rl = await rateLimit(`account:patch:${user.id}`, 30, 3600);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitas alterações. Tente novamente em ${Math.ceil(rl.resetIn / 60)} min.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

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

  // Avatar: aceita data URL (png/jpeg/webp/gif), https URL pública, ou null para remover.
  if (body.avatar_url === null) {
    sets.push(`avatar_url=NULL`);
  } else if (typeof body.avatar_url === 'string') {
    const av = body.avatar_url.trim();
    if (av.length === 0) {
      sets.push(`avatar_url=NULL`);
    } else if (av.startsWith('data:image/')) {
      // limita a ~200KB encoded para não estourar a row
      if (av.length > 280_000) {
        return NextResponse.json({ error: 'Imagem muito grande (máx ~200KB).' }, { status: 400 });
      }
      if (!/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/.test(av)) {
        return NextResponse.json({ error: 'Formato de imagem inválido.' }, { status: 400 });
      }
      sets.push(`avatar_url=$${i++}`);
      vals.push(av);
    } else if (/^https:\/\/[^\s]{4,1024}$/i.test(av)) {
      sets.push(`avatar_url=$${i++}`);
      vals.push(av);
    } else {
      return NextResponse.json({ error: 'URL de avatar inválida.' }, { status: 400 });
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

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  // Brute-force guard: 5 tentativas de excluir conta por hora.
  const rl = await rateLimit(`account-delete:${user.id}`, 5, 3600);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitas tentativas. Tente novamente em ${Math.ceil(rl.resetIn / 60)} min.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const body = await req.json().catch(() => ({}));
  const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
  const confirmEmail = typeof body?.confirmEmail === 'string' ? body.confirmEmail.trim().toLowerCase() : '';

  if (!currentPassword) {
    return NextResponse.json({ error: 'Confirme sua senha para apagar a conta.' }, { status: 400 });
  }
  if (confirmEmail !== user.email.toLowerCase()) {
    return NextResponse.json({ error: 'Confirmação de e-mail não confere.' }, { status: 400 });
  }

  const row = await queryOne<{ password_hash: string }>(
    'SELECT password_hash FROM users WHERE id=$1',
    [user.id]
  );
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    return NextResponse.json({ error: 'Senha incorreta.' }, { status: 400 });
  }

  // Cleanup transacional. Mesmo se houver FKs sem CASCADE, garantimos consistência.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // chat_messages depende de projects.
    await client.query(
      'DELETE FROM chat_messages WHERE project_id IN (SELECT id FROM projects WHERE user_id=$1)',
      [user.id]
    );
    await client.query(
      'DELETE FROM project_files WHERE project_id IN (SELECT id FROM projects WHERE user_id=$1)',
      [user.id]
    );
    await client.query('DELETE FROM projects WHERE user_id=$1', [user.id]);
    await client.query('DELETE FROM password_reset_tokens WHERE user_id=$1', [user.id]);
    // Mantém llm_logs e contact_messages com user_id NULL (auditoria/segurança).
    await client.query('UPDATE llm_logs SET user_id=NULL WHERE user_id=$1', [user.id]);
    await client.query('UPDATE contact_messages SET user_id=NULL WHERE user_id=$1', [user.id]);
    await client.query('DELETE FROM users WHERE id=$1', [user.id]);
    await client.query('COMMIT');
  } catch (e: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[api/account/delete]', e);
    return NextResponse.json(
      { error: 'Não foi possível apagar a conta agora. Tente novamente.' },
      { status: 500 }
    );
  } finally {
    client.release();
  }

  clearSession();
  return NextResponse.json({ ok: true });
}
