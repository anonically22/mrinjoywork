import { neon } from '@neondatabase/serverless';

export function db(env) {
  if (!env?.NEON_DATABASE_URL) {
    throw new Error('NEON_DATABASE_URL is not configured');
  }
  return neon(env.NEON_DATABASE_URL);
}
