import fs from 'node:fs';
import path from 'node:path';
import { createCliSql, rootDir } from './neon-client.mjs';

const migrationsDir = path.join(rootDir, 'db', 'migrations');

/**
 * Split a SQL file into individual statements while respecting single quotes,
 * double quotes, line/block comments, and dollar-quoted blocks.
 */
function splitSqlStatements(sql) {
  const statements = [];
  let current = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;
  let dollarTag = null;

  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      current += ch;
      if (ch === '\n') inLineComment = false;
      i++;
      continue;
    }

    if (inBlockComment) {
      current += ch;
      if (ch === '*' && next === '/') {
        current += '/';
        inBlockComment = false;
        i += 2;
        continue;
      }
      i++;
      continue;
    }

    if (dollarTag !== null) {
      if (sql.startsWith(dollarTag, i)) {
        current += dollarTag;
        i += dollarTag.length;
        dollarTag = null;
        continue;
      }
      current += ch;
      i++;
      continue;
    }

    if (inSingle) {
      current += ch;
      if (ch === "'" && next === "'") {
        current += "'";
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }

    if (inDouble) {
      current += ch;
      if (ch === '"' && next === '"') {
        current += '"';
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }

    if (ch === '-' && next === '-') {
      current += '--';
      inLineComment = true;
      i += 2;
      continue;
    }

    if (ch === '/' && next === '*') {
      current += '/*';
      inBlockComment = true;
      i += 2;
      continue;
    }

    if (ch === "'") {
      current += ch;
      inSingle = true;
      i++;
      continue;
    }

    if (ch === '"') {
      current += ch;
      inDouble = true;
      i++;
      continue;
    }

    if (ch === '$') {
      const match = sql.slice(i).match(/^\$[A-Za-z_0-9]*\$/);
      if (match) {
        dollarTag = match[0];
        current += dollarTag;
        i += dollarTag.length;
        continue;
      }
    }

    if (ch === ';') {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      i++;
      continue;
    }

    current += ch;
    i++;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function main() {
  const sql = createCliSql();

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b, 'en'));

  if (files.length === 0) {
    console.log('No migration files found.');
    return;
  }

  await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name        text PRIMARY KEY,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )
  `;

  const appliedRows = await sql`SELECT name FROM schema_migrations`;
  const applied = new Set(appliedRows.map((r) => r.name));

  let appliedCount = 0;
  for (const file of files) {
    if (applied.has(file)) {
      console.log(`Skipping ${file} (already applied)`);
      continue;
    }

    const sqlText = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const statements = splitSqlStatements(sqlText);

    try {
      await sql.transaction((tx) => [
        ...statements.map((stmt) => tx.query(stmt)),
        tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file])
      ]);
      console.log(`Applied ${file} (${statements.length} statements)`);
      appliedCount++;
    } catch (err) {
      throw new Error(`Migration ${file} failed: ${err.message}`, { cause: err });
    }
  }

  const [typeCountRow] = await sql`SELECT count(*)::int AS count FROM ip_types`;
  const [statusCountRow] = await sql`SELECT count(*)::int AS count FROM ip_statuses`;
  console.log(
    `Done. Applied ${appliedCount} migration(s). ip_types=${typeCountRow.count}, ip_statuses=${statusCountRow.count}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
