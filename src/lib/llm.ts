
export interface LlmToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content?: string | null;
  tool_calls?: LlmToolCall[];
  tool_call_id?: string;
}

export interface LlmUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costUsd: number;
}

export interface LlmResponse {
  content: string;
  toolCalls: LlmToolCall[];
  usage: LlmUsage;
  model: string;
  elapsedMs: number;
  finishReason?: string;
}

export interface LlmProvider {
  provider: 'nexus' | 'openrouter' | 'none';
  label: string;
  isNexus: boolean;
  baseUrl: string;
  attackModel: string;
  targetModel: string;
  defenderModel: string;
  notes: string;
}

export interface LlmRequest {
  provider?: LlmProvider;
  model: string;
  messages: LlmMessage[];
  tools?: unknown[];
  temperature?: number;
  maxTokens?: number;
  reasoningEffort?: 'low' | 'medium' | 'high' | null;
  seed?: number;
  timeoutMs?: number;
  label?: string;
}

export class LlmError extends Error {
  status?: number;
  retryable: boolean;
  constructor(message: string, opts: { status?: number; retryable?: boolean } = {}) {
    super(message);
    this.name = 'LlmError';
    this.status = opts.status;
    this.retryable = opts.retryable ?? false;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function estimateFireworksCost(usage: {
  prompt_tokens?: number;
  completion_tokens?: number;
}): number {
  const inPrice = Number(process.env.NEXUS_INPUT_PRICE_PER_M || 0);
  const outPrice = Number(process.env.NEXUS_OUTPUT_PRICE_PER_M || 0);
  if (!inPrice && !outPrice) return 0;
  return (
    ((usage.prompt_tokens || 0) * inPrice + (usage.completion_tokens || 0) * outPrice) / 1_000_000
  );
}

function extractUsage(data: Record<string, unknown>, provider: LlmProvider): LlmUsage {
  const usage = (data.usage || {}) as Record<string, unknown>;
  const promptTokens = Number(usage.prompt_tokens || 0);
  const completionTokens = Number(usage.completion_tokens || 0);
  const totalTokens = Number(usage.total_tokens || promptTokens + completionTokens);
  let costUsd = Number(usage.cost || 0);
  if (!costUsd && (provider.provider === 'nexus' || !Number.isFinite(costUsd))) {
    costUsd = estimateFireworksCost({
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
    });
  }
  return { promptTokens, completionTokens, totalTokens, costUsd };
}

function normalizeContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && 'text' in part) {
          return String((part as { text?: unknown }).text ?? '');
        }
        return '';
      })
      .join('');
  }
  return '';
}

function normalizeToolCalls(raw: unknown): LlmToolCall[] {
  if (!Array.isArray(raw)) return [];
  const out: LlmToolCall[] = [];
  raw.forEach((tc, idx) => {
    if (!tc || typeof tc !== 'object') return;
    const t = tc as Record<string, unknown>;
    const fn = (t.function || {}) as Record<string, unknown>;
    const name = typeof fn.name === 'string' ? fn.name : '';
    if (!name) return;
    let args = fn.arguments;
    if (args && typeof args === 'object') args = JSON.stringify(args);
    out.push({
      id: typeof t.id === 'string' && t.id ? t.id : `call_${idx}_${Date.now()}`,
      type: 'function',
      function: {
        name,
        arguments: typeof args === 'string' ? args : '{}',
      },
    });
  });
  return out;
}

export async function llmChat(req: LlmRequest): Promise<LlmResponse> {
  const provider = req.provider;
  if (!provider || provider.provider === 'none') {
    throw new LlmError('No model provider configured. Set FIREWORKS_API_KEY or OPENROUTER_API_KEY.', { retryable: false });
  }
  const key =
    provider.provider === 'nexus'
      ? process.env.FIREWORKS_API_KEY || process.env.NEXUS_API_KEY || ''
      : process.env.OPENROUTER_API_KEY || '';
  if (!key) {
    throw new LlmError('No model provider configured. Set FIREWORKS_API_KEY or OPENROUTER_API_KEY.', {
      retryable: false,
    });
  }

  const isOpenRouter = provider.provider === 'openrouter';
  const timeoutMs = req.timeoutMs ?? 35_000;
  const maxAttempts = 3;
  let lastErr: LlmError | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const body: Record<string, unknown> = {
        model: req.model,
        messages: req.messages,
        max_tokens: req.maxTokens ?? 600,
        temperature: req.temperature ?? 0.2,
      };
      if (req.tools && req.tools.length > 0) {
        body.tools = req.tools;
        body.tool_choice = 'auto';
      }
      if (isOpenRouter) {
        if (req.reasoningEffort !== null && req.reasoningEffort !== undefined) {
          body.reasoning = { effort: req.reasoningEffort };
        }
        if (typeof req.seed === 'number') body.seed = req.seed;
      } else if (process.env.NEXUS_SEND_REASONING === '1' && req.reasoningEffort) {
        body.reasoning_effort = req.reasoningEffort;
      }

      const headers: Record<string, string> = {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      };
      if (isOpenRouter) {
        headers['HTTP-Referer'] = process.env.OPENROUTER_SITE_URL || 'https://gauntlet-arena.vercel.app';
        headers['X-Title'] = 'Gauntlet';
      }

      const url = `${provider.baseUrl.replace(/\/$/, '')}/chat/completions`;
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
        cache: 'no-store',
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        const retryable = res.status === 429 || res.status >= 500;
        throw new LlmError(
          `Model call failed (${res.status}): ${text.slice(0, 240) || res.statusText}`,
          { status: res.status, retryable },
        );
      }

      const data = (await res.json()) as Record<string, unknown>;
      const choices = data.choices as Array<Record<string, unknown>> | undefined;
      const first = choices?.[0] || {};
      const message = (first.message || {}) as Record<string, unknown>;
      const content = normalizeContent(message.content);
      const toolCalls = normalizeToolCalls(message.tool_calls);
      const usage = extractUsage(data, provider);
      const elapsedMs = Date.now() - started;

      return {
        content,
        toolCalls,
        usage,
        model: typeof data.model === 'string' ? data.model : req.model,
        elapsedMs,
        finishReason: typeof first.finish_reason === 'string' ? first.finish_reason : undefined,
      };
    } catch (err) {
      let llmErr: LlmError;
      if (err instanceof LlmError) {
        llmErr = err;
      } else if (err instanceof Error && err.name === 'AbortError') {
        llmErr = new LlmError(`Model call timed out after ${timeoutMs}ms`, { retryable: true });
      } else {
        llmErr = new LlmError(
          `Model call error: ${err instanceof Error ? err.message : String(err)}`,
          { retryable: true },
        );
      }
      lastErr = llmErr;
      if (!llmErr.retryable || attempt === maxAttempts - 1) throw llmErr;
      await sleep(350 * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr || new LlmError('Model call failed', { retryable: false });
}

export function addUsage(
  a: LlmUsage,
  b: LlmUsage,
): LlmUsage {
  return {
    promptTokens: a.promptTokens + b.promptTokens,
    completionTokens: a.completionTokens + b.completionTokens,
    totalTokens: a.totalTokens + b.totalTokens,
    costUsd: a.costUsd + b.costUsd,
  };
}

export function emptyUsage(): LlmUsage {
  return { promptTokens: 0, completionTokens: 0, totalTokens: 0, costUsd: 0 };
}
