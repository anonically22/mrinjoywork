import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PBKDF2_ITERATIONS,
  generateTempPassword,
  hashPassword,
  timingSafeEqual,
  verifyPassword
} from '../src/lib/auth.js';

test('hashPassword and verifyPassword round trip', async () => {
  const password = 'MRINJOY-secure-passphrase-2026';
  const stored = await hashPassword(password);

  assert.match(stored, new RegExp(`^pbkdf2_sha256\\$${PBKDF2_ITERATIONS}\\$[^$]+\\$[^$]+$`));
  assert.equal(await verifyPassword(password, stored), true);
});

test('verifyPassword rejects wrong password', async () => {
  const stored = await hashPassword('CorrectPassphrase1234!');
  assert.equal(await verifyPassword('WrongPassphrase1234!', stored), false);
  assert.equal(await verifyPassword('', stored), false);
});

test('verifyPassword rejects malformed or tampered hashes', async () => {
  const stored = await hashPassword('AnotherSecurePass1234');
  const parts = stored.split('$');
  const tampered = `${parts[0]}$${parts[1]}$${parts[2]}$${'A'.repeat(43)}=`;

  assert.equal(await verifyPassword('AnotherSecurePass1234', tampered), false);
  assert.equal(await verifyPassword('AnotherSecurePass1234', 'bad-format'), false);
  assert.equal(
    await verifyPassword('AnotherSecurePass1234', `pbkdf2_sha256$1000$${parts[2]}$${parts[3]}`),
    false
  );
});

test('timingSafeEqual compares byte arrays accurately', () => {
  const a = new Uint8Array([1, 2, 3, 4]);
  const b = new Uint8Array([1, 2, 3, 4]);
  const c = new Uint8Array([1, 2, 3, 5]);
  const d = new Uint8Array([1, 2, 3]);

  assert.equal(timingSafeEqual(a, b), true);
  assert.equal(timingSafeEqual(a, c), false);
  assert.equal(timingSafeEqual(a, d), false);
});

test('generateTempPassword returns 14-char string by default', () => {
  const pw = generateTempPassword();
  assert.equal(pw.length, 14);
});
