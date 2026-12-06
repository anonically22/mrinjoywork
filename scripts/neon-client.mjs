import dns from 'node:dns';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon, neonConfig } from '@neondatabase/serverless';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const rootDir = path.resolve(__dirname, '..');

export function loadDevVars() {
  const devVarsPath = path.join(rootDir, '.dev.vars');
  if (!fs.existsSync(devVarsPath)) return;
  const content = fs.readFileSync(devVarsPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const fallbackResolver = new dns.Resolver();
fallbackResolver.setServers(['1.1.1.1', '1.0.0.1']);

function resolveIpv4Via1111(hostname) {
  return new Promise((resolve, reject) => {
    fallbackResolver.resolve4(hostname, (err, addresses) => {
      if (err || !addresses?.length) {
        reject(err || new Error(`No A record for ${hostname}`));
      } else {
        resolve(addresses[0]);
      }
    });
  });
}

function httpsFetchWithIp(urlStr, init = {}, resolvedIp) {
  const u = new URL(urlStr);
  const headers = {};
  if (init.headers) {
    const h = new Headers(init.headers);
    for (const [k, v] of h.entries()) {
      headers[k] = v;
    }
  }
  headers.host = u.host;

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        host: resolvedIp,
        port: u.port || 443,
        path: u.pathname + u.search,
        method: init.method || 'GET',
        headers,
        servername: u.hostname
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          const resHeaders = new Headers();
          for (const [k, v] of Object.entries(res.headers)) {
            if (Array.isArray(v)) {
              for (const item of v) resHeaders.append(k, item);
            } else if (v !== undefined) {
              resHeaders.set(k, v);
            }
          }
          resolve(new Response(buf, { status: res.statusCode || 500, headers: resHeaders }));
        });
      }
    );
    req.on('error', reject);
    if (init.body) {
      req.write(init.body);
    }
    req.end();
  });
}

async function fetchWithDnsFallback(url, init) {
  try {
    return await globalThis.fetch(url, init);
  } catch (err) {
    const code = err?.cause?.code || err?.code;
    if (code !== 'ENOTFOUND' && code !== 'EAI_AGAIN') {
      throw err;
    }
    const u = new URL(url);
    const ip = await resolveIpv4Via1111(u.hostname);
    return httpsFetchWithIp(url, init, ip);
  }
}

export function createCliSql() {
  loadDevVars();
  const databaseUrl = (process.env.NEON_DATABASE_URL || '').trim();
  if (!databaseUrl) {
    console.error('Error: NEON_DATABASE_URL is not set in environment or .dev.vars');
    process.exit(1);
  }
  if (!/^postgres(ql)?:\/\//i.test(databaseUrl)) {
    console.error(
      'Error: NEON_DATABASE_URL must start with postgresql:// or postgres:// (do not include "psql " prefix).'
    );
    process.exit(1);
  }

  neonConfig.fetchFunction = fetchWithDnsFallback;
  return neon(databaseUrl);
}
