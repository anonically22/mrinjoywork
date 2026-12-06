import { handleAuditRoutes } from './api/audit.js';
import { handleAuthRoutes } from './api/auth.js';
import { handleCasesRoutes } from './api/cases.js';
import { handleClientsRoutes } from './api/clients.js';
import { handleDashboardRoutes } from './api/dashboard.js';
import { handleDeadlinesRoutes } from './api/deadlines.js';
import { handleIpTypesRoutes } from './api/ip-types.js';
import { handleNotificationsRoutes } from './api/notifications.js';
import { handleUsersRoutes } from './api/users.js';
import { runDailyReminders } from './jobs/daily-reminders.js';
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

        const dashboardRes = await handleDashboardRoutes(request, url, env, sql);
        if (dashboardRes) return dashboardRes;

        const usersRes = await handleUsersRoutes(request, url, env, sql);
        if (usersRes) return usersRes;

        const ipTypesRes = await handleIpTypesRoutes(request, url, env, sql);
        if (ipTypesRes) return ipTypesRes;

        const clientsRes = await handleClientsRoutes(request, url, env, sql);
        if (clientsRes) return clientsRes;

        const casesRes = await handleCasesRoutes(request, url, env, sql);
        if (casesRes) return casesRes;

        const deadlinesRes = await handleDeadlinesRoutes(request, url, env, sql);
        if (deadlinesRes) return deadlinesRes;

        const notifRes = await handleNotificationsRoutes(request, url, env, sql);
        if (notifRes) return notifRes;

        const auditRes = await handleAuditRoutes(request, url, env, sql);
        if (auditRes) return auditRes;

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
  },

  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runDailyReminders(env));
  }
};
