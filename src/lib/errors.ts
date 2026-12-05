export function createErrorRefId(): string {
  const part1 = Math.random().toString(36).slice(2, 6).toUpperCase();
  const part2 = Date.now().toString(36).slice(-4).toUpperCase();
  return `CB-${part1}-${part2}`;
}

export interface FriendlyError {
  message: string;
  retryable: boolean;
  refId: string;
}

/**
 * Maps raw technical, network, auth, or payment errors into safe, plain-English
 * messages without leaking stack traces, SQL errors, or internal server details.
 */
export function mapErrorToUserMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again."
): FriendlyError {
  const refId = createErrorRefId();
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
      ? error
      : "";
  const lower = raw.toLowerCase();

  if (lower.includes("offline") || lower.includes("failed to fetch") || lower.includes("network")) {
    return {
      message: "You appear to be offline or the network dropped. Check your connection and retry.",
      retryable: true,
      refId,
    };
  }
  if (lower.includes("rate limit") || lower.includes("too many requests") || lower.includes("429")) {
    return {
      message: "You're moving too fast! Please wait a few seconds and try again.",
      retryable: true,
      refId,
    };
  }
  if (lower.includes("cancel") || lower.includes("access_denied")) {
    return {
      message: "Action was cancelled before completion. No credits were charged.",
      retryable: true,
      refId,
    };
  }
  if (lower.includes("timeout") || lower.includes("timed out") || lower.includes("expired")) {
    return {
      message: "The request timed out. Please try again.",
      retryable: true,
      refId,
    };
  }
  if (lower.includes("duplicate") || lower.includes("already processed")) {
    return {
      message: "This payment event was already processed — your balance is up to date.",
      retryable: false,
      refId,
    };
  }
  if (lower.includes("invalid signature") || lower.includes("unauthorized")) {
    return {
      message: "Security verification failed. Please refresh and try again.",
      retryable: false,
      refId,
    };
  }
  if (lower.includes("profanity") || lower.includes("blocked language")) {
    return {
      message: "Please keep usernames and Royal Decrees friendly and clean.",
      retryable: false,
      refId,
    };
  }
  if (lower.includes("already exists") || lower.includes("already registered")) {
    return {
      message: "An account with that username or email already exists.",
      retryable: false,
      refId,
    };
  }
  if (lower.includes("invalid login") || lower.includes("incorrect password")) {
    return {
      message: "Invalid email or password. Please double-check and try again.",
      retryable: true,
      refId,
    };
  }

  return {
    message: fallback,
    retryable: true,
    refId,
  };
}

export function logStructuredError(
  context: string,
  error: unknown,
  refId?: string
): string {
  const id = refId ?? createErrorRefId();
  const detail =
    error instanceof Error
      ? { name: error.name, message: error.message }
      : { message: String(error) };
  console.error(
    JSON.stringify({
      level: "error",
      refId: id,
      context,
      timestamp: new Date().toISOString(),
      ...detail,
    })
  );
  return id;
}
