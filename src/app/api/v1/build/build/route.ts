import { NextRequest } from 'next/server';
import { buildApp } from '@/core/orchestrator';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  return buildApp(req);
}
