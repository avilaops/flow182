import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET() {
  try {
    await pool.query('SELECT 1');
    return NextResponse.json({ status: 'ok', service: 'flow182' });
  } catch (e: any) {
    return NextResponse.json({ status: 'degraded', error: e.message }, { status: 503 });
  }
}
