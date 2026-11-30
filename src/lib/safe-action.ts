import "server-only";

export type ActionResult<T> = {
  data?: T;
  error?: string;
};

/**
 * Wraps Server Actions to catch raw PostgreSQL / Drizzle exceptions,
 * log full diagnostics server-side with a correlation ref, and return
 * sanitized, user-friendly domain error messages.
 */
export async function safeActionHandler<T>(
  action: () => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const data = await action();
    return { data };
  } catch (err: unknown) {
    const errorId = crypto.randomUUID();
    console.error(`[Internal Error ${errorId}]:`, err);

    const pgErr = err as { code?: string; message?: string };

    if (pgErr?.code === "23505") {
      return { error: "A record with this information already exists." };
    }
    if (pgErr?.code === "42501") {
      return { error: "You do not have permission to perform this action." };
    }
    if (pgErr?.code === "23503") {
      return {
        error: "The referenced item (e.g. client, team, or user) no longer exists.",
      };
    }

    if (
      err instanceof Error &&
      (err.message.startsWith("Unauthorized:") ||
        err.message.startsWith("Forbidden:") ||
        err.message.startsWith("Validation:"))
    ) {
      return { error: err.message };
    }

    return {
      error: `An unexpected error occurred. Please quote Ref: ${errorId.slice(0, 8)} to support.`,
    };
  }
}

/**
 * Enforces strict AbortSignal timeouts on downstream HTTP requests
 * (R2, webhooks, external APIs) to prevent server thread exhaustion.
 */
export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 8000,
): Promise<Response> {
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    return await fetch(url, { ...options, signal });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new Error("Downstream service timed out. Please try again later.");
    }
    throw err;
  }
}
