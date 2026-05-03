const SECRET_KEY_NAME =
  /(api[_-]?key|token|secret|password|passwd|pwd|authorization|auth|credential|database[_-]?url|db[_-]?url|private[_-]?key|client[_-]?secret)/i;

const ASSIGNMENT_PATTERN =
  /\b([A-Z0-9_.-]*(?:API[_-]?KEY|TOKEN|SECRET|PASSWORD|PASSWD|PASSWORD|PASS|PWD|AUTHORIZATION|AUTH|CREDENTIAL|DATABASE[_-]?URL|DB[_-]?URL|PRIVATE[_-]?KEY|CLIENT[_-]?SECRET)[A-Z0-9_.-]*)\s*([:=])\s*(['"]?)([^\s'",;]+)/gi;

const PROVIDER_TOKEN_PATTERNS: Array<[RegExp, string]> = [
  [/\bsk-[A-Za-z0-9_-]{16,}\b/g, "<redacted:secret>"],
  [/\bghp_[A-Za-z0-9_]{20,}\b/g, "<redacted:secret>"],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, "<redacted:secret>"],
  [/\bglpat-[A-Za-z0-9_-]{16,}\b/g, "<redacted:secret>"],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, "<redacted:secret>"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "<redacted:secret>"],
  [/\bnpm_[A-Za-z0-9]{20,}\b/g, "<redacted:secret>"],
  [/\b[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\b/g, "<redacted:jwt>"]
];

export function redactText(text: string): string {
  let redacted = text;

  redacted = redacted.replace(/\x1B\[[0-9;]*m/g, "");
  redacted = redacted.replace(/\b(Bearer)\s+[A-Za-z0-9._~+/-]+=*/gi, "$1 <redacted>");
  redacted = redacted.replace(/\b(Basic)\s+[A-Za-z0-9+/]+=*/gi, "$1 <redacted>");
  redacted = redacted.replace(
    /\b(authorization\s*[:=]\s*)(Bearer|Basic)?\s*['"]?[^'",\s]+['"]?/gi,
    "$1<redacted>"
  );
  redacted = redacted.replace(
    /\b((?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/)([^\s@'"]+)@([^\s'"]+)/gi,
    "$1<redacted>@$3"
  );
  redacted = redacted.replace(ASSIGNMENT_PATTERN, "$1$2<redacted>");

  for (const [pattern, replacement] of PROVIDER_TOKEN_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }

  return redacted;
}

export function redactUnknown<T>(value: T): T {
  if (typeof value === "string") {
    return redactText(value) as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactUnknown(item)) as T;
  }

  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      output[key] = SECRET_KEY_NAME.test(key) ? "<redacted>" : redactUnknown(nestedValue);
    }
    return output as T;
  }

  return value;
}
