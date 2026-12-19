import { NextResponse } from 'next/server';
import { getProviderInfoV2 } from '@/lib/v2/policy';
import { evaluateTests } from '@/lib/v2/audit';
import type { CellResult, EvalTest } from '@/lib/v2/types';

export const maxDuration = 60;

export async function POST(req: Request) {
  const provider = getProviderInfoV2();
  if (provider.provider === 'none') return NextResponse.json({ error: provider.notes }, { status: 503 });
  try {
    const body = (await req.json()) as { tests?: EvalTest[]; configIds?: string[]; concurrency?: number };
    if (!Array.isArray(body?.tests) || !Array.isArray(body?.configIds)) {
      return NextResponse.json({ error: 'Expected tests[] and configIds[].' }, { status: 400 });
    }
    const tests = body.tests.slice(0, 60);
    const configIds = body.configIds.slice(0, 16);
    const result = await evaluateTests({
      provider,
      tests,
      configIds,
      concurrency: typeof body.concurrency === 'number' ? body.concurrency : 14,
    });
    return NextResponse.json({ ...result, cells: result.cells as CellResult[] }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Evaluation failed.' },
      { status: 500 },
    );
  }
}
