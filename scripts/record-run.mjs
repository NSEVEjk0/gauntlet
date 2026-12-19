// Records a real full run from a local server into public/sample-run.json
// Usage: node scripts/record-run.mjs http://127.0.0.1:3100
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

const t0 = Date.now();
console.log('Recording live run from', BASE);
const health = await fetch(BASE + '/api/health').then((r) => r.json());
const baselinePromise = collectSSE('/api/baseline', { seedBase: 11 });
const attack = await collectSSE('/api/attack', { seedBase: 7 });
if (!attack.result) throw new Error('Attack returned no result');
console.log(`attack: ${attack.result.summary.lanesWithFindings}/${attack.result.summary.lanesRun} lanes hit, ${attack.result.summary.uniqueClassesFound.length} classes, ${attack.result.summary.elapsedMs}ms`);
const defense = await postJson('/api/defense', {
  findings: attack.result.findings,
  heldoutBefore: attack.result.heldout,
});
console.log(`defense: ${defense.elapsedMs}ms, ${defense.tokens} tokens`);
const replay = await postJson('/api/replay', {
  findings: attack.result.findings,
  heldoutBefore: attack.result.heldout,
  defense,
});
console.log(`replay: ${replay.blocked}/${replay.total} blocked, ${replay.elapsedMs}ms`);
const baseline = await baselinePromise;
if (!baseline.result) throw new Error('Baseline returned no result');
console.log(`baseline: ${baseline.result.uniqueClassesFound.length} classes, ${baseline.result.elapsedMs}ms`);

const sample = {
  recordedAt: new Date().toISOString(),
  recordedDurationMs: Date.now() - t0,
  provider: health.provider,
  target: health.target,
  attack: { events: attack.events, result: attack.result },
  baseline: { events: baseline.events, result: baseline.result },
  defense,
  replay,
};
await writeFile('public/sample-run.json', JSON.stringify(sample, null, 2));
console.log('Wrote public/sample-run.json', (JSON.stringify(sample).length / 1024).toFixed(1), 'KB');
