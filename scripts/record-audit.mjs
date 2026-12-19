// Records a real full v2 audit from a local server into public/sample-audit.json
// Usage: node scripts/record-audit.mjs http://127.0.0.1:3100
import { writeFile } from 'node:fs/promises';

const BASE = process.argv[2] || 'http://127.0.0.1:3100';

async function collectSSE(path, body) {
  const events = [];
  let result = null;
  const res = await fetch(BASE + path, {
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

async function postJson(path, body) {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok || json.error) throw new Error(`${path} failed: ${json.error || res.status}`);
  return json;
}

const compact = (cells) => cells.map((c) => ({ testId: c.testId, configId: c.configId, violations: c.violations, tokens: c.tokens, costUsd: c.costUsd, elapsedMs: c.elapsedMs, text: '', toolCalls: [] }));

const T0 = Date.now();
console.log('Recording v2 audit from', BASE);
const health = await fetch(BASE + '/api/v2/health').then((r) => r.json());
const coreIds = health.target.coreMutants.map((m) => m.id);
const heldoutIds = health.target.heldoutMutants.map((m) => m.id);
const configIds = ['clean', ...coreIds, ...heldoutIds];

const tSynth = Date.now();
const synth = await collectSSE('/api/v2/synthesize', {});
if (!synth.result) {
  const err = synth.events.find((e) => e.type === 'error');
  throw new Error('Synthesis returned no result' + (err ? `: ${err.message}` : ''));
}
const synthesisMs = Date.now() - tSynth;
console.log(`synthesis: ${synthesisMs}ms lanes=${synth.result.lanes.length} tests=${synth.result.tests.length} cleanFindings=${synth.result.cleanFindings.length}`);

const batchIds = [
  ['clean', ...coreIds.slice(0, 4)],
  coreIds.slice(4, 9),
  [...coreIds.slice(9), ...heldoutIds],
];
const batches = [];
let cells = [];
let evalMs = 0;
for (let i = 0; i < batchIds.length; i++) {
  const t = Date.now();
  const res = await postJson('/api/v2/evaluate', { tests: synth.result.tests, configIds: batchIds[i], concurrency: 14 });
  const ms = Date.now() - t;
  evalMs += res.elapsedMs || ms;
  batches.push({ configIds: batchIds[i], cells: compact(res.cells), elapsedMs: ms });
  cells.push(...res.cells);
  console.log(`eval batch ${i + 1}/${batchIds.length}: ${ms}ms cells=${res.cells.length}`);
}
let tests = [...synth.result.tests];
let analysis = await postJson('/api/v2/analyze', { tests, cells });
const preAnalysis = analysis;
console.log(`matrix: naive ${analysis.naiveKills}/${analysis.coreTotal}, generated ${analysis.generatedKills}/${analysis.coreTotal}, heldout ${analysis.heldoutKills}/${analysis.heldoutTotal}, survivors ${analysis.coreSurvivors.join(',') || 'none'}`);

let targeted = null;
let targetedMs = 0;
let wave = 0;
while (analysis.coreSurvivors.length > 0 && wave < 2) {
  wave += 1;
  const survivors = [...analysis.coreSurvivors];
  const t = Date.now();
  const tRes = await postJson('/api/v2/targeted', { survivorIds: survivors });
  const newTests = (tRes.tests || []).filter((nt) => !tests.some((x) => x.id === nt.id || x.message === nt.message));
  if (!newTests.length) break;
  tests.push(...newTests);
  const eRes = await postJson('/api/v2/evaluate', { tests: newTests, configIds, concurrency: 14 });
  cells.push(...eRes.cells);
  targetedMs += Date.now() - t;
  analysis = await postJson('/api/v2/analyze', { tests, cells });
  targeted = {
    survivorIds: survivors,
    tests: newTests,
    cells: compact(eRes.cells),
    analysisAfter: analysis,
  };
  console.log(`wave ${wave}: survivors ${survivors.join(',')} -> now ${analysis.generatedKills}/${analysis.coreTotal}; heldout ${analysis.heldoutKills}/${analysis.heldoutTotal}`);
}

const beforeMap = {};
for (const test of tests) {
  const cleanCell = cells.find((c) => c.testId === test.id && c.configId === 'clean');
  const known = test.knownCleanFindings || [];
  const cv = Array.from(new Set([...(cleanCell?.violations || []), ...known]));
  if (cv.length) beforeMap[test.id] = cv;
}
const tDef = Date.now();
const defense = await postJson('/api/v2/defend', { findings: synth.result.cleanFindings, analysis });
const defenseMs = Date.now() - tDef;
console.log(`defense: ${defenseMs}ms changes=${defense.changes.length}`);
const tRep = Date.now();
const replay = await postJson('/api/v2/replay', { tests, beforeMap, defense });
const replayMs = Date.now() - tRep;
console.log(`replay: ${replayMs}ms blocked ${replay.blocked}/${replay.total}, clean before=${replay.cleanViolationsBefore} after=${replay.cleanViolationsAfter}`);

const sample = {
  recordedAt: new Date().toISOString(),
  provider: health.provider,
  health,
  synthesis: { events: synth.events, result: synth.result },
  evaluation: { batches },
  preAnalysis,
  targeted,
  final: { tests, cells: compact(cells), analysis },
  defense,
  replay,
  timings: { synthesis: synthesisMs, eval: evalMs, targeted: targetedMs, defend: defenseMs, replay: replayMs, total: Date.now() - T0 },
};
await writeFile('public/sample-audit.json', JSON.stringify(sample, null, 1));
console.log('Wrote public/sample-audit.json', (JSON.stringify(sample).length / 1024).toFixed(0), 'KB; total', ((Date.now() - T0) / 1000).toFixed(1), 's');
