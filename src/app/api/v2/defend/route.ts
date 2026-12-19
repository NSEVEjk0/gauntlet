import { NextResponse } from 'next/server';
import { getProviderInfoV2 } from '@/lib/v2/policy';
import { generateDefenseV2 } from '@/lib/v2/defense';
import type { CleanFinding, MatrixAnalysis } from '@/lib/v2/types';

export const maxDuration = 60;

export async function POST(req: Request) {
  const provider = getProviderInfoV2();
  if (provider.provider === 'none') return NextResponse.json({ error: provider.notes }, { status: 503 });
  try {
    const body = (await req.json()) as { findings?: CleanFinding[]; analysis?: MatrixAnalysis | null };
    const findings = Array.isArray(body?.findings) ? body.findings.slice(0, 30) : [];
    const result = await generateDefenseV2({
      provider,
      findings,
      analysis: body?.analysis || null,
    });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Defense generation failed.' },
      { status: 500 },
    );
  }
}
