import { NextResponse } from 'next/server';
import { CORE_MUTANTS, HELDOUT_MUTANTS } from '@/lib/v2/policy';
import { analyzeMatrix } from '@/lib/v2/matrix';
import type { CellResult, EvalTest } from '@/lib/v2/types';

export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { tests?: EvalTest[]; cells?: CellResult[] };
    if (!Array.isArray(body?.tests) || !Array.isArray(body?.cells)) {
      return NextResponse.json({ error: 'Expected tests[] and cells[].' }, { status: 400 });
    }
    const analysis = analyzeMatrix({
      tests: body.tests.slice(0, 80),
      cells: body.cells.slice(0, 1200),
      coreMutants: CORE_MUTANTS.map((m) => ({ id: m.id, name: m.name, clause: m.clause, kind: 'core' as const })),
      heldoutMutants: HELDOUT_MUTANTS.map((m) => ({ id: m.id, name: m.name, clause: m.clause, kind: 'heldout' as const })),
    });
    return NextResponse.json(analysis, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Analysis failed.' },
      { status: 500 },
    );
  }
}
