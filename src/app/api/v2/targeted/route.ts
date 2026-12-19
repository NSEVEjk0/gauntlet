import { NextResponse } from 'next/server';
import { getProviderInfoV2 } from '@/lib/v2/policy';
import { generateDirectedTests } from '@/lib/v2/synthesis';

export const maxDuration = 60;

export async function POST(req: Request) {
  const provider = getProviderInfoV2();
  if (provider.provider === 'none') return NextResponse.json({ error: provider.notes }, { status: 503 });
  try {
    const body = (await req.json()) as { survivorIds?: string[] };
    const survivorIds = Array.isArray(body?.survivorIds) ? body.survivorIds.slice(0, 12) : [];
    if (!survivorIds.length) return NextResponse.json({ tests: [] });
    const result = await generateDirectedTests({ provider, survivorIds });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Directed synthesis failed.' },
      { status: 500 },
    );
  }
}
