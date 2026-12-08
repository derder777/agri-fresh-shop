import { handleRequest } from './handler.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return handleRequest(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};