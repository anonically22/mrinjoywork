import readline from 'node:readline/promises';
import { Writable } from 'node:stream';
import { createCliSql } from './neon-client.mjs';
import { hashPassword } from '../src/lib/auth.js';
import { isValidEmail, isValidUsername } from '../src/lib/validate.js';

async function main() {
  const sql = createCliSql();
  const existing = await sql`SELECT id, username::text AS username FROM users WHERE role = 'dev' LIMIT 1`;
  if (existing.length > 0) {
    console.error(`Refusing to run: a dev account (${existing[0].username}) already exists.`);
    process.exit(1);
  }

  let muted = false;
  const mutedOut = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) process.stdout.write(chunk, encoding);
      callback();
    }
  });

  const rl = readline.createInterface({
    input: process.stdin,
    output: mutedOut,
    terminal: true
  });

  async function askHidden(prompt) {
    process.stdout.write(prompt);
    muted = true;
    try {
      const value = await rl.question('');
      process.stdout.write('\n');
      return value;
    } finally {
      muted = false;
    }
  }

  try {
    const username = (await rl.question('Username: ')).trim();
    if (!isValidUsername(username)) {
      console.error('Invalid username (use 2-40 letters, numbers, ., _, -).');
      process.exit(1);
    }

    const fullName = (await rl.question('Full name: ')).trim();
    if (!fullName) {
      console.error('Full name is required.');
      process.exit(1);
    }

    const email = (await rl.question('Email: ')).trim();
    if (!isValidEmail(email)) {
      console.error('Invalid email address.');
      process.exit(1);
    }

    const password = await askHidden('Password (min 12 chars): ');
    if (password.length < 12) {
      console.error('Password must be at least 12 characters.');
      process.exit(1);
    }

    const confirm = await askHidden('Confirm password: ');
    if (password !== confirm) {
      console.error('Passwords do not match.');
      process.exit(1);
    }

    const passwordHash = await hashPassword(password);
    const [created] = await sql`
      INSERT INTO users (username, full_name, email, password_hash, role, is_active, must_change_pw)
      VALUES (${username}, ${fullName}, ${email}, ${passwordHash}, 'dev', true, false)
      RETURNING id, username::text AS username, email::text AS email, role
    `;

    console.log(`Created dev account: ${created.username} (${created.email}) [${created.id}]`);
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
