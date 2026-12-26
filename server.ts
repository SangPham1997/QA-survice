import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  getOrCreateUser,
  getWorkspaceForUser,
  sanitizeWorkspaceState,
  saveWorkspaceForUser,
} from './src/db/workspace.ts';
import advisorHandler from './netlify/functions/advisor.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env['NODE_ENV'] === 'production';
const port = Number(process.env['PORT'] || 3000);

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const displayName =
        typeof req.user!.name === 'string' ? req.user!.name : '';
      const user = await getOrCreateUser(uid, email, displayName);
      const workspace = await getWorkspaceForUser(user.id);
      if (!workspace) {
        res.json({ exists: false, state: null });
        return;
      }
      res.json({ exists: true, state: workspace });
    } catch (error: unknown) {
      console.error('GET /api/state failed:', error);
      const message =
        error instanceof Error
          ? error.message
          : 'Không thể tải dữ liệu tài khoản lúc này.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sanitized = sanitizeWorkspaceState(req.body?.state ?? req.body);
      if (!sanitized) {
        res.status(400).json({ error: 'Dữ liệu lưu không hợp lệ.' });
        return;
      }
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const displayName =
        typeof req.user!.name === 'string' ? req.user!.name : '';
      const user = await getOrCreateUser(uid, email, displayName);
      await saveWorkspaceForUser(user.id, sanitized);
      res.json({ ok: true, savedAt: new Date().toISOString() });
    } catch (error: unknown) {
      console.error('PUT /api/state failed:', error);
      const message =
        error instanceof Error
          ? error.message
          : 'Không thể lưu dữ liệu lúc này.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/advisor', async (req, res) => {
    try {
      const rawBody = JSON.stringify(req.body ?? {});
      const webReq = new Request('http://localhost/api/advisor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': String(Buffer.byteLength(rawBody, 'utf8')),
        },
        body: rawBody,
      });
      const webRes = await advisorHandler(webReq);
      const text = await webRes.text();
      res.status(webRes.status);
      res.setHeader(
        'Content-Type',
        webRes.headers.get('Content-Type') || 'application/json; charset=utf-8',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(text);
    } catch (error: unknown) {
      console.error('POST /api/advisor failed:', error);
      res.status(500).json({
        error: 'Không thể kết nối cố vấn AI lúc này. Vui lòng thử lại.',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
