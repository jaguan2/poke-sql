/** Catch values are unknown: string rejections also need a visible message. */
export function errorMessage(cause: unknown, fallback: string): string {
  const message = cause instanceof Error ? cause.message : typeof cause === "string" ? cause : "";
  return message.trim() ? message : fallback;
}
