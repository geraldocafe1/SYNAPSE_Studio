import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');
const WORKSPACES_DIR = path.join(__dirname, 'workspaces');
const PORT = Number(process.env.PORT || 3456);
const HOST = process.env.HOST || '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

await fs.mkdir(WORKSPACES_DIR, { recursive: true });

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

async function readBody(req, maxBytes = 10 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new Error('Payload excede o limite permitido');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf-8');
  return raw ? JSON.parse(raw) : {};
}

function sanitizeId(raw) {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'workspace';
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;

  // List workspaces
  if (pathname === '/api/workspaces' && req.method === 'GET') {
    const entries = await fs.readdir(WORKSPACES_DIR, { withFileTypes: true });
    const list = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      const filePath = path.join(WORKSPACES_DIR, entry.name);
      try {
        const stat = await fs.stat(filePath);
        const content = JSON.parse(await fs.readFile(filePath, 'utf-8'));
        list.push({
          id: entry.name.replace(/\.json$/, ''),
          name: content.name || entry.name.replace(/\.json$/, ''),
          nodesCount: Array.isArray(content.nodes) ? content.nodes.length : 0,
          edgesCount: Array.isArray(content.edges) ? content.edges.length : 0,
          scenesCount: Array.isArray(content.scenes) ? content.scenes.length : 0,
          updatedAt: content.updatedAt || stat.mtime.toISOString(),
        });
      } catch {
        // Ignore corrupted files
      }
    }
    list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return sendJson(res, 200, { workspaces: list });
  }

  // Get workspace by ID
  if (pathname.startsWith('/api/workspaces/') && req.method === 'GET') {
    const id = sanitizeId(decodeURIComponent(pathname.slice('/api/workspaces/'.length)));
    const filePath = path.join(WORKSPACES_DIR, `${id}.json`);
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      return sendJson(res, 200, JSON.parse(content));
    } catch {
      return sendJson(res, 404, { error: 'Workspace não encontrado' });
    }
  }

  // Save workspace by ID
  if (pathname.startsWith('/api/workspaces/') && req.method === 'PUT') {
    const id = sanitizeId(decodeURIComponent(pathname.slice('/api/workspaces/'.length)));
    const body = await readBody(req);
    const payload = {
      ...body,
      id,
      updatedAt: new Date().toISOString(),
    };
    const filePath = path.join(WORKSPACES_DIR, `${id}.json`);
    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), 'utf-8');
    return sendJson(res, 200, { ok: true, id, updatedAt: payload.updatedAt });
  }

  // Delete workspace by ID
  if (pathname.startsWith('/api/workspaces/') && req.method === 'DELETE') {
    const id = sanitizeId(decodeURIComponent(pathname.slice('/api/workspaces/'.length)));
    const filePath = path.join(WORKSPACES_DIR, `${id}.json`);
    try {
      await fs.unlink(filePath);
      return sendJson(res, 200, { ok: true, id });
    } catch {
      return sendJson(res, 404, { error: 'Workspace não encontrado' });
    }
  }

  // Local AI Proxy (Ollama / OpenAI-compatible) to avoid browser CORS issues
  if (pathname === '/api/ai/proxy' && req.method === 'POST') {
    try {
      const { endpoint, apiKey, model, prompt, systemPrompt, provider } = await readBody(req);
      if (!endpoint || !prompt) {
        return sendJson(res, 400, { error: 'Parâmetros endpoint e prompt são obrigatórios' });
      }
      const parsed = new URL(endpoint);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return sendJson(res, 400, { error: 'Protocolo inválido' });
      }

      if (provider === 'ollama') {
        const upstream = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: model || 'llama3.2',
            prompt: systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt,
            stream: false,
          }),
        });
        const data = await upstream.json();
        if (!upstream.ok) {
          return sendJson(res, upstream.status, { error: data.error || 'Erro ao consultar Ollama' });
        }
        return sendJson(res, 200, { text: data.response || data.message?.content || '' });
      }

      // OpenAI-compatible chat completions
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: model || 'gpt-4o-mini',
          messages: [
            ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
            { role: 'user', content: prompt },
          ],
          temperature: 0.7,
        }),
      });
      const data = await upstream.json();
      if (!upstream.ok) {
        return sendJson(res, upstream.status, {
          error: data.error?.message || JSON.stringify(data),
        });
      }
      const text = data.choices?.[0]?.message?.content || '';
      return sendJson(res, 200, { text });
    } catch (err) {
      return sendJson(res, 502, {
        error: `Falha na conexão com o provedor de IA: ${err.message}`,
      });
    }
  }

  // Healthcheck
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      status: 'ok',
      app: 'SYNAPSE Studio',
      node: process.version,
      time: new Date().toISOString(),
    });
  }

  return sendJson(res, 404, { error: 'Rota de API não encontrada' });
}

async function handleStatic(req, res, urlObj) {
  let relPath = decodeURIComponent(urlObj.pathname);
  if (relPath === '/') relPath = '/index.html';

  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, safePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const stat = await fs.stat(fullPath);
    if (stat.isDirectory()) {
      const idx = path.join(fullPath, 'index.html');
      const data = await fs.readFile(idx);
      res.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] });
      res.end(data);
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    const data = await fs.readFile(fullPath);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 - Arquivo não encontrado');
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || `${HOST}:${PORT}`}`);
    if (urlObj.pathname.startsWith('/api/')) {
      await handleApi(req, res, urlObj);
    } else {
      await handleStatic(req, res, urlObj);
    }
  } catch (err) {
    console.error('[SYNAPSE Server Error]', err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: err.message || 'Erro interno do servidor' });
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\n  ✦ SYNAPSE Studio rodando em http://${HOST}:${PORT}`);
  console.log(`  ✦ Workspaces salvos em: ${WORKSPACES_DIR}\n`);
});
