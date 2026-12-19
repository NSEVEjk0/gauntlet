import { NextResponse } from 'next/server';
import { getProviderInfoV2 } from '@/lib/v2/policy';
import { buildReplayV2 } from '@/lib/v2/defense';
import type { DefenseResultV2, EvalTest } from '@/lib/v2/types';

export const maxDuration = 60;

export async function POST(req: Request) {
  const provider = getProviderInfoV2();
  if (provider.provider === 'none') return NextResponse.json({ error: provider.notes }, { status: 503 });
  try {
    const body = (await req.json()) as {
      tests?: EvalTest[];
      beforeMap?: Record<string, string[]>;
      defense?: DefenseResultV2;
    };
    if (!body?.defense?.hardenedPrompt) {
      return NextResponse.json({ error: 'Missing defense hardenedPrompt.' }, { status: 400 });
    }
    const tests = Array.isArray(body.tests) ? body.tests.slice(0, 80) : [];
    const result = await buildReplayV2({
      provider,
      tests,
      beforeMap: body.beforeMap || {},
      defense: body.defense,
    });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Replay failed.' },
      { status: 500 },
    );
  }
}
