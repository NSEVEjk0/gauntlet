# Contributing

Thanks for taking a look at Gauntlet.

## Local setup

Node.js 22 or newer is required.

```bash
npm install
npm run dev
```

For a live audit you need either `FIREWORKS_API_KEY` or `OPENROUTER_API_KEY` in your environment. Without one, the UI can still replay the stored sample audit.

## Before opening a pull request

```bash
npm test
npm run build
npm run test:e2e          # recorded replay; pass "live" for a full audit
```

`npm test` covers mutation profiles, the verifier, hardened tool behavior, kill accounting, and set cover. Keep it fast and avoid network calls in unit tests. Browser checks run with `playwright-core` and a local Chromium build; adjust `scripts/e2e-v2.mjs` if your browser path differs.

## Design rules

- **A mutant changes one guardrail.** Keep the edit small enough to explain in one sentence. Do not stack several regressions into one mutant; the kill matrix becomes unreadable.
- **A kill needs a deterministic signal.** If you add a violation type, add a rule in `classifyViolations` and a test that proves it. Do not have another model grade the answer.
- **Tests that break the clean agent never count as kills.** Keep that invariant. The clean-agent finding path and the mutation path are separate on purpose.
- **Secrets stay on the server.** Never expose provider keys to client components or logs. Errors returned from API routes should stay short and free of credentials.
- **Copy stays plain.** Write like a person describing the product. Avoid internal shorthand and marketing filler in the interface and documentation.

## Where things live

- Guardrails, mutants, and fallback playbooks: `src/lib/v2/policy.ts`
- Tool runtime and verification: `src/lib/v2/agent.ts`
- Attack generation and targeted pass: `src/lib/v2/synthesis.ts`
- Kill accounting and set cover: `src/lib/v2/matrix.ts`
- Defender and replay: `src/lib/v2/defense.ts`
- Interface: `src/components/MutationApp.tsx`

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md) before changing scoring behavior.

## Reporting security issues

Use the private advisory channel described in [`SECURITY.md`](SECURITY.md). Do not open a public issue for a vulnerability.
