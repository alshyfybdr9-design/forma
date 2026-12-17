import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, readJsonBody, stringField } from "@/lib/api";
import { AppError, toApiError } from "@/lib/errors";
import { getProject, assertProjectId } from "@/lib/projects/repository";
import { runProjectOperation } from "@/lib/ai/execute";
import { getAIProvider } from "@/lib/ai";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getLocale } from "@/lib/i18n";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase, user } = await requireApiUser();
    const { id } = await params;
    const projectId = assertProjectId(id);
    const project = await getProject(supabase, projectId, user.id);
    const body = await readJsonBody(request);
    const prompt = stringField(body, "prompt", 2000);

    if (prompt && prompt.length > 2000) {
      throw new AppError("INVALID_INPUT", "Requests are limited to 2000 characters.", 400);
    }

    await enforceRateLimit(supabase, {
      key: `chat:${user.id}`,
      ...RATE_LIMITS.chat,
    });

    // Resolve the provider before opening the stream so configuration errors
    // return a normal JSON response instead of an SSE error frame.
    const provider = getAIProvider();
    const locale = await getLocale();
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let open = true;

        const write = (chunk: string) => {
          if (!open) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            open = false;
          }
        };

        const emit = (event: { type: string } & Record<string, unknown>) => {
          write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
        };

        const heartbeat = setInterval(() => write(": keepalive\n\n"), 15_000);

        void runProjectOperation({
          supabase,
          project,
          userId: user.id,
          prompt: prompt ?? undefined,
          locale,
          signal: request.signal,
          provider,
          emit: (event) => emit(event as { type: string } & Record<string, unknown>),
        })
          .catch((error: unknown) => {
            if (request.signal.aborted) return;
            const { body: payload } = toApiError(error);
            emit({
              type: "error",
              code: payload.error.code,
              message: payload.error.message,
              details: payload.error.details,
            });
          })
          .finally(() => {
            clearInterval(heartbeat);
            if (open) {
              try {
                controller.close();
              } catch {
                // The client already closed the connection.
              }
            }
            open = false;
          });
      },
      cancel() {
        // The provider receives request.signal and aborts the upstream stream.
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
