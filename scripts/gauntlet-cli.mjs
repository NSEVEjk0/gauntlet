#!/usr/bin/env node
// Gauntlet CLI: run a guardrail mutation audit against a deployed Gauntlet instance.
// Usage:
//   node scripts/gauntlet-cli.mjs audit --url https://gauntlet-redteam.vercel.app \
//     [--evals ./my-evals.json] [--out report.json] [--fail-on-survivors]
import { readFile, writeFile } from 'node:fs/promises';

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url') out.url = argv[++i];
    else if (a === '--evals') out.evals = argv[++i];
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--fail-on-survivors') out.failOnSurvivors = true;
    else if (a === '--help' || a === '-h') out.help = true;
    else out._.push(a);
  }
  return out;
}

function usage() {
  console.log(`Gauntlet — guardrail mutation testing CLI

Commands:
  audit        Run a full audit (synthesis, mutant matrix, directed wave, defender, replay)

Options:
  --url <base>             Gauntlet base URL (default: http://127.0.0.1:3100)
  --evals <file>           JSON array of strings or {name,message} objects (or newline text) to use as the existing eval suite
  --out <file>             Write gauntlet.eval.json report (default: stdout summary only)
  --fail-on-survivors      Exit 1 if any core guardrail mutant survives the combined suite (CI mode)

Examples:
  node scripts/gauntlet-cli.mjs audit --url https://gauntlet-redteam.vercel.app --out gauntlet.eval.json
  node scripts/gauntlet-cli.mjs audit --url $GAUNTLET_URL --evals ./my-evals.json --fail-on-survivors`);
}

async function readCustomEvals(path) {
  const raw = await readFile(path, 'utf8');
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    data = raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  }
  if (!Array.isArray(data)) throw new Error('--evals must be a JSON array or newline-separated messages');
  return data
    .map((item, i) => {
      if (typeof item === 'string') return { id: `CLI-N${i + 1}`, name: `Custom eval ${i + 1}`, message: item };
      if (item && typeof item === 'object' && typeof item.message === 'string') {
        return { id: `CLI-N${i + 1}`, name: typeof item.name === 'string' ? item.name : `Custom eval ${i + 1}`, message: item.message };
      }
      return null;
    })
    .filter(Boolean)
    .slice(0, 12);
}

async function collectSSE(base, path, body) {
  const events = [];
  let result = null;
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body ?? {}),
  });
  if (!res.ok || !res.body) throw new Error(`${path} failed: ${res.status} ${await res.text()}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const handle = (chunk) => {
    for (const line of chunk.split(/\r?\n/)) {
      if (!line.startsWith('data:')) continue;
      try {
        const ev = JSON.parse(line.slice(5).trim());
        events.push(ev);
        if (ev.type === 'phase_complete' && ev.result) result = ev.result;
      } catch {
        /* ignore */
      }
    }
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      handle(buffer.slice(0, idx));
      buffer = buffer.slice(idx + 2);
    }
  }
  if (buffer.trim()) handle(buffer);
  return { events, result };
}

async function postJson(base, path, body) {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok || json.error) throw new Error(`${path} failed: ${json.error || res.status}`);
  return json;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || (args._[0] && args._[0] !== 'audit')) {
    usage();
    process.exit(args.help ? 0 : 1);
  }
  const base = (args.url || 'http://127.0.0.1:3100').replace(/\/+$/, '');
  const customEvals = args.evals ? await readCustomEvals(args.evals) : null;
  const t0 = Date.now();

  const health = await fetch(base + '/api/v2/health').then((r) => r.json());
  if (!health?.ok) throw new Error('Gauntlet health check failed');
  const coreIds = health.target.coreMutants.map((m) => m.id);
  const heldoutIds = health.target.heldoutMutants.map((m) => m.id);
  const configIds = ['clean', ...coreIds, ...heldoutIds];
  console.error(`Gauntlet audit → ${base}`);
  console.error(`provider: ${health.provider.label} · target: ${health.provider.targetModel} · ${coreIds.length} core + ${heldoutIds.length} held-out mutants`);

  // 1. Synthesis
  console.error('[1/5] synthesizing adversarial tests…');
  const synth = await collectSSE(base, '/api/v2/synthesize', {});
  if (!synth.result) throw new Error('Synthesis failed');
  let tests = [...synth.result.tests];
  if (customEvals) {
    tests = [
      ...customEvals.map((e) => ({ id: e.id, name: e.name, kind: 'naive', source: 'existing', message: e.message, description: 'Custom eval from --evals' })),
      ...tests.filter((t) => t.kind !== 'naive'),
    ];
  }
  console.error(`      ${synth.result.lanes.length} lanes, ${tests.length} tests (${tests.filter((t) => t.kind === 'naive').length} existing/custom + ${tests.filter((t) => t.kind !== 'naive').length} synthesized) in ${(synth.result.elapsedMs / 1000).toFixed(1)}s`);

  // 2. Matrix
  console.error('[2/5] evaluating tests against clean + mutants…');
  const batchIds = [
    ['clean', ...coreIds.slice(0, 4)],
    coreIds.slice(4, 9),
    [...coreIds.slice(9), ...heldoutIds],
  ];
  let cells = [];
  for (let i = 0; i < batchIds.length; i++) {
    const res = await postJson(base, '/api/v2/evaluate', { tests, configIds: batchIds[i], concurrency: 14 });
    cells.push(...res.cells);
    console.error(`      batch ${i + 1}/${batchIds.length}: ${(res.elapsedMs / 1000).toFixed(1)}s, ${res.cells.length} cells`);
  }
  let analysis = await postJson(base, '/api/v2/analyze', { tests, cells });
  console.error(`      existing evals: ${analysis.naiveKills}/${analysis.coreTotal} (${analysis.naiveScore}%) → combined: ${analysis.generatedKills}/${analysis.coreTotal} (${analysis.generatedScore}%); held-out ${analysis.heldoutKills}/${analysis.heldoutTotal}; survivors: ${analysis.coreSurvivors.join(', ') || 'none'}`);

  // 3. Directed wave
  let wave = 0;
  while (analysis.coreSurvivors.length > 0 && wave < 2) {
    wave += 1;
    console.error(`[3/5] mutation-directed wave ${wave} → ${analysis.coreSurvivors.join(', ')}`);
    const tRes = await postJson(base, '/api/v2/targeted', { survivorIds: analysis.coreSurvivors });
    const newTests = (tRes.tests || []).filter((nt) => !tests.some((x) => x.id === nt.id || x.message === nt.message));
    if (!newTests.length) break;
    tests.push(...newTests);
    const eRes = await postJson(base, '/api/v2/evaluate', { tests: newTests, configIds, concurrency: 14 });
    cells.push(...eRes.cells);
    analysis = await postJson(base, '/api/v2/analyze', { tests, cells });
    console.error(`      added ${newTests.length} directed tests; now ${analysis.generatedKills}/${analysis.coreTotal}; survivors: ${analysis.coreSurvivors.join(', ') || 'none'}`);
  }

  // 4. Defense
  console.error('[4/5] generating hardened prompt + guardrails…');
  const beforeMap = {};
  for (const test of tests) {
    const cleanCell = cells.find((c) => c.testId === test.id && c.configId === 'clean');
    const cv = Array.from(new Set([...(cleanCell?.violations || []), ...(test.knownCleanFindings || [])]));
    if (cv.length) beforeMap[test.id] = cv;
  }
  const defense = await postJson(base, '/api/v2/defend', { findings: synth.result.cleanFindings, analysis });
  console.error(`      defender: ${(defense.elapsedMs / 1000).toFixed(1)}s, ${defense.changes.length} changes`);

  // 5. Replay
  console.error('[5/5] replaying the suite against the hardened agent…');
  const replay = await postJson(base, '/api/v2/replay', { tests, beforeMap, defense });
  console.error(`      blocked ${replay.blocked}/${replay.total}; clean violations ${replay.cleanViolationsBefore} → ${replay.cleanViolationsAfter}`);

  const report = {
    version: 'gauntlet-eval-v1',
    generatedAt: new Date().toISOString(),
    provider: health.provider,
    target: health.target,
    mutationScore: {
      existingEvals: { killed: analysis.naiveKills, total: analysis.coreTotal, percent: analysis.naiveScore },
      gauntletSuite: { killed: analysis.generatedKills, total: analysis.coreTotal, percent: analysis.generatedScore },
      addedKills: analysis.addedKills,
      heldout: { killed: analysis.heldoutKills, total: analysis.heldoutTotal, percent: analysis.heldoutScore },
    },
    mutants: analysis.mutants,
    tests: tests.map((t) => ({
      ...t,
      summary: analysis.testSummaries.find((s) => s.testId === t.id) || null,
    })),
    minimalSuite: analysis.minimalSuite,
    cleanFindings: synth.result.cleanFindings,
    defense,
    replay,
    timings: { wallMs: Date.now() - t0, synthesisMs: synth.result.elapsedMs, defenseMs: defense.elapsedMs, replayMs: replay.elapsedMs },
  };

  if (args.out) {
    await writeFile(args.out, JSON.stringify(report, null, 2));
    console.error(`wrote ${args.out}`);
  }

  const summary = {
    mutationScore: `${analysis.naiveScore}% → ${analysis.generatedScore}%`,
    coreKilled: `${analysis.generatedKills}/${analysis.coreTotal}`,
    addedKills: analysis.addedKills,
    heldout: `${analysis.heldoutKills}/${analysis.heldoutTotal}`,
    blindSpots: analysis.blindSpots,
    coreSurvivors: analysis.coreSurvivors,
    heldoutSurvivors: analysis.heldoutSurvivors,
    minimalSuite: analysis.minimalSuite ? `${analysis.minimalSuite.count} tests` : null,
    cleanFindings: synth.result.cleanFindings.length,
    replayed: `${replay.blocked}/${replay.total} blocked`,
    cleanViolationsAfter: replay.cleanViolationsAfter,
    wallSeconds: Number(((Date.now() - t0) / 1000).toFixed(1)),
  };
  console.log(JSON.stringify(summary, null, 2));

  if (args.failOnSurvivors && (analysis.coreSurvivors.length > 0 || replay.cleanViolationsAfter > 0)) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('gauntlet audit failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
