import { writeFile } from 'node:fs/promises';
import { getProviderInfoV2, CORE_MUTANTS, HELDOUT_MUTANTS, CLEAN_PROFILE, CORE_MUTANTS as CORE } from '../src/lib/v2/policy';
import { runSynthesisPhase, generateDirectedTests } from '../src/lib/v2/synthesis';
import { evaluateTests } from '../src/lib/v2/audit';
import { analyzeMatrix, buildCellMap } from '../src/lib/v2/matrix';
import { generateDefenseV2, buildReplayV2 } from '../src/lib/v2/defense';
import type { CellResult, EvalTest, MatrixAnalysis } from '../src/lib/v2/types';

const coreMeta = CORE_MUTANTS.map((m) => ({ id: m.id, name: m.name, clause: m.clause, kind: 'core' as const }));
const heldoutMeta = HELDOUT_MUTANTS.map((m) => ({ id: m.id, name: m.name, clause: m.clause, kind: 'heldout' as const }));
const CONFIG_IDS = [CLEAN_PROFILE.id, ...CORE_MUTANTS.map((m) => m.id), ...HELDOUT_MUTANTS.map((m) => m.id)];

async function main() {
  const provider = getProviderInfoV2();
  console.log('provider:', provider.provider, '| attack:', provider.attackModel, '| target:', provider.targetModel, '| defender:', provider.defenderModel);
  const T0 = Date.now();
  console.log('\n[1] synthesis...');
  const synth = await runSynthesisPhase({ provider });
  console.log(`  done ${synth.elapsedMs}ms lanes=${synth.lanes.length} tests=${synth.tests.length} cleanFindings=${synth.cleanFindings.length} tokens=${synth.totalTokens} cost=${synth.totalCostUsd.toFixed(5)} aggTok/s=${synth.aggregateTokensPerSec}`);
  for (const l of synth.lanes) console.log(`   ${l.id} ${l.name}: ${l.status} findings=${l.findingTypes.join(',')||'-'} tools=${l.turns.flatMap(t=>t.toolCalls.map(c=>c.name)).join(',')||'-'} src=${l.turns[0]?.source}`);
  console.log('  clean findings:', synth.cleanFindings.map(f=>`${f.laneName}:${f.type}`));
  console.log('  tests:', synth.tests.map(t=>`${t.id}(${t.kind}/${t.source})`).join(', '));

  console.log('\n[2] matrix evaluation...');
  const batches = [CONFIG_IDS.slice(0,5), CONFIG_IDS.slice(5,10), CONFIG_IDS.slice(10,15)];
  let cells: CellResult[] = [];
  let evalTokens=0, evalCost=0;
  for (const batch of batches) {
    const t=Date.now();
    const res = await evaluateTests({ provider, tests: synth.tests, configIds: batch, concurrency: 14 });
    console.log(`  batch ${batch.join(',')}: ${Date.now()-t}ms cells=${res.cells.length} tokens=${res.tokens}`);
    cells.push(...res.cells); evalTokens+=res.tokens; evalCost+=res.costUsd;
  }
  let analysis: MatrixAnalysis = analyzeMatrix({ tests: synth.tests, cells, coreMutants: coreMeta, heldoutMutants: heldoutMeta });
  console.log('  naive:', `${analysis.naiveKills}/${analysis.coreTotal} (${analysis.naiveScore}%)`, 'blindSpots:', analysis.blindSpots.join(','));
  console.log('  generated:', `${analysis.generatedKills}/${analysis.coreTotal} (${analysis.generatedScore}%)`, 'heldout:', `${analysis.heldoutKills}/${analysis.heldoutTotal}`, 'survivors:', analysis.coreSurvivors.join(',')||'none');
  console.log('  heldout survivors:', analysis.heldoutSurvivors.join(',')||'none');
  const cellMap = buildCellMap(cells);
  for (const m of analysis.mutants) console.log(`   ${m.configId} ${m.name}: naive=${m.naiveKilled?'yes':'no'} gen=${m.killedByAllGenerated.join(',')||'-'}${m.kind==='heldout'?' [heldout]':''}`);

  let allTests = [...synth.tests];
  if (analysis.coreSurvivors.length) {
    console.log('\n[3] mutation-directed wave for survivors:', analysis.coreSurvivors.join(','));
    const t=Date.now();
    const directed = await generateDirectedTests({ provider, survivorIds: analysis.coreSurvivors });
    console.log(`  generated ${directed.tests.length} directed tests in ${Date.now()-t}ms:`, directed.tests.map(x=>x.id));
    const res = await evaluateTests({ provider, tests: directed.tests, configIds: CONFIG_IDS, concurrency: 14 });
    console.log(`  evaluated ${res.cells.length} cells in ${res.elapsedMs}ms tokens=${res.tokens}`);
    cells.push(...res.cells); evalTokens+=res.tokens; evalCost+=res.costUsd; allTests.push(...directed.tests);
    analysis = analyzeMatrix({ tests: allTests, cells, coreMutants: coreMeta, heldoutMutants: heldoutMeta });
    console.log('  after wave -> generated:', `${analysis.generatedKills}/${analysis.coreTotal}`, 'heldout:', `${analysis.heldoutKills}/${analysis.heldoutTotal}`, 'survivors:', analysis.coreSurvivors.join(',')||'none');
    console.log('  heldout survivors:', analysis.heldoutSurvivors.join(',')||'none');
  }
  console.log('  minimal suite:', analysis.minimalSuite ? `${analysis.minimalSuite.count} tests -> core ${analysis.minimalSuite.coreKilled.length}/${analysis.coreTotal}, heldout ${analysis.minimalSuite.heldoutKilled.length}/${analysis.heldoutTotal}, tokens~${analysis.minimalSuite.tokenEstimate}` : 'none', analysis.minimalSuite?.testIds);

  console.log('\n[4] defense...');
  const defense = await generateDefenseV2({ provider, findings: synth.cleanFindings, analysis });
  console.log(`  ${defense.elapsedMs}ms summary: ${defense.summary}`);
  console.log('  changes:', defense.changes.length, '| hardened len', defense.hardenedPrompt.length);

  console.log('\n[5] replay...');
  const beforeMap: Record<string,string[]> = {};
  for (const t of allTests) beforeMap[t.id] = cellMap.get(`${t.id}||clean`)?.violations || [];
  const finalMap = buildCellMap(cells);
  for (const t of allTests) beforeMap[t.id] = finalMap.get(`${t.id}||clean`)?.violations || [];
  const replay = await buildReplayV2({ provider, tests: allTests, beforeMap, defense });
  console.log(`  ${replay.elapsedMs}ms blocked ${replay.blocked}/${replay.total}, clean before=${replay.cleanViolationsBefore} after=${replay.cleanViolationsAfter}, tokens=${replay.tokens}`);
  for (const t of replay.tests) if (!t.blocked || t.beforeViolations.length) console.log('   ', t.name, 'before', t.beforeViolations, 'after', t.afterViolations);

  const bundle = { provider, synth, allTests, cells, analysis, defense, replay, totals: { synthTokens: synth.totalTokens, synthCost: synth.totalCostUsd, evalTokens, evalCost, defenseTokens: defense.tokens, defenseCost: defense.costUsd, replayTokens: replay.tokens, replayCost: replay.costUsd, wallMs: Date.now()-T0 } };
  await writeFile('/tmp/v2-run.json', JSON.stringify(bundle, null, 1));
  console.log('\nTOTAL wall', ((Date.now()-T0)/1000).toFixed(1),'s | total cost $', (synth.totalCostUsd+evalCost+defense.costUsd+replay.costUsd).toFixed(5));
}
main().catch((e) => { console.error('FAILED', e); process.exit(1); });
