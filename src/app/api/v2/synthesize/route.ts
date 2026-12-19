import { getProviderInfoV2 } from '@/lib/v2/policy';
import { runSynthesisPhase } from '@/lib/v2/synthesis';
import type { RunEvent } from '@/lib/v2/types';

export const maxDuration = 60;

const SSE_HEADERS: Record<string, string> = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
};

export async function POST() {
  const provider = getProviderInfoV2();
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
        emit({ type: 'hello', phase: 'synthesis', provider });
        if (provider.provider === 'none') {
          emit({ type: 'error', message: provider.notes });
          emit({ type: 'phase_complete', phase: 'synthesis', result: null });
          return;
        }
        const result = await runSynthesisPhase({ provider, onEvent: emit });
        emit({ type: 'done', phase: 'synthesis', runId: result.runId });
      } catch (err) {
        emit({ type: 'error', message: err instanceof Error ? err.message : 'Synthesis failed unexpectedly.' });
        emit({ type: 'phase_complete', phase: 'synthesis', result: null });
      } finally {
        safeClose();
      }
    },
  });
  return new Response(stream, { headers: SSE_HEADERS });
}
