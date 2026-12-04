import {
  handleCreateReport,
  handleDeleteReport,
  handleGetProfile,
  handleHealth,
  handleListReports,
  handleSaveProfile,
  handleUpdateReport,
  handleUploadAvatar,
  type ServerEnv,
} from './server/reportsApi';

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface WorkerEnv extends ServerEnv {
  ASSETS: AssetsFetcher;
}

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function handleApiRequest(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  if (path === '/api/health' && method === 'GET') {
    const result = handleHealth(env);
    return jsonResponse(result.status, result.body);
  }

  if (path === '/api/profile') {
    if (method === 'GET') {
      const result = await handleGetProfile(env);
      return jsonResponse(result.status, result.body);
    }

    if (method === 'PUT') {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return jsonResponse(400, { error: 'Corpo JSON inválido.' });
      }
      const result = await handleSaveProfile(env, body);
      return jsonResponse(result.status, result.body);
    }

    return jsonResponse(405, { error: 'Método não permitido.' });
  }

  if (path === '/api/profile/avatar') {
    if (method === 'POST') {
      const contentType = request.headers.get('content-type') || '';
      const previousAvatar = request.headers.get('x-previous-avatar') || '';
      const bytes = new Uint8Array(await request.arrayBuffer());
      const result = await handleUploadAvatar(
        env,
        contentType,
        bytes,
        previousAvatar
      );
      return jsonResponse(result.status, result.body);
    }

    return jsonResponse(405, { error: 'Método não permitido.' });
  }

  if (path === '/api/reports') {
    if (method === 'GET') {
      const result = await handleListReports(env);
      return jsonResponse(result.status, result.body);
    }

    if (method === 'POST') {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return jsonResponse(400, { error: 'Corpo JSON inválido.' });
      }
      const result = await handleCreateReport(env, body);
      return jsonResponse(result.status, result.body);
    }

    return jsonResponse(405, { error: 'Método não permitido.' });
  }

  const reportByIdMatch = path.match(/^\/api\/reports\/([^/]+)$/);
  if (reportByIdMatch) {
    const id = decodeURIComponent(reportByIdMatch[1]);

    if (method === 'PUT') {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return jsonResponse(400, { error: 'Corpo JSON inválido.' });
      }
      const result = await handleUpdateReport(env, id, body);
      return jsonResponse(result.status, result.body);
    }

    if (method === 'DELETE') {
      const result = await handleDeleteReport(env, id);
      return jsonResponse(result.status, result.body);
    }

    return jsonResponse(405, { error: 'Método não permitido.' });
  }

  return jsonResponse(404, { error: 'Rota da API não encontrada.' });
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};
