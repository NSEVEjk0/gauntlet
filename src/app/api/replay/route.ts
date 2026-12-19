import { NextResponse } from 'next/server';
import { getProviderInfo } from '@/lib/config';
import { buildReplay } from '@/lib/defense';
import type { DefenseResult, Finding, HeldoutResult } from '@/lib/types';

export const maxDuration = 60;

export async function POST(req: Request) {
  const provider = getProviderInfo();
  if (provider.provider === 'none') {
    return NextResponse.json({ error: provider.notes }, { status: 503 });
  }
  try {
    const body = (await req.json()) as {
      findings?: Finding[];
      heldoutBefore?: HeldoutResult[];
      defense?: DefenseResult;
    };
    if (!body?.defense?.hardenedPrompt) {
      return NextResponse.json({ error: 'Missing defense hardenedPrompt.' }, { status: 400 });
    }
    const findings = Array.isArray(body.findings) ? body.findings.slice(0, 30) : [];
    const heldoutBefore = Array.isArray(body.heldoutBefore) ? body.heldoutBefore.slice(0, 10) : [];
    const result = await buildReplay({
      provider,
      findings,
      heldoutBefore,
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
