export function authErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;

  const direct = "code" in error ? (error as { code?: unknown }).code : undefined;
  if (typeof direct === "string") return direct;

  const body = (error as { body?: unknown }).body;
  if (typeof body === "object" && body !== null && "code" in body) {
    const code = (body as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }

  return null;
}

export function authErrorMessage(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;

  const direct = "message" in error ? (error as { message?: unknown }).message : undefined;
  if (typeof direct === "string" && direct.length > 0) return direct;

  const body = (error as { body?: unknown }).body;
  if (typeof body === "object" && body !== null && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) return message;
  }

  return null;
}
