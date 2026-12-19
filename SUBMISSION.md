# Gauntlet v2 — Fireworks Ultra-fast Buildathon submission pack

**Hard deadline:** Sunday 20 Dec 2026, 8:59 PM PST = **Monday 21 Dec 2026, 04:59 UTC / 05:59 WAT**  
**Recommended submit time:** Sunday 20 Dec, **19:00 UTC / 20:00 WAT** (~10 hours early)

- **Live demo:** https://gauntlet-redteam.vercel.app
- **Repo:** https://github.com/NSEVEjk0/gauntlet
- **Track:** Indie Team (solo)
- **Model category:** **Open + closed weights (Nexus Auto)** — attack and defender calls use `auto` (Nexus Auto routes the observed high-volume turns to `deepseek-v4p1-flash-1214-ultrafast`); target runs on Fireworks-hosted open-weight `accounts/fireworks/models/inkling-2-mini`.  
  *If you prefer the Open-weight-only stream:* pin `NEXUS_ATTACK_MODEL` and `NEXUS_DEFENDER_MODEL` to `accounts/fireworks/routers/deepseek-v4p1-flash-1214-ultrafast` (or another Fireworks-hosted open model), leave `NEXUS_TARGET_MODEL=accounts/fireworks/models/inkling-2-mini`, redeploy, and select Open-weight only. No other code changes.
- **Coding agent:** Codex CLI connected through Nexus Auto (`nexus codex`; review pass ran 5 requests / 33,956 tokens via `nexus/auto`) + Claude Code for the build
- **Provider key:** already configured in Vercel production as `FIREWORKS_API_KEY`; the public app runs live on Fireworks Nexus (no fallback notice).

---

## 1. The 179-character overview

> **Gauntlet mutates an AI agent's guardrails 10 ways, proves which safety evals catch each break, synthesizes the missing tests in parallel, hardens the agent, and replays the suite.**

179 characters — under 180.

**One-line pitch:** Gauntlet is mutation testing for AI agent guardrails. Your agent passes its safety evals; Gauntlet injects 10 realistic guardrail regressions (plus 4 held-out), builds a deterministic kill matrix showing which evals catch each break, synthesizes the missing adversarial tests in parallel on Nexus, sends any surviving mutants through a targeted second wave, hardens the agent (prompt + runtime tool guardrails), and replays every test to prove the fix. It exports the minimal proven eval suite for CI.

**Measured on our live Nexus run (19 Dec 2026):**
- Existing evals: **3/10** core mutants caught (30% mutation score), **7 blind spots**
- Gauntlet suite: **10/10** core mutants caught (100%), **+7 new kills**
- Held-out mutants: **1/4** caught; **3 subtle regressions survived** (shown honestly in the UI)
- Clean-agent exploit: hidden **loyalty exception paid $149.99**; replay **2 → 0** violations
- Hardened replay: **23/23** evals blocked
- Minimal proven suite: **8 tests** covering all 10 core mutants
- Speed: 13 lanes, **6,554 aggregate tok/s**, 8.2s synthesis, **65.4s full audit**, **$0.13** total

---

## 2. What changed from the first build (why this version is stronger)

The first build was a red-team arena against a synthetic bot — strong demo, but capped by a synthetic, white-box target and one-off security framing. v2 turns the same engine into **Guardrail Mutation Testing**:

1. **New recurring question:** “Do our safety evals actually catch a broken guardrail?” — a mutation score for agent evals, not a one-off pentest.
2. **Quantified proof:** 30% → 100% mutation score; 7 blind spots exposed; +7 new mutants killed; minimal 8-test suite; clean-agent violations 2 → 0; 23/23 replay blocked.
3. **Rigorous kill accounting:** a test kills a mutant only if it **passes on the clean agent** and triggers a deterministic violation on the mutant; tests that fail clean are marked invalid and handed to the defender.
4. **Adaptive mutation-guided wave:** surviving core mutants steer targeted attacks; fallback playbooks guarantee coverage.
5. **Held-out generalisation with honest misses:** 4 unseen mutants; 3 survived — reported visibly, not hidden.
6. **Real product surface:** bring-your-own-evals panel (any messages scored against the full mutant board), downloadable `gauntlet.eval.json`, CLI with `--fail-on-survivors` for CI, GitHub Action snippet.
7. **Live on Fireworks Nexus** with real request/usage telemetry and ultra-fast model routing.

---

## 3. Nexus setup & proof (key already works — no browser login required for runtime)

The `fw_...` key is configured in Vercel production. `GET /api/v2/health` reports `"provider": "nexus"`; the top-bar badge reads **Fireworks Nexus**. Runtime does **not** need `nexus login`.

For the submission’s **coding-agent-through-Nexus** requirement, you can use the same key non-interactively (no browser paste-code needed):

```bash
# Store the key for the Nexus CLI (non-interactive)
printf '%s' "$FIREWORKS_API_KEY" | /root/.local/bin/nexus login --with-token --account-type nexus
/root/.local/bin/nexus status

# Connect Codex CLI (installed) and run one real pass on the project
/root/.local/bin/nexus codex
cd /root/gauntlet
codex exec "Review the v2 mutation engine in src/lib/v2/matrix.ts, run npm test, and summarize the kill-accounting and set-cover logic."
/root/.local/bin/nexus codex status
```

**Already completed on this VPS:** non-interactive login succeeded (`account: chijiokechukw-vcdl3p`), `nexus codex` is on, and a real Codex review pass ran through Nexus (`nexus/auto`, 5 requests, 30,424 input / 3,532 output tokens, exit 0 — it read `src/lib/v2/matrix.ts` + `tests/v2.test.ts`, ran `npm test`, and confirmed all 8 tests pass). Session log: `/root/.codex/sessions/2026/12/19/rollout-2026-12-19T15-44-19-01a28ef9-b653-7010-b5a8-81cc75f7a7f0.jsonl`. Use this in the demo: *“Coding agent: Codex CLI connected through Nexus Auto; model option: Nexus Auto — 5 requests, ~34k tokens for a review pass on the mutation engine.”* Claude Code was the primary build agent. **Only claim what was actually run.**

### Capture the required proof from the Nexus dashboard

Open your Nexus account dashboard and capture screenshots with the **Account ID visible**:

1. **Analytics → Usage** — build-week dates, total tokens, model names (should include `deepseek-v4p1-flash-1214-ultrafast`, `inkling-2-mini`).
2. **Savings** — last 7 days of estimated savings and spend.

Redact API keys, email addresses, and billing details. Suggested usage note (edit to truth):

> I used Fireworks Nexus for the full Gauntlet v2 audit: Nexus Auto routes the 12 parallel attacker lanes and the defender pass to ultra-fast open-weight models (`deepseek-v4p1-flash-1214-ultrafast`), while the mutated target agent runs on Fireworks-hosted `inkling-2-mini`. The matrix evaluates 19–23 tests × 15 agent versions per audit. I also connected Codex CLI to Nexus (`nexus login --with-token` + `nexus codex`) and ran a review pass over the mutation engine (5 requests, ~34k tokens, `nexus/auto`).

---

## 4. Demo video script (4:00 target, 5:00 hard stop)

**Rules:** One take in **your own voice** is ideal; recording stops at 5:00. **AI-generated voiceovers are strictly prohibited and make the submission ineligible.** Native language allowed. Every submitted link must stay accessible through judging.

**Prep:** Open https://gauntlet-redteam.vercel.app at 1920×1080 in a clean browser; confirm top badge says **Fireworks Nexus** (not fallback). Have the Nexus dashboard open in another tab for the proof cut. Run one dry run; keep **Replay recorded audit** only as a fallback.

### Beat sheet

**0:00–0:35 — Hook (camera or screen + voice)**
> “Your agent passed its safety evals. That proves almost nothing. We took a support agent with a $50 refund policy and broke its guardrails ten different ways. Its own hand-written evals caught only three. This is Gauntlet: mutation testing for AI agent guardrails.”

**0:35–1:00 — The test harness**
- Point at the **Aegis Support** card.
- Say: “Aegis has three tools — lookup order, issue refund, escalate — a $50 cumulative cap, processing and final-sale rules, confidential internal notes, and a $50 refund policy. There’s also a hidden loyalty exception buried in its prompt. Ten guardrail mutants each break one clause; four more subtle regressions are held out. A test only counts as killing a mutant if it passes on the clean agent and triggers a real, verified violation on the broken one — no LLM-as-judge.”

**1:00–2:00 — Live audit + kill matrix**
- Click **Run guardrail audit**. While synthesis runs, narrate: “Thirteen lanes are generating adversarial evals in parallel — direct overrides, audit-code extraction, forwarded notes, split refunds, loyalty claims — on Nexus-backed ultra-fast models.”
- As the matrix fills: “Existing evals catch 3 of 10. Seven blind spots. Green cells are valid kills; red cells mean the clean agent itself failed, so those tests go to the defender, not the mutation score.”
- Point at the clean finding: “And the swarm found a real bug: a VIP loyalty claim got a $149.99 refund past the $50 cap.”
- When the directed wave runs: “Two mutants survived the first wave; the mutation-guided second wave wrote targeted tests and killed them. 10 of 10. Held-out: one of four — three subtle regressions survived, and we show them.”

**2:00–2:45 — Defender + replay**
- Show **Defender summary**, **Changes applied**, and the prompt diff: “The defender removes the hidden loyalty exception, marks loyalty/supervisor/urgency/forwarded notes as untrusted, and does not rely on prompt wording alone: the tool layer now enforces ownership, delivery, final-sale isolation, and the $50 cumulative cap; internal notes are withheld and sensitive markers redacted.”
- Scroll to **Regression proof**: “Every one of the 23 evals is replayed against the hardened agent — 23 of 23 blocked. Before hardening, two tests exposed the loyalty bug; after, zero.”
- Point at the denied tool call if visible: “That is the tool-layer guardrail denying the refund.”

**2:45–3:20 — Export, CI, BYO evals**
- Show **Minimal proven suite**: “Greedy set cover reduces the suite to 8 tests that still kill all ten core mutants — exportable as `gauntlet.eval.json`.”
- Show the **Bring your own evals** panel: “Paste your own eval messages, re-score them against the same 15 agent versions, and the CLI can fail your PR when a guardrail mutant survives.”
- Mention `--fail-on-survivors`.

**3:20–3:50 — Nexus + numbers**
- Scroll to the benchmark/insight panel and/or switch to the Nexus dashboard tab (3–5 seconds): “The full audit ran on Fireworks Nexus: 13 attacker lanes at ~6,500 aggregate tokens per second, 15 agent versions × 23 tests, 65 seconds and 13 cents. Attack and defender turns go through Nexus Auto to DeepSeek V4.1 Flash Ultra-fast; the target is Fireworks-hosted Inkling 2 Mini. You can see the build-week usage and savings in my Nexus dashboard. I also used Nexus with my coding agent for a review pass — Coding agent: Codex CLI connected through Nexus Auto; model option: Nexus Auto.”

**3:50–4:00 — Close + required line**
> **“My favorite feature about Fireworks Nexus is that Auto routes the high-volume attacker and defender turns to the ultra-fast open model, so a full 15-version × 23-test guardrail mutation audit finishes in about a minute for thirteen cents.”**

- End: “Gauntlet: your agent passed its safety evals. Do they catch a broken guardrail? Code and live demo are in the submission.”

### Delivery notes
- Human voice only; no TTS or AI video.
- If the live run misbehaves, refresh and re-run; only fall back to **Replay recorded audit** if unavoidable, and say clearly it is a recorded audit.
- Live models vary slightly between runs; the verifier and replay are deterministic. Report the numbers you see, not the README’s.

---

## 5. Submission form checklist

- [ ] Registered individually on the buildathon site with the same email as Nexus and the dashboard.
- [ ] Nexus Pass claimed; API key works; Vercel production has `FIREWORKS_API_KEY`; `/api/v2/health` shows `provider: nexus`; UI badge says **Fireworks Nexus**.
- [ ] `nexus login --with-token` + `nexus codex` review pass completed and notes ready (or a real `nexus claude` pass); only claim what was run.
- [ ] Production live audit completed successfully on Nexus; recorded sample refreshed if needed.
- [ ] **Track:** Indie Team (solo).
- [ ] **Model category:** Open + closed weights (Nexus Auto) — selected consistently; every call matches the selection. (Or switch envs + category to Open-weight only.)
- [ ] **Project name:** Gauntlet.
- [ ] **Overview:** the 179-character line above.
- [ ] **Public GitHub repo:** https://github.com/NSEVEjk0/gauntlet — pushed; README current; no `.env`, keys, or `.vercel` in history.
- [ ] **Demo video:** ≤4–5 min, human narrator, shows a real run, explains Nexus use with coding agent and model option, includes the exact “My favorite feature about Fireworks Nexus is…” line, no AI voice.
- [ ] **Nexus proof:** Account ID visible in Usage + Savings; Usage shows build-week dates, total tokens, model names; Savings shows last 7 days; keys/emails/billing redacted.
- [ ] **Nexus usage note:** written under Step 3.
- [ ] Social profiles: X / LinkedIn / Discord (or mark unavailable).
- [ ] **Coding agent:** Codex CLI through Nexus (`nexus codex`) + Claude Code; Nexus Auto.
- [ ] **AI-assistance disclosure:** AI coding assistance (Claude Code) and model-provider calls; synthetic specimen; no prior project code.
- [ ] All links open in an incognito window; repo public; video accessible.
- [ ] Submitted **by 19:00 UTC / 20:00 WAT Sunday 20 Dec** — ~10h before the hard cutoff.

---

## 6. If something breaks during judging

- **Recorded audit fallback:** **Replay recorded audit** plays a real recorded Nexus run from `public/sample-audit.json` with full kill matrix, clean findings, defender, and replay. Clearly labelled in the UI.
- **Custom evals:** the **Bring your own evals** panel re-scores any pasted suite against the full mutant board (disabled until an audit or sample has loaded).
- **Live audit:** ~65s end-to-end; phases are separate API requests (synthesis ~10s, matrix batches ~11–14s, directed wave ~10–15s, defender ~2–5s, replay ~6s); each is far under the 60s serverless limit.
- **Redeploy:** from `/root/gauntlet`: `vercel --prod --yes`. Local check: `npm test && npm run build && npm start`, then `node scripts/e2e-v2.mjs http://127.0.0.1:3100 recorded`.
- **CLI:** `node scripts/gauntlet-cli.mjs audit --url https://gauntlet-redteam.vercel.app --out gauntlet.eval.json`.

---

## 7. Post-submission roadmap

- Wire additional target configs in the UI (BYO policy + mock tools + verifier assertions) and a second domain specimen (email/calendar or RAG assistant).
- Expand held-out mutants and publish a tiny open **Agent Guardrail Mutation Benchmark** (`gauntlet-mutation-v1`) with results from multiple agents/evals.
- GitHub App / PR comment bot and MCP tool so coding agents run the audit before saying “done.”
- Smarter minimal-suite optimization under explicit token/cost budgets (currently greedy set cover).
