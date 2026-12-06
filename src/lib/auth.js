export const PBKDF2_ITERATIONS = 100000;
const SALT_BYTES = 16;
const HASH_BYTES = 32;
const TOKEN_BYTES = 32;

const textEncoder = new TextEncoder();

function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toBase64Url(bytes) {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function toHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function timingSafeEqual(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array)) return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function derivePbkdf2Bits(password, salt, iterations) {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256'
    },
    keyMaterial,
    HASH_BYTES * 8
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('Password must be a non-empty string');
  }
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const derived = await derivePbkdf2Bits(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(derived)}`;
}

export async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 4) return false;
  const [scheme, iterStr, saltB64, hashB64] = parts;
  if (scheme !== 'pbkdf2_sha256') return false;
  const iterations = Number(iterStr);
  if (!Number.isInteger(iterations) || iterations !== PBKDF2_ITERATIONS) {
    return false;
  }

  let salt;
  let expected;
  try {
    salt = fromBase64(saltB64);
    expected = fromBase64(hashB64);
  } catch {
    return false;
  }

  if (salt.length !== SALT_BYTES || expected.length !== HASH_BYTES) {
    return false;
  }

  const actual = await derivePbkdf2Bits(password, salt, iterations);
  return timingSafeEqual(actual, expected);
}

export function generateSessionToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
  return toBase64Url(bytes);
}

export async function hashSessionToken(token) {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(token));
  return toHex(new Uint8Array(digest));
}

export async function createSession(sql, { userId, ip = null, userAgent = null }) {
  const token = generateSessionToken();
  const tokenHash = await hashSessionToken(token);
  await sql`
    INSERT INTO sessions (token_hash, user_id, expires_at, ip, user_agent)
    VALUES (
      ${tokenHash},
      ${userId},
      now() + interval '12 hours',
      ${ip}::inet,
      ${userAgent ? userAgent.slice(0, 512) : null}
    )
  `;
  return { token, tokenHash };
}

export async function lookupSession(sql, token) {
  if (typeof token !== 'string' || !token) return null;
  const tokenHash = await hashSessionToken(token);

  const rows = await sql`
    SELECT
      s.token_hash,
      s.expires_at,
      s.last_seen,
      (s.expires_at <= now() OR s.last_seen <= now() - interval '8 hours') AS is_expired,
      u.id,
      u.username::text AS username,
      u.full_name,
      u.email::text AS email,
      u.role,
      u.is_active,
      u.must_change_pw
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash}
    LIMIT 1
  `;

  if (rows.length === 0) return null;
  const row = rows[0];

  if (row.is_expired || !row.is_active) {
    await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`;
    return null;
  }

  await sql`
    UPDATE sessions
    SET last_seen = now()
    WHERE token_hash = ${tokenHash}
  `;

  return {
    tokenHash: row.token_hash,
    user: {
      id: row.id,
      username: row.username,
      full_name: row.full_name,
      email: row.email,
      role: row.role,
      is_active: row.is_active,
      must_change_pw: row.must_change_pw
    }
  };
}

export async function deleteSession(sql, tokenHash) {
  await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`;
}

export async function deleteUserSessions(sql, userId) {
  await sql`DELETE FROM sessions WHERE user_id = ${userId}`;
}

export function generateTempPassword(length = 14) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
  const out = [];
  const random = crypto.getRandomValues(new Uint32Array(length));
  for (let i = 0; i < length; i++) {
    out.push(alphabet[random[i] % alphabet.length]);
  }
  return out.join('');
}
