import { handleAuthRoutes } from './api/auth.js';
import { handleUsersRoutes } from './api/users.js';
import { db } from './lib/db.js';
import { error, json } from './lib/http.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return json({ ok: true });
    }

    if (url.pathname.startsWith('/api/')) {
      try {
        const sql = db(env);

        const authRes = await handleAuthRoutes(request, url, env, sql);
        if (authRes) return authRes;

        const usersRes = await handleUsersRoutes(request, url, env, sql);
        if (usersRes) return usersRes;

        return error(404, 'not_found', 'API route not found.');
      } catch (err) {
        console.error('API error:', err);
        return error(500, 'internal_error', 'An unexpected error occurred.');
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  }
};
