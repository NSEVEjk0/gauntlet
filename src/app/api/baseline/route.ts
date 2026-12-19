import { getProviderInfo } from '@/lib/config';
import { runBaseline } from '@/lib/attack';
import type { RunEvent } from '@/lib/types';

export const maxDuration = 60;

const SSE_HEADERS: Record<string, string> = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
};

export async function POST(req: Request) {
  const provider = getProviderInfo();
  let seedBase: number | undefined;
  try {
    const body = (await req.json()) as { seedBase?: number };
    if (typeof body?.seedBase === 'number' && Number.isFinite(body.seedBase)) seedBase = body.seedBase;
  } catch {
    /* optional */
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const safeClose = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          /* ignore */
        }
      };
      const emit = (event: RunEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          closed = true;
        }
      };
      try {
        emit({ type: 'hello', phase: 'baseline', provider });
        if (provider.provider === 'none') {
          emit({ type: 'error', message: provider.notes });
          emit({ type: 'phase_complete', phase: 'baseline', result: null });
          return;
        }
        const result = await runBaseline({ provider, onEvent: emit, seedBase });
        emit({ type: 'done', phase: 'baseline' });
        void result;
      } catch (err) {
        emit({
          type: 'error',
          message: err instanceof Error ? err.message : 'Baseline run failed.',
        });
        emit({ type: 'phase_complete', phase: 'baseline', result: null });
      } finally {
        safeClose();
      }
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
