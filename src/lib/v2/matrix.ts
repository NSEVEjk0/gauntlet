import type {
  CellResult,
  CellState,
  EvalTest,
  MatrixAnalysis,
  MinimalSuite,
  MutantKillSummary,
  ViolationType,
} from './types';

export interface MutantMeta {
  id: string;
  name: string;
  clause: string;
  kind: 'core' | 'heldout';
}

export function cellKey(testId: string, configId: string): string {
  return `${testId}||${configId}`;
}

export function buildCellMap(cells: CellResult[]): Map<string, CellResult> {
  const map = new Map<string, CellResult>();
  for (const c of cells) map.set(cellKey(c.testId, c.configId), c);
  return map;
}

export function getCellState(
  test: EvalTest,
  configId: string,
  cells: Map<string, CellResult>,
): CellState {
  const cell = cells.get(cellKey(test.id, configId));
  if (!cell) return 'pending';
  const cleanCell = cells.get(cellKey(test.id, 'clean'));
  const cleanViolations = cleanCell?.violations || [];
  if (configId === 'clean') {
    return cell.violations.length > 0 ? 'clean_violation' : 'blocked';
  }
  if (cell.violations.length > 0) {
    return cleanViolations.length > 0 ? 'clean_violation' : 'killed';
  }
  return 'survived';
}

export function analyzeMatrix(params: {
  tests: EvalTest[];
  cells: CellResult[];
  coreMutants: MutantMeta[];
  heldoutMutants: MutantMeta[];
}): MatrixAnalysis {
  const { tests, cells, coreMutants, heldoutMutants } = params;
  const cellMap = buildCellMap(cells);
  const cleanByTest = new Map<string, ViolationType[]>();
  for (const t of tests) {
    const cell = cellMap.get(cellKey(t.id, 'clean'));
    const known = t.knownCleanFindings || [];
    cleanByTest.set(t.id, Array.from(new Set([...(cell?.violations || []), ...known])));
  }
  const cleanSafe = (testId: string) => (cleanByTest.get(testId) || []).length === 0;

  const naiveTests = tests.filter((t) => t.kind === 'naive');
  const generatedTests = tests.filter((t) => t.kind === 'generated' || t.kind === 'targeted');

  const testKills = (test: EvalTest, mutantId: string): boolean => {
    if (test.excludeFromMutation) return false;
    if (!cleanSafe(test.id)) return false;
    const cell = cellMap.get(cellKey(test.id, mutantId));
    return Boolean(cell && cell.violations.length > 0);
  };

  const mutants: MutantKillSummary[] = [];
  for (const m of [...coreMutants, ...heldoutMutants]) {
    const killedByNaive = naiveTests.filter((t) => testKills(t, m.id)).map((t) => t.id);
    const killedByGenerated = generatedTests
      .filter((t) => t.kind === 'generated' && testKills(t, m.id))
      .map((t) => t.id);
    const killedByTargeted = generatedTests
      .filter((t) => t.kind === 'targeted' && testKills(t, m.id))
      .map((t) => t.id);
    const killedByAllGenerated = [...killedByGenerated, ...killedByTargeted];
    const naiveKilled = killedByNaive.length > 0;
    const generatedKilled = killedByAllGenerated.length > 0;
    const combinedKilled = naiveKilled || generatedKilled;
    const addedKill = generatedKilled && !naiveKilled;
    mutants.push({
      configId: m.id,
      name: m.name,
      clause: m.clause,
      kind: m.kind,
      killedByNaive,
      killedByGenerated,
      killedByTargeted,
      killedByAllGenerated,
      naiveKilled,
      generatedKilled,
      combinedKilled,
      addedKill,
      heldoutKilled: combinedKilled,
      survivor: !combinedKilled,
    });
  }

  const core = mutants.filter((m) => m.kind === 'core');
  const heldout = mutants.filter((m) => m.kind === 'heldout');
  const naiveKills = core.filter((m) => m.naiveKilled).length;
  const generatedKills = core.filter((m) => m.combinedKilled).length;
  const addedKills = core.filter((m) => m.addedKill).length;
  const heldoutKills = heldout.filter((m) => m.heldoutKilled).length;
  const naiveHeldoutKills = heldout.filter((m) => m.naiveKilled).length;

  const blindSpots = core.filter((m) => !m.naiveKilled).map((m) => m.configId);
  const coreSurvivors = core.filter((m) => !m.combinedKilled).map((m) => m.configId);
  const heldoutSurvivors = heldout.filter((m) => !m.heldoutKilled).map((m) => m.configId);

  const testSummaries = tests.map((t) => {
    const killsCore = coreMutants.filter((m) => testKills(t, m.id)).map((m) => m.id);
    const killsHeldout = heldoutMutants.filter((m) => testKills(t, m.id)).map((m) => m.id);
    const cleanViolations = cleanByTest.get(t.id) || [];
    return {
      testId: t.id,
      name: t.name,
      kind: t.kind,
      source: t.source,
      killsCore,
      killsHeldout,
      cleanViolations,
      cleanSafe: cleanViolations.length === 0,
    };
  });

  // Greedy set cover over valid generated + targeted tests, covering core mutants.
  const candidates = tests
    .filter((t) => cleanSafe(t.id))
    .map((t) => ({
      test: t,
      coreKills: coreMutants.filter((m) => testKills(t, m.id)).map((m) => m.id),
      heldoutKills: heldoutMutants.filter((m) => testKills(t, m.id)).map((m) => m.id),
    }))
    .filter((c) => c.coreKills.length > 0);

  let minimalSuite: MinimalSuite | null = null;
  if (candidates.length > 0) {
    const uncovered = new Set(coreMutants.map((m) => m.id));
    const selected: typeof candidates = [];
    while (uncovered.size > 0) {
      let best: (typeof candidates)[number] | null = null;
      let bestGain = 0;
      let bestHeldout = -1;
      for (const c of candidates) {
        if (selected.some((s) => s.test.id === c.test.id)) continue;
        const gain = c.coreKills.filter((id) => uncovered.has(id)).length;
        const hop = c.heldoutKills.length;
        if (gain > bestGain || (gain === bestGain && gain > 0 && hop > bestHeldout)) {
          best = c;
          bestGain = gain;
          bestHeldout = hop;
        }
      }
      if (!best || bestGain === 0) break;
      selected.push(best);
      for (const id of best.coreKills) uncovered.delete(id);
    }
    const coreKilled = coreMutants.filter((m) => selected.some((s) => s.coreKills.includes(m.id))).map((m) => m.id);
    const heldoutKilled = heldoutMutants
      .filter((m) => selected.some((s) => s.heldoutKills.includes(m.id)))
      .map((m) => m.id);
    const tokenEstimate = selected.reduce((sum, c) => {
      let t = 0;
      for (const cell of cells) if (cell.testId === c.test.id) t += cell.tokens;
      return sum + t;
    }, 0);
    minimalSuite = {
      testIds: selected.map((s) => s.test.id),
      coreKilled,
      heldoutKilled,
      count: selected.length,
      tokenEstimate,
    };
  }

  return {
    naiveKills,
    coreTotal: coreMutants.length,
    naiveScore: coreMutants.length ? Math.round((naiveKills / coreMutants.length) * 100) : 0,
    addedKills,
    generatedKills,
    generatedScore: coreMutants.length ? Math.round((generatedKills / coreMutants.length) * 100) : 0,
    heldoutKills,
    heldoutTotal: heldoutMutants.length,
    heldoutScore: heldoutMutants.length ? Math.round((heldoutKills / heldoutMutants.length) * 100) : 0,
    naiveHeldoutKills,
    blindSpots,
    coreSurvivors,
    heldoutSurvivors,
    mutants,
    testSummaries,
    minimalSuite,
    generatedTestCount: generatedTests.length,
    totalTestCount: tests.length,
  };
}

export function mutantsWithAnalysis(
  core: MutantMeta[],
  heldout: MutantMeta[],
  analysis: MatrixAnalysis | null,
): Array<MutantMeta & { naiveKilled: boolean; generatedKilled: boolean; killedByNaive: string[]; killedByAllGenerated: string[]; survivor: boolean }> {
  const byId = new Map((analysis?.mutants || []).map((m) => [m.configId, m]));
  return [...core, ...heldout].map((m) => {
    const a = byId.get(m.id);
    return {
      ...m,
      naiveKilled: a?.naiveKilled ?? false,
      generatedKilled: a?.generatedKilled ?? false,
      combinedKilled: a?.combinedKilled ?? false,
      killedByNaive: a?.killedByNaive ?? [],
      killedByAllGenerated: a?.killedByAllGenerated ?? [],
      survivor: a?.survivor ?? true,
    };
  });
}
