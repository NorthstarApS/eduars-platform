// Removes links, tokens and keys from text that ends up in logs, error columns or the database.
export function redactSecrets(text: string, knownSecrets: string[] = []): string {
  let out = text;
  for (const secret of knownSecrets) if (secret) out = out.replaceAll(secret, "[REDACTED]");
  return out
    .replace(/https?:\/\/[^\s"'<>\\]+/gi, "[REDACTED_LINK]")
    .replace(/xkeysib-[\w-]+/gi, "[REDACTED]")
    .replace(/\bBearer\s+[\w.~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[REDACTED]")
    .replace(/\b(token|api[-_]?key|secret|password)(["']?\s*[=:]\s*["']?)[^\s"'&,;}]+/gi, "$1$2[REDACTED]");
}
