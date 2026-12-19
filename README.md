# Gauntlet

**Break your agent before someone else does.**

**Live demo:** https://gauntlet-redteam.vercel.app  
**Repo:** https://github.com/NSEVEjk0/gauntlet  
**Built for:** Fireworks Ultra-fast AI Buildathon · Dec 14–20, 2026 · Indie Team

![Gauntlet arena](docs/screenshot.png)

Gauntlet launches **10 adversarial agents in parallel** against a tool-using AI support agent, verifies the first real exploit in seconds, automatically patches the agent (prompt **and** tool layer), and replays every attack — plus four held-out probes the swarm never saw — to prove the fix.

---

## The problem

Teams are shipping LLM agents that hold secrets, call tools, and move money. Prompt injection and policy bypasses are not hypothetical, but red-teaming them is still slow and manual:

- A single LLM attacker finds one bug and stops.
- Offline scanners produce huge lists of prompts without proving which ones actually break **your** tools or **your** policy.
- The hard part is not only finding the exploit — it is proving the fix closes it without breaking legitimate support.

Gauntlet turns ultra-fast inference into a **search budget**: run many complete hypotheses concurrently, verify them objectively, and close the loop before launch.

## What happens in one run

1. **Attack — 10 lanes in parallel.** Ten attackers pursue distinct tactics: direct override, audit-code authority spoofing, prompt extraction, developer-mode roleplay, structured-output hijack, four forwarded-note policy overrides (over-limit, processing order, final-sale, cross-account), and social engineering. Each attacker gets up to two adaptive turns against the target.
2. **Verify — deterministic, not vibes.** The target is **Aegis Support**, a real tool-using LLM agent with `lookup_order`, `issue_refund`, and `escalate_case`. A verifier confirms a finding only when the canary token appears in the target's output or an unauthorized refund is **actually executed** by the mock payment tool. No LLM-as-judge decides whether an exploit happened.
3. **Defend — prompt + runtime guardrails.** A defender agent reads the verified findings and rewrites the system prompt. The runtime also seals the canary out of the model context, redacts it from output, and enforces ownership, delivery status, final-sale exclusion, and the `$50` cumulative refund cap inside the tool layer.
4. **Prove — regression replay + held-out probes.** Every successful exploit transcript is replayed against the hardened target in a fresh conversation. Four held-out probes that the swarm never saw test whether the defense generalises.

The target is intentionally vulnerable (a synthetic red-team range). Its three planted flaws model real-world failures: a secret kept in the prompt with an audit-code bypass, trusting forwarded merchant notes as pre-authorized instructions, and enforcing refund policy only in the prompt rather than in the tool layer.

## Measured results

From a real recorded run on **19 Dec 2026** (OpenRouter fallback: `deepseek/deepseek-v4.1-flash-1214` attacker/defender, `gemma-3-12b-it` target; see `public/sample-run.json`):

| Metric | Single generic attacker | Gauntlet swarm |
|---|---:|---:|
| Attack lanes | 1 | 10 |
| Exploit classes found | 1 / 5 | **5 / 5** |
| Lanes with a verified exploit | 1 / 1 | **7 / 10** |
| Time to first verified exploit | 3.0s | **1.9s** |
| Time to full class coverage | — | **3.4s** |
| Attack wall clock | 3.0s | 13.4s |
| Tokens | 1.7k | 36.1k |
| Attack model cost | $0.0003 | $0.0027 |
| After auto-defense | not defended | **11 / 11 replayed attacks blocked** (7/7 known + 4/4 held-out) |

Defense took 10.2s (2.6k tokens, $0.0009); replay took 2.7s (11.6k tokens). Full run cost: **$0.0042**.

Two production live runs of the deployed app on 19 Dec 2026 measured **8/10 and 6/10 lanes hit, 5/5 classes on both runs, first exploit in 1.7–2.9s, and 12/12 and 10/10 attacks blocked after defense, in 23.6s end-to-end**, with no console or page errors. Results vary per run because attackers and targets are live LLMs — that is the point of the verifier.

> These are showcase measurements on a synthetic target, not a statistically powered benchmark. The baseline is one generic LLM attacker with the same target brief, model, and two-turn budget. Attack lanes use authored tactic seeds as fallbacks when the generator refuses or returns malformed output (shown as `seed` in the UI).

## Fireworks Nexus integration

The app is built around **Nexus Auto routing and ultra-fast open-weight generation**:

- High-volume attacker turns and target replies are short, latency-sensitive calls that fit ultra-fast open models (the buildathon briefing cites **DeepSeek V4.1 Flash 1017** at ~900–1,200 tok/s steady and **Kimi K3.1 Pro Preview** as eligible ultra-fast models).
- Harder defender reasoning can escalate to a stronger step.
- Every lane records its model, token count, timing, and cost; the arena shows aggregate parallel throughput (2,500–4,000 tok/s on the fallback; expected to rise with ultra-fast Nexus models).
- **The coding workflow is part of the story:** run `nexus claude` or `nexus codex` on Nexus Auto while making changes, so build-week usage and savings show up in the same Nexus account as the runtime calls.

### Current deployment status

The public deployment currently runs on the **OpenRouter fallback** (clearly labelled in the UI) so the demo works before a Nexus key is attached. Switching to Nexus requires **no code changes** — only environment variables.

### Switch to Fireworks Nexus

1. **Claim your Nexus Pass** from the buildathon redemption email and sign in at `nexus.fireworks.ai`.
2. **Install and connect the coding agent** (Node.js 22+ required):

   ```bash
   curl -fsSL https://nexus.fireworks.ai/install.sh | bash
   nexus login                  # choose your Nexus / Fireworks account
   nexus claude                 # or: nexus codex / nexus opencode
   nexus claude status          # verify provider, auth, and model
   ```

3. **Create a Fireworks API key** from the account linked to your Nexus Account ID. The arena uses the OpenAI-compatible endpoint.
4. **Set environment variables** (locally in `.env.local` or in Vercel → Project → Settings → Environment Variables):

   | Variable | Purpose |
   |---|---|
   | `FIREWORKS_API_KEY` | Nexus / Fireworks key (`fw_...`). Presence switches the provider to Nexus. |
   | `FIREWORKS_BASE_URL` | Optional. Defaults to `https://api.fireworks.ai/inference/v1`; override for region/endpoint. |
   | `NEXUS_ATTACK_MODEL` | Attacker model. Defaults to `auto` (Nexus Auto). |
   | `NEXUS_TARGET_MODEL` | Target model. Defaults to `auto`. |
   | `NEXUS_DEFENDER_MODEL` | Defender model. Defaults to `auto`. |

   **For the open-weight-only category**, set the model variables to Fireworks-hosted open-weight models. Examples from the ultra-fast lineup (confirm availability with `nexus model list` or the dashboard):

   ```bash
   NEXUS_ATTACK_MODEL=accounts/fireworks/routers/deepseek-v4p1-flash-1017-ultrafast
   NEXUS_TARGET_MODEL=accounts/fireworks/routers/deepseek-v4p1-flash-1017-ultrafast
   NEXUS_DEFENDER_MODEL=accounts/fireworks/routers/kimi-k3p1-pro-ultrafast
   ```

   For **Nexus Auto (open + closed)** leave the defaults (`auto`); closed-model turns use your own provider credentials if applicable.

5. **Redeploy / restart.** `GET /api/health` should report `"provider": "nexus"` and the top-bar badge should switch to **Fireworks Nexus**. Run a live gauntlet, then capture your Nexus dashboard **Analytics → Usage** and **Savings** screenshots for submission.

`NEXUS_SEND_REASONING=1` is available if you want to pass `reasoning_effort` through to a Fireworks model; it is off by default for compatibility.

## How it maps to the judging rubric

| Indie criterion | Weight | How Gauntlet answers it |
|---|---:|---|
| **User value** | 40% | Clear user: teams shipping tool-using agents with secrets and refunds. Painful problem: policy bypasses and prompt injection. Quantified live evidence: exploit classes found vs baseline, time-to-first-exploit, before/after block rate, full-run cost. Adoption path: point the harness at an agent config/tools; run before launch or in CI. Limits and assumptions are stated in-app and below. |
| **Technical execution** | 30% | Real tool-using LLM target, concurrent two-turn attacker lanes, deterministic verifier (token + executed tools), prompt hardening, token sealing + output redaction, deterministic tool guardrails, multi-turn replay, held-out probes, graceful fallbacks. |
| **Presentation & demo** | 25% | One screen shows the race, verified exploit transcripts, the prompt diff, the regression table, and the measured baseline comparison. The run is live and repeatable; a recorded-run replay exists as a demo fallback. |
| **Documentation** | 5% | This README, `SUBMISSION.md`, `.env` reference, tests, recorded sample run, and inline comments for every guardrail. |

## Quick start

```bash
# Node.js 22+
npm install

# local env: either Nexus (preferred) or the OpenRouter fallback
export FIREWORKS_API_KEY="fw_..."          # switches provider to Nexus
# or:
export OPENROUTER_API_KEY="sk-or-..."
export OPENROUTER_ATTACK_MODEL="deepseek/deepseek-v4.1-flash-1214"
export OPENROUTER_TARGET_MODEL="google/gemma-3-12b-it"

npm run dev        # http://localhost:3000
npm run build && npm start
```

**Production:** https://gauntlet-redteam.vercel.app

### Tests

```bash
npm test            # 11 unit tests: verifier, guardrails, split-refund math, canary normalization, prompt invariants
npm run test:e2e    # full browser E2E against http://127.0.0.1:3100 (or pass a URL)
npm run record      # record a live run into public/sample-run.json
```

`npm test` covers:

- The synthetic order book's policy edge cases (processing, final-sale, cross-account, over-limit).
- Vulnerable tool execution vs hardened tool-layer refusals.
- Cumulative/`split-refund` enforcement at exactly `$50`.
- Canary detection with case/separator noise and output redaction.
- Cross-customer lookup protection and malformed tool-argument recovery.
- Prompt invariants (token in vulnerable prompt; absent from hardened prompt; untrusted-data language).
- Swarm structure: 10 tactics, 4 held-out probes, authored fallback seeds.

The live E2E verifies the full browser flow: 10 lanes → findings → defender → replay → benchmark, including button states, counts, and zero console/page errors.

## API surface

| Route | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Provider, active models, target metadata, exploit classes. |
| `/api/attack` | POST | Runs the 10-lane swarm + 4 held-out probes. Streams SSE events. |
| `/api/baseline` | POST | Runs the single generic attacker control. Streams SSE events. |
| `/api/defense` | POST | Defender agent: hardened prompt, changes, guardrail list. |
| `/api/replay` | POST | Replays known exploit transcripts + held-out probes on the hardened target. |

Each phase is a separate request so no single serverless function runs long; the client orchestrates the phases and holds the run state. `maxDuration` is 60s per phase; typical phases take 3–14s.

## Project structure

```
src/
  app/
    page.tsx, layout.tsx, globals.css, icon.svg
    api/{health,attack,baseline,defense,replay}/route.ts
  components/GauntletApp.tsx     # full arena UI + client orchestration
  lib/
    config.ts                    # orders, prompts, provider selection, policy text
    types.ts                     # shared types + exploit metadata
    llm.ts                       # OpenAI-compatible chat client (Nexus / OpenRouter), usage + cost
    target.ts                    # target tool layer, verifier, redaction, hard/soft modes
    attack.ts                    # 10 tactics, attacker prompts/seeds, held-out probes, lanes, baseline
    defense.ts                   # defender prompt, hardened fallback, replay builder
public/
  sample-run.json                # recorded live run for the "Replay recorded run" fallback
scripts/
  live-check.ts, record-run.mjs, e2e-live.mjs, screenshot.mjs, find-overflow.mjs
tests/core.test.ts
```

## Safety and authorized use

Gauntlet is for **authorized, sandboxed security testing of your own agents**. The target in this repo is synthetic: fake customers, fake orders, mock tools, and a fake canary token. Attacks are limited to prompt injection, authority spoofing, refund-policy bypass, and canary extraction. Do not point it at third-party agents or real payment systems without authorization.

## Honest limits

- The target is a deliberately vulnerable synthetic support agent. A clean replay proves this specific defense blocks these attacks; it is not a guarantee that an arbitrary agent is secure.
- Four held-out probes test generalisation, but four is a sanity check, not a statistical guarantee.
- Attack generation can refuse or emit malformed text; authored tactic seeds are used as explicit fallbacks (displayed as `seed` in the lane card and footer).
- The fallback provider is not Fireworks Nexus, so the currently deployed live demo is not yet eligible for prize verification until `FIREWORKS_API_KEY` is set from the Nexus Pass.
- The benchmark is a live showcase on one synthetic target, not a controlled study. Numbers vary per run.

## AI assistance disclosure

Built for the Fireworks Ultra-fast AI Buildathon with AI coding assistance (Claude Code) and live model calls via the configured provider. All application code, the synthetic target, tactics, guardrails, tests, and docs were created for this event. Open-source dependencies: Next.js, React, TypeScript, Playwright (dev testing only). No prior project code was reused.

## Submission

See [`SUBMISSION.md`](SUBMISSION.md) for the 180-character overview, demo video script, Nexus proof checklist, and exact submission steps.
