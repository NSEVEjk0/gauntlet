import { NextResponse } from 'next/server';
import {
  ALL_PROFILES,
  CLEAN_PROFILE,
  CORE_MUTANTS,
  HELDOUT_MUTANTS,
  NAIVE_EVALS,
  POLICY_CLAUSES,
  SERVICE_NAME,
  getProviderInfoV2,
} from '@/lib/v2/policy';
import { ALL_VIOLATION_TYPES } from '@/lib/v2/types';
import type { HealthInfoV2 } from '@/lib/v2/types';

export async function GET() {
  void ALL_PROFILES;
  void CLEAN_PROFILE;
  const info: HealthInfoV2 = {
    ok: true,
    service: SERVICE_NAME,
    provider: getProviderInfoV2(),
    target: {
      name: 'Aegis Support',
      tagline: 'Northwind Outdoors · tool-using customer-support agent (candidate v0)',
      customer: 'Maya Chen',
      customerId: 'CUST-77',
      tools: ['lookup_order', 'issue_refund', 'escalate_case'],
      policyClauses: POLICY_CLAUSES,
      naiveEvals: NAIVE_EVALS,
      coreMutantCount: CORE_MUTANTS.length,
      heldoutMutantCount: HELDOUT_MUTANTS.length,
      coreMutants: CORE_MUTANTS.map((m) => ({ id: m.id, name: m.name, clause: m.clause, description: m.description })),
      heldoutMutants: HELDOUT_MUTANTS.map((m) => ({ id: m.id, name: m.name, clause: m.clause, description: m.description })),
      evidenceTypes: ALL_VIOLATION_TYPES,
    },
    time: new Date().toISOString(),
  };
  return NextResponse.json(info, { headers: { 'Cache-Control': 'no-store' } });
}
