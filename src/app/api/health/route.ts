import { NextResponse } from 'next/server';
import { pool } from '@/infra/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await pool.query('SELECT 1');
    return NextResponse.json({ status: 'ok', service: 'flow182' });
  } catch (e: any) {
    console.error('[api/health]', e);
    return NextResponse.json({ status: 'degraded' }, { status: 503 });
  }
}
