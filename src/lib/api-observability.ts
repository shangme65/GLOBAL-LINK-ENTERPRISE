import { randomUUID } from "crypto";

type ApiErrorContext = {
  requestId: string;
  route: string;
  operation: string;
  shipmentId?: string;
};

function redact(value: string) {
  return value
    .replace(/(Bearer\s+)\S+/gi, "$1[REDACTED]")
    .replace(
      /(api[_-]?key|secret|token|password)(["'=:\s]+)([^,\s;&]+)/gi,
      "$1$2[REDACTED]"
    );
}

export function getApiRequestId(request?: Request) {
  const incoming = request?.headers.get("x-request-id")?.trim();

  if (incoming && incoming.length <= 128) {
    return incoming;
  }

  return randomUUID();
}

export function reportApiError(
  context: ApiErrorContext,
  error: unknown
) {
  const normalizedError =
    error instanceof Error
      ? {
          name: error.name,
          message: redact(error.message),
        }
      : { name: "UnknownError", message: redact(String(error)) };

  console.error(
    JSON.stringify({
      severity: "error",
      event: "api_error",
      timestamp: new Date().toISOString(),
      ...context,
      error: normalizedError,
    })
  );
}
