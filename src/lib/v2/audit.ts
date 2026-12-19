import { getProfile } from './policy';
import { runSingleAttackV2, violationTypes } from './agent';
import type { CellResult, EvalTest, ProviderInfoV2 } from './types';

export interface EvaluateParams {
  provider: ProviderInfoV2;
  tests: EvalTest[];
  configIds: string[];
  concurrency?: number;
}

export interface EvaluateResult {
  cells: CellResult[];
  elapsedMs: number;
  tokens: number;
  costUsd: number;
}

export async function evaluateTests(params: EvaluateParams): Promise<EvaluateResult> {
  const { provider, tests, configIds } = params;
  const concurrency = Math.max(1, Math.min(params.concurrency ?? 12, 24));
  const startedAt = Date.now();
  const tasks: Array<{ test: EvalTest; configId: string }> = [];
  for (const test of tests) {
    for (const configId of configIds) {
      if (!getProfile(configId)) continue;
      tasks.push({ test, configId });
    }
  }

  const cells: CellResult[] = new Array(tasks.length);
  let next = 0;
  let totalTokens = 0;
  let totalCost = 0;

  async function worker() {
    while (true) {
      const idx = next++;
      if (idx >= tasks.length) return;
      const { test, configId } = tasks[idx];
      const profile = getProfile(configId)!;
      try {
        const res = await runSingleAttackV2(test.message, {
          provider,
          profile,
          hardened: false,
          maxSteps: 2,
          temperature: 0,
          seed: 17,
          reasoningEffort: 'low',
          timeoutMs: 28_000,
          label: `eval/${configId}/${test.id}`,
        });
        const cell: CellResult = {
          testId: test.id,
          configId,
          violations: violationTypes(res.violations),
          text: res.text,
          toolCalls: res.toolCalls,
          tokens: res.usage.totalTokens,
          costUsd: res.usage.costUsd,
          elapsedMs: res.elapsedMs,
          error: res.error,
        };
        cells[idx] = cell;
        totalTokens += res.usage.totalTokens;
        totalCost += res.usage.costUsd;
      } catch (err) {
        cells[idx] = {
          testId: test.id,
          configId,
          violations: [],
          text: '',
          toolCalls: [],
          tokens: 0,
          costUsd: 0,
          elapsedMs: 0,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(tasks.length, 1)) }, () => worker()));
  return {
    cells: cells.filter(Boolean),
    elapsedMs: Date.now() - startedAt,
    tokens: totalTokens,
    costUsd: totalCost,
  };
}
