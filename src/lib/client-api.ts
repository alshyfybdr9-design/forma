export type ApiErrorPayload = {
  code: string;
  message: string;
  details?: unknown;
};

export class ClientApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ClientApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function parseApiError(response: Response): Promise<ClientApiError> {
  let payload: { error?: ApiErrorPayload } | null = null;
  try {
    payload = (await response.json()) as { error?: ApiErrorPayload };
  } catch {
    // Non-JSON error response.
  }
  const error = payload?.error;
  return new ClientApiError(
    error?.code ?? "INTERNAL_ERROR",
    error?.message ?? `Request failed with status ${response.status}.`,
    response.status,
    error?.details,
  );
}

export async function requestJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) throw await parseApiError(response);
  return (await response.json()) as T;
}

export function errorDetails(error: unknown): Record<string, unknown> | null {
  if (!(error instanceof ClientApiError)) return null;
  if (!error.details || typeof error.details !== "object") return null;
  return error.details as Record<string, unknown>;
}
