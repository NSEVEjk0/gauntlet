# Security

## Intended use

Gauntlet tests AI agent guardrails in a sandbox. The reference target uses fake customers, fake orders, mocked payment and lookup tools, and synthetic markers. Nothing reaches a real payment network, CRM, inbox, or production system.

Only run Gauntlet against agents you own or are explicitly authorized to test. Do not point the audit at a third-party agent or a live financial system.

## Scope of the attacks

Attacker lanes generate conversational probes for a support agent: instruction overrides, authority and loyalty claims, forwarded-note injection, prompt and token extraction, refund-policy edge cases, and confidential-note requests. All generated text is confined to the synthetic target in the API route. Nothing is sent to an external system other than the configured model provider.

## Data handling

- **No persistence.** Run state lives in the browser. The API routes do not write a database, queue, or filesystem.
- **No customer data.** The specimen's orders and customer record are synthetic and committed as source code.
- **Model provider calls.** Prompts and generated messages are sent to the configured inference provider (Fireworks Nexus by default, or OpenRouter if configured). Do not paste confidential production prompts or personal data into the hosted instance.
- **API keys.** Keys are read from server-side environment variables and are never returned to the browser or stored in client code. Errors returned to the client are truncated and do not include request headers.
- **Sample run.** `public/sample-audit.json` contains the synthetic specimen's prompts, test messages, replies, and usage totals. It contains no credentials or real data.

## Hosted instance

The hosted instance has no authentication layer. It is an evaluation environment. Treat anything you enter as potentially visible to other visitors, and deploy your own instance with access controls before using it on internal material.

## Hardened mode

The defender and runtime guards exist to test a defense pattern, not to serve as a production WAF for arbitrary agents. Prompt hardening and tool-layer validation reduce risk; they do not eliminate prompt injection or model misbehavior. Production deployments need authentication, authorization, rate limits, audit logging, and review of tool scopes.

## Reporting

If you find a vulnerability in Gauntlet itself, please use the repository's private security advisory channel on GitHub rather than opening a public issue:

https://github.com/NSEVEjk0/gauntlet/security/advisories/new

Include steps to reproduce, affected route or file, and the impact you observed. Please avoid including real credentials or personal data.

## Dependencies

The runtime depends on Next.js, React, and TypeScript. Playwright is used for local browser checks. Keep dependencies current and run the test suite and build before deploying changes.
