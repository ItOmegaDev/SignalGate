import crypto from "crypto";
import { isIP } from "node:net";

/**
 * Shared security primitives for the OmegaProxy control plane.
 *
 * Rules:
 * - Tokens are generated with a CSPRNG and never derived from user input.
 * - Only SHA-256 hashes of tunnel/agent tokens are persisted.
 * - Secret comparisons are constant-time.
 */

export const TOKEN_PREFIX = "edg_tok_";
export const MIN_API_KEY_LENGTH = 24;
export const TOKEN_HASH_LENGTH = 64; // SHA-256 hex

export const ALLOWED_COLLECTIONS = new Set([
  "tunnels",
  "traffic_logs",
  "users",
  "rate_limit_rules",
  "certificates",
]);

const SECRET_KEY_PATTERN = /(api[_-]?key|token|secret|password|passwd|private[_-]?key|auth[_-]?pass)/i;
const RESERVED_SUBDOMAINS = new Set(["www", "api", "admin", "internal", "mail", "root"]);

/** Generates a 256-bit tunnel/agent token, e.g. `edg_tok_<64 hex chars>`. */
export function generateToken(): string {
  return TOKEN_PREFIX + crypto.randomBytes(32).toString("hex");
}

/** Returns the SHA-256 hex digest used for at-rest token storage. */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Constant-time comparison of two secrets. Both values are hashed first so the
 * comparison does not leak their length.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const left = crypto.createHash("sha256").update(a, "utf8").digest();
  const right = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(left, right);
}

/** Extracts a bearer token from an Authorization header. */
export function extractBearer(header: string | undefined | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+([A-Za-z0-9._~+/=-]+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

/**
 * Normalizes and validates a tunnel subdomain (a single DNS label).
 * Returns null when the value is not safe to use as a routing key.
 */
export function validateSubdomain(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const candidate = value.trim().toLowerCase();
  if (candidate.length < 1 || candidate.length > 63) return null;
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(candidate)) return null;
  if (RESERVED_SUBDOMAINS.has(candidate)) return null;
  return candidate;
}

/** Returns true when `name` is one of the collections the control plane may touch. */
export function isAllowedCollection(name: unknown): name is string {
  return typeof name === "string" && ALLOWED_COLLECTIONS.has(name);
}

/**
 * Recursively removes credential-like fields from a document before it leaves
 * the server. Used by the read-only admin/collection APIs.
 */
export function redactSecrets<T>(value: T, depth = 0): T {
  if (depth > 6 || value === null || typeof value !== "object") return value;

  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item, depth + 1)) as unknown as T;
  }

  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEY_PATTERN.test(key)) {
      if (key === "token_last4" || key === "api_key_last4") {
        output[key] = item;
      }
      continue;
    }
    output[key] = redactSecrets(item, depth + 1);
  }
  return output as T;
}

/** Validates an IP address provided by the client (for the rate-limit whitelist). */
export function isValidIp(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const v = value.trim();
  if (!v) return false;
  // The Node runtime implements full RFC 4291/791 validation; no hand-rolled
  // IPv6 parser that silently accepts compressed garbage like "1::2::3".
  return isIP(v) !== 0;
}

export interface ApiUser {
  name: string;
  key: string;
  role: "admin" | "viewer";
}

/**
 * Parses EDGEPROXY_API_KEYS: comma-separated `name:key[:role]` entries.
 * Keys must be URL-safe and at least MIN_API_KEY_LENGTH chars. Invalid entries
 * are dropped so a typo cannot create an empty-credential account.
 */
export function parseApiUsers(raw: string | undefined): ApiUser[] {
  if (!raw) return [];
  const users: ApiUser[] = [];
  const seen = new Set<string>();
  for (const entry of raw.split(",")) {
    const parts = entry.trim().split(":");
    if (parts.length < 2) continue;
    const [name, key, roleRaw] = parts;
    if (!name || !/^[A-Za-z0-9._-]{1,64}$/.test(name)) continue;
    if (!key || key.length < MIN_API_KEY_LENGTH || !/^[A-Za-z0-9._~-]+$/.test(key)) continue;
    if (seen.has(name)) continue;
    const role = roleRaw === "viewer" ? "viewer" : "admin";
    seen.add(name);
    users.push({ name, key, role });
  }
  return users;
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Decodes an RFC 4648 base32 secret (spaces, padding and case ignored). */
export function base32Decode(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/[\s=]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) throw new Error("Invalid base32 secret");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** Generates an RFC 6238 TOTP code (HMAC-SHA1, 30 s step, 6 digits). */
export function generateTotp(secret: string, timestampMs = Date.now()): string {
  const key = base32Decode(secret);
  const counter = Math.floor(timestampMs / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const digest = crypto.createHmac("sha1", key).update(buf).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    (digest[offset + 1] << 16) |
    (digest[offset + 2] << 8) |
    digest[offset + 3];
  return String(binary % 1_000_000).padStart(6, "0");
}

/** Verifies a TOTP code with a +/-1 step (30 s) clock skew window. */
export function verifyTotp(
  secret: string,
  code: unknown,
  timestampMs = Date.now(),
  window = 1,
): boolean {
  if (typeof code !== "string" || !/^\d{6}$/.test(code.trim())) return false;
  const candidate = Buffer.from(code.trim(), "utf8");
  let key: Buffer;
  try {
    key = base32Decode(secret);
  } catch {
    return false;
  }
  if (key.length < 10) return false;
  for (let offset = -window; offset <= window; offset++) {
    const expected = Buffer.from(generateTotp(secret, timestampMs + offset * 30_000), "utf8");
    if (expected.length === candidate.length && crypto.timingSafeEqual(expected, candidate)) {
      return true;
    }
  }
  return false;
}
