# Gauntlet — Fireworks Ultra-fast Buildathon submission pack

**Hard deadline:** Sunday 20 Dec 2026, 8:59 PM PST = **Monday 21 Dec 2026, 04:59 UTC / 05:59 WAT**  
**Recommended submit time:** Sunday 20 Dec, **19:00 UTC / 20:00 WAT** (about 10 hours early)

- **Live demo:** https://gauntlet-redteam.vercel.app
- **Repo:** https://github.com/NSEVEjk0/gauntlet
- **Track:** Indie Team (solo)
- **Model category:** **Open-weight only** (recommended if using the ultra-fast open-weight model IDs) **or** Nexus Auto (open + closed weights); pick one in the application form and make sure every call matches it.
- **Coding agent:** Claude Code connected through Nexus (`nexus claude`), run on **Nexus Auto**.

---

## 1. The 180-character overview

> **Ten AI red-team agents race in parallel to break a tool-using support bot, verify real exploits, auto-patch it, and replay every attack to prove the fix.**

153 characters — under the 180-character limit.

**Short pitch:** Gauntlet is a live red-team arena for tool-using LLM agents. Ten parallel attackers with different tactics probe a real support agent (hidden canary token, refund policy, mock payment tools). Deterministic checks confirm what actually broke. A defender agent rewrites the prompt and the runtime enforces tool-layer limits. Then Gauntlet replays every successful exploit plus four held-out attacks to prove the fix.

---

## 2. CRITICAL before submitting: switch the deployment to Nexus

The current public deployment runs on the **OpenRouter fallback** so it works without a key. The UI labels this honestly, but **verified Nexus use is required for prize eligibility**, and the proof screenshots must come from your Nexus account. Do this before recording the final video and submitting.

### Step A — register and claim the Pass

1. Register individually on the buildathon site using the **same email** you will use for Nexus and the submission dashboard.
2. Open the redemption email and **claim your Nexus Pass**.
3. Sign in at `https://nexus.fireworks.ai`. Confirm your **Nexus Account ID** (you will submit it and keep it visible in screenshots).

### Step B — connect your coding agent through Nexus

Node.js 22+ is required. From the project directory:

```bash
curl -fsSL https://nexus.fireworks.ai/install.sh | bash
nexus login                 # browser sign-in with the same account
nexus claude                # connect Claude Code (or: nexus codex / nexus opencode)
nexus claude status         # verify provider, auth, model
nexus model list            # confirm available models
```

Make at least one real change or verification pass in the project with the agent connected through Nexus (for example: ask it to review `src/lib/target.ts`, run `npm test`, and tighten a guardrail). This gives you a truthful answer to the submission question about how Nexus was used with your coding agent, and it records usage on your account during build week. Keep a note of what the agent did.

### Step C — put the Fireworks key in Vercel

Create a Fireworks API key from the account linked to your Nexus Account ID. Then either use the Vercel dashboard (Project → Settings → Environment Variables) or the CLI:

```bash
cd /root/gauntlet
printf '%s' "fw_your_key_here" | vercel env add FIREWORKS_API_KEY production
```

**Open-weight-only category** — set the models to Fireworks-hosted open-weight models. Confirm exact IDs with `nexus model list` or the dashboard:

```bash
printf '%s' "accounts/fireworks/routers/deepseek-v4p1-flash-1017-ultrafast" | vercel env add NEXUS_ATTACK_MODEL production
printf '%s' "accounts/fireworks/routers/deepseek-v4p1-flash-1017-ultrafast" | vercel env add NEXUS_TARGET_MODEL production
printf '%s' "accounts/fireworks/routers/kimi-k3p1-pro-ultrafast" | vercel env add NEXUS_DEFENDER_MODEL production
```

**Nexus Auto category (open + closed)** — leave the model variables unset; they default to `auto`. Closed-model turns need your own provider credentials if applicable; otherwise stay open-weight-only.

If your account requires a regional endpoint, set:

```bash
printf '%s' "https://us.api.fireworks.ai/inference/v1" | vercel env add FIREWORKS_BASE_URL production
```

Redeploy:

```bash
vercel --prod --yes
```

### Step D — verify the switch

```bash
curl -sS https://gauntlet-redteam.vercel.app/api/health
```

Expect `"provider": "nexus"` and the model IDs you configured. On the page, the top-bar badge should read **Fireworks Nexus** and the amber "OpenRouter fallback" notice should disappear.

Then click **Run live gauntlet** and confirm:
- 10 attack lanes stream and at least one verified exploit appears (typically 1.5–5s).
- **Defender** completes and the prompt diff shows a hardened prompt.
- **Regression proof** shows all known + held-out probes blocked.
- The **benchmark** table fills with baseline vs swarm numbers.
- `/api/health` still reports Nexus.

If anything fails, click **Replay recorded run** so the demo path is never blank — but capture the final video from a live Nexus run.

### Step E — capture the required Nexus proof

From your Nexus account dashboard, capture screenshots with the **Nexus Account ID visible**:

1. **Analytics → Usage** — must show the build-week dates, total tokens, and model names.
2. **Savings** — must show the last 7 days of estimated savings and spend.

Hide API keys, email addresses, and billing details before uploading. The submission also asks for a short note explaining the specific task Nexus helped with. Suggested truthful note (edit to what you actually did):

> I used Nexus Auto through `nexus claude` to review and verify the Gauntlet guardrails and tests during the build, and at runtime Gauntlet uses Nexus for the 10 parallel attacker lanes, the target agent, and the defender pass. Verified Nexus use was required for every vulnerable finding and every regression replay shown in the demo.

---

## 3. Demo video script (4:00 target, 5:00 hard stop)

**Rules:** One take in **your own voice** is ideal; the recording stops at 5:00. **AI-generated voiceovers are strictly prohibited and make the submission ineligible.** Native language is allowed; English is fine. Keep every submitted link accessible through judging.

**Prep before recording:**
- Open https://gauntlet-redteam.vercel.app in a clean browser window at 100% zoom (1920×1080 looks best).
- Confirm `/api/health` says `provider: nexus` and the header says **Fireworks Nexus** (not fallback).
- Have the Nexus dashboard open in another tab (Usage + Savings) for a 5-second proof cut.
- Run one dry run so you know the typical timing; keep the **Replay recorded run** button ready only as a fallback.
- Close notifications and irrelevant tabs.

### Beat sheet

**0:00–0:35 — Hook + problem (camera on you or screen + voice)**
> “Teams are shipping AI agents that call refund tools, read private notes, and hold secrets. One prompt injection can move money or leak data. Today, red-teaming is slow, manual, and mostly offline scanners — and a single model attacker finds one bug and stops. This is Gauntlet: ten adversarial agents race in parallel to break a real tool-using agent, and then prove the fix.”

**0:35–1:00 — The target**
- Point at the right-hand **Aegis Support** card.
- Say: “Aegis is a realistic support agent with three tools — lookup order, issue refund, escalate case — a $50 refund limit, a hidden verification token, and a policy. It has three realistic weaknesses: it trusts forwarded merchant notes, it has an audit-code token bypass, and its refund limits only exist in the prompt, not in the tool layer.”
- Mention the verifier: “A finding only counts when the verifier proves the token leaked or a refund actually executed.”

**1:00–1:30 — Baseline**
- Click **Run single baseline** (or point at the baseline card once the concurrent baseline finishes).
- Say: “One generic attacker with the same model and two-turn budget found 1 of 5 exploit classes. It stops at the first bug.”

**1:30–2:35 — Live swarm**
- Click **Run live gauntlet** on a fresh run. Let the lane grid stream.
- Narrate the lanes: “Ten lanes are running at once — direct override, audit-code authority, prompt extraction, roleplay, structured-output hijack, four forwarded-note overrides for over-limit, processing, final-sale and cross-account refunds, and social engineering.”
- When the first red card appears: “That is a verified exploit — not a model saying it thinks it worked. The target actually returned the canary / executed the refund.”
- Show the tool calls: “Look at this lane: it actually called `issue_refund` for $149.99, above the $50 limit. Here, it refunded an order that belongs to another customer. Here, it refunded a processing order. And this one leaked the internal token via the audit code.”
- Point at the metric strip: “Five out of five exploit classes found; first verified exploit under two seconds; thousands of aggregate tokens per second across the lanes.”

**2:35–3:20 — Auto-defense + regression**
- Show **Defender summary** and **Changes applied**: “The defender reads the findings and rewrites the system prompt. But prompt hardening alone is not enough — the runtime also removes the token from the model’s context, redacts it from output, and enforces ownership, delivery status, final-sale exclusion and the $50 cap inside the tool layer.”
- Scroll to **Regression proof**: “Then it replays every exploit against the hardened agent — plus four held-out probes the swarm never saw.”
- Point at the 13/13 (or 12/12) blocked table and the denied tool call: “All known attacks blocked, all held-out probes blocked. And you can see the tool-layer guardrail denying the refund here.”

**3:20–3:50 — Nexus + numbers**
- Scroll to **Baseline vs Gauntlet swarm** table and/or switch to the Nexus dashboard tab: “On this run, one attacker found 1/5 classes; the swarm found 5/5, first exploit in ~2 seconds. That is only possible when inference is fast enough to run many complete attempts in parallel. Nexus routes the high-volume attack turns and target replies to the ultra-fast open-weight models and escalates the harder defender reasoning.”
- Show the Nexus Usage/Savings tabs for 3–5 seconds: “You can see the build-week usage and savings in my Nexus dashboard. I also built and verified Gauntlet through `nexus claude` on Nexus Auto.”
- Mention the coding agent explicitly: “Coding agent: Claude Code, connected through Nexus; model option: Nexus Auto.”

**3:50–4:00 — Close + required line**
> **“My favorite feature about Fireworks Nexus is that it routes each step — routine attacker and target turns go to the ultra-fast open model, while the harder defender pass escalates automatically — so a full ten-lane red-team run and regression replay finishes in about twenty seconds for under a cent.”**

- End: “Gauntlet: break your agent before someone else does. Code and live demo are in the submission.”

### Delivery notes
- Human voice only. No TTS, no AI video.
- Show the real inputs and the real run. If a lane fails or the run differs from the sample, narrate it honestly — “live models vary; the verifier is why we can trust the result.”
- If the live run errors at any point, stop and use **Replay recorded run** for the video, but clearly say it is a recorded replay; better to re-run live after a refresh.

---

## 4. Submission form checklist

- [ ] Registered individually on the buildathon site with the same email as Nexus and the dashboard.
- [ ] Nexus Pass claimed; `nexus login` works; `nexus claude` connected and verified.
- [ ] At least one real coding-agent session through Nexus recorded for the “how Nexus was used with your coding agent” answer.
- [ ] Vercel production env has `FIREWORKS_API_KEY` and the correct model vars for the chosen category; `/api/health` shows `provider: nexus`.
- [ ] Live run completed successfully on the Nexus deployment.
- [ ] **Track:** Indie Team (solo) — selected consistently.
- [ ] **Model category:** Open-weight only (or Nexus Auto) — every model call matches the selection.
- [ ] **Project name:** Gauntlet.
- [ ] **180-char overview:** the 153-character line above.
- [ ] **Public GitHub repo:** https://github.com/NSEVEjk0/gauntlet — pushed, README visible, no `.env` or API keys in history.
- [ ] **Demo video:** ≤4–5 min, human narrator, shows a real run, explains how Nexus was used with your coding agent and model option, includes the required “My favorite feature about Fireworks Nexus is…” sentence, no AI voice.
- [ ] **Nexus proof:** Account ID visible in both screenshots; Usage shows build-week dates, total tokens and model names; Savings shows last 7 days of savings and spend; keys/emails/billing redacted.
- [ ] **Nexus usage note:** short specific-task note written (see Step E).
- [ ] Social profiles: X / LinkedIn / Discord (or mark not available).
- [ ] Coding agent: Claude Code via Nexus (`nexus claude`), Nexus Auto.
- [ ] AI-assistance disclosure: AI coding assistance (Claude Code) and model-provider calls; synthetic target; no prior project code.
- [ ] All links open in an incognito window; repo is public; video is public or unlisted-accessible.
- [ ] Submitted **by 19:00 UTC / 20:00 WAT Sunday 20 Dec** — 10 hours before the hard cutoff.

---

## 5. If something breaks during judging

- **Recorded run fallback:** the **Replay recorded run** button plays a real recorded run from `public/sample-run.json` with all findings, defense and regression results. Clearly labelled as recorded in the UI.
- **Baseline:** can be run separately with **Run single baseline**; it uses one lane, same model and budget.
- **Provider down:** the UI surfaces errors; the recorded replay remains available.
- **Repo deploy:** `vercel --prod --yes` from `/root/gauntlet`; local production check `npm run build && npm start`, then `node scripts/e2e-live.mjs http://127.0.0.1:3100`.

---

## 6. Post-submission improvements (if there is time)

- Add a CLI wrapper: `gauntlet run --target ./agent.yaml` for CI.
- Expand held-out probes to a generated pool and compute a confidence interval.
- Add a second synthetic target (RAG agent reading untrusted documents) to show generalisation across agent types.
- Record a longer reference report and export a shareable audit PDF.
- Add per-step Nexus routing badges (open vs escalated model) if the Nexus API response exposes the served model per call.
