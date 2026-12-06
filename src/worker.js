export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return Response.json({ ok: true });
    }

    if (url.pathname.startsWith('/api/')) {
      return Response.json(
        { error: 'not_found', message: 'API route not found.' },
        { status: 404 }
      );
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  }
};
