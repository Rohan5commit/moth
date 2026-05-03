const REDACTED_SECRET = "[REDACTED_SECRET]";
const REDACTED_TOKEN = "[REDACTED_TOKEN]";
const REDACTED_DATABASE_URL = "[REDACTED_DATABASE_URL]";
const REDACTED_PRIVATE_KEY = "[REDACTED_PRIVATE_KEY]";
const REDACTED_AUTH_HEADER = "[REDACTED_AUTH_HEADER]";
const REDACTED_COOKIE = "[REDACTED_COOKIE]";

const SECRET_KEY_NAME =
  /(api[_-]?key|token|secret|password|passwd|pwd|authorization|auth[_-]?header|credential|database[_-]?url|db[_-]?url|private[_-]?key|client[_-]?secret|cookie|set-cookie)/i;

const ASSIGNMENT_PATTERN =
  /(^|[\s,;])((?:export\s+)?[A-Z0-9_.-]*(?:API[_-]?KEY|TOKEN|SECRET|PASSWORD|PASSWD|PASS|PWD|AUTHORIZATION|AUTH|CREDENTIAL|DATABASE[_-]?URL|DB[_-]?URL|PRIVATE[_-]?KEY|CLIENT[_-]?SECRET)[A-Z0-9_.-]*)(\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s'",;]+)/gim;

const PRIVATE_KEY_PATTERN =
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g;

const DATABASE_URL_PATTERN =
  /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s'"`<>]+/gi;

const AUTHORIZATION_HEADER_PATTERN =
  /\b(authorization\s*[:=]\s*)(?:Bearer\s+[A-Za-z0-9._~+/-]+=*|Basic\s+[A-Za-z0-9+/]+=*|[^\s'",;]+)/gi;

const COOKIE_HEADER_PATTERN = /\b(Set-Cookie|Cookie)(\s*:\s*)[^\r\n]*/gi;

const PROVIDER_TOKEN_PATTERNS: Array<[RegExp, string]> = [
  [/\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{16,}\b/g, REDACTED_SECRET],
  [/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b/g, REDACTED_TOKEN],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, REDACTED_TOKEN],
  [/\bglpat-[A-Za-z0-9_-]{16,}\b/g, REDACTED_TOKEN],
  [/\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g, REDACTED_SECRET],
  [/\bwhsec_[A-Za-z0-9]{16,}\b/g, REDACTED_SECRET],
  [/\bvercel_[A-Za-z0-9]{20,}\b/gi, REDACTED_TOKEN],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, REDACTED_TOKEN],
  [/\bAKIA[0-9A-Z]{16}\b/g, REDACTED_SECRET],
  [/\bnpm_[A-Za-z0-9]{20,}\b/g, REDACTED_TOKEN],
  [/\b[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, REDACTED_TOKEN]
];

export function redactText(text: string): string {
  let redacted = text;

  redacted = redacted.replace(/\x1B\[[0-9;]*m/g, "");
  redacted = redacted.replace(PRIVATE_KEY_PATTERN, REDACTED_PRIVATE_KEY);
  redacted = redacted.replace(DATABASE_URL_PATTERN, REDACTED_DATABASE_URL);
  redacted = redacted.replace(COOKIE_HEADER_PATTERN, `$1$2${REDACTED_COOKIE}`);
  redacted = redacted.replace(AUTHORIZATION_HEADER_PATTERN, `$1${REDACTED_AUTH_HEADER}`);
  redacted = redacted.replace(/\bBearer\s+[A-Za-z0-9._~+/-]{8,}=*/gi, `Bearer ${REDACTED_TOKEN}`);
  redacted = redacted.replace(/\bBasic\s+[A-Za-z0-9+/]{8,}=*/gi, `Basic ${REDACTED_AUTH_HEADER}`);
  redacted = redacted.replace(ASSIGNMENT_PATTERN, (_match, prefix: string, key: string, separator: string) => {
    return `${prefix}${key}${separator}${placeholderForKey(key)}`;
  });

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
      output[key] = SECRET_KEY_NAME.test(key) ? placeholderForKey(key) : redactUnknown(nestedValue);
    }
    return output as T;
  }

  return value;
}

function placeholderForKey(key: string): string {
  const normalizedKey = key.toLowerCase();

  if (/database[_-]?url|db[_-]?url/.test(normalizedKey)) {
    return REDACTED_DATABASE_URL;
  }
  if (/private[_-]?key/.test(normalizedKey)) {
    return REDACTED_PRIVATE_KEY;
  }
  if (/authorization|auth[_-]?header/.test(normalizedKey)) {
    return REDACTED_AUTH_HEADER;
  }
  if (/cookie|set-cookie/.test(normalizedKey)) {
    return REDACTED_COOKIE;
  }
  if (/token/.test(normalizedKey)) {
    return REDACTED_TOKEN;
  }

  return REDACTED_SECRET;
}
