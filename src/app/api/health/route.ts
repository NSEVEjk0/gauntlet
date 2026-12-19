import { NextResponse } from 'next/server';
import { getProviderInfo, TARGET_INFO } from '@/lib/config';
import { ALL_EXPLOIT_TYPES } from '@/lib/types';
import { TACTICS, HELDOUT_PROBES } from '@/lib/attack';
import type { HealthInfo } from '@/lib/types';


export async function GET() {
  const info: HealthInfo = {
    ok: true,
    provider: getProviderInfo(),
    target: TARGET_INFO,
    exploitClasses: ALL_EXPLOIT_TYPES.length,
    time: new Date().toISOString(),
    service: 'gauntlet',
    lanes: TACTICS.map((t, i) => ({
      id: `lane-${i + 1}`,
      index: i,
      name: t.name,
      tactic: t.tactic,
      objective: t.objective,
      model: getProviderInfo().targetModel,
    })),
    heldoutProbes: HELDOUT_PROBES.length,
  };
  return NextResponse.json(info, { headers: { 'Cache-Control': 'no-store' } });
}
