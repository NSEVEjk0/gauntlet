# Changelog

## 2.0.0 — 2026-12-19

Gauntlet becomes guardrail mutation testing.

### Added

- Ten core guardrail mutants and four held-out mutants for the Aegis Support specimen.
- Deterministic kill accounting with clean-safety invalidation.
- Twelve attacker lanes, three static probes, and a targeted second pass for surviving core mutants.
- Greedy set-cover selection of a minimal proven eval suite.
- Clean-agent findings, lockdown of internal notes, output redaction, and hardened regression replay.
- Live kill matrix, mutant board, suite comparison, and before/after proof in the interface.
- Panel for scoring your own evals against the full mutant board.
- `gauntlet.eval.json` export with tests, kills, findings, defender patch, and replay proof.
- `scripts/gauntlet-cli.mjs` with `--evals`, `--out`, and `--fail-on-survivors`.
- Fireworks Nexus routing for attack, target, and defender calls, with OpenRouter fallback.
- Sample audit replay for environments without a provider key.
- Unit tests for tools, verification, kill rules, and set cover; browser checks for recorded and live flows.
- Architecture, methodology, security, and contributing documentation.

### Changed

- Replaced the earlier single-pass red-team arena with a mutation-first audit and scoring model.
- Renamed the recorded-run control to “View sample audit” and removed event-specific language from the product surface.
- Reworked the tool display so lookups and escalations read as normal actions and only refunds are styled as sensitive.

## 1.0.0 — 2026-12-19

Initial red-team arena.

- Ten parallel attacker lanes against a tool-using support agent.
- Deterministic verification of token leaks and unauthorized refunds.
- Defender prompt rewrite, runtime tool guards, and regression replay.
- Live arena UI and recorded fallback.
