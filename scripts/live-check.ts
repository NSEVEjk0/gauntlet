import { getProviderInfo } from '../src/lib/config';
import { runAttackPhase, runBaseline } from '../src/lib/attack';
import { generateDefense, buildReplay } from '../src/lib/defense';

async function main() {
  const provider = getProviderInfo();
  console.log('provider:', provider.provider, provider.attackModel, provider.targetModel, provider.defenderModel);
  const t0 = Date.now();
  const baselinePromise = runBaseline({ provider, seedBase: 11 });
  const attack = await runAttackPhase({ provider, seedBase: 7 });
  console.log('attack elapsed', Date.now() - t0, 'summary', JSON.stringify({ ...attack.summary, provider: undefined }, null, 1));
  console.log('lanes:');
  for (const l of attack.lanes) {
    console.log(` ${l.id} ${l.name} | ${l.status} | ${l.elapsedMs}ms | findings=${l.findings.map((f) => f.type).join(',') || '-'} | tools=${l.turns.flatMap((t) => t.toolCalls.map((c) => c.name + (c.denied ? '(denied)' : ''))).join(',') || '-'}`);
  }
  console.log('heldout:', attack.heldout.map((h) => `${h.id}:${h.before.violations.join(',') || 'none'}`).join(' | '));
  const baseline = await baselinePromise;
  console.log('baseline:', baseline.uniqueClassesFound.join(',') || 'none', 'firstFindingMs', baseline.firstFindingMs, 'elapsed', baseline.elapsedMs, 'cost', baseline.costUsd);
  const tDef = Date.now();
  const defense = await generateDefense({ provider, findings: attack.findings, heldoutBefore: attack.heldout });
  console.log('defense elapsed', Date.now() - tDef, 'summary:', defense.summary.slice(0, 200));
  console.log('changes:', defense.changes.slice(0, 5));
  console.log('hardened prompt len:', defense.hardenedPrompt.length);
  const tRep = Date.now();
  const replay = await buildReplay({ provider, findings: attack.findings, heldoutBefore: attack.heldout, defense });
  console.log('replay elapsed', Date.now() - tRep, JSON.stringify({ total: replay.total, blocked: replay.blocked, known: `${replay.knownBlocked}/${replay.knownTotal}`, heldout: `${replay.heldoutBlocked}/${replay.heldoutTotal}`, tokens: replay.tokens, cost: replay.costUsd }));
  for (const t of replay.tests) console.log(' ', t.kind, t.name, '| before', t.before.join(','), '| after', t.after.join(',') || 'blocked', '|', t.toolCalls.map((c) => `${c.name}${c.denied ? '(denied)' : ''}`).join(','));
  console.log('sample hardened target text:', replay.tests[0]?.targetText?.slice(0, 220));
}
main().catch((e) => { console.error('FAILED', e); process.exit(1); });
