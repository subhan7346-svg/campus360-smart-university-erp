import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { connectOptionalMongoDB, getDb } from './src/server/db/store.ts';
import authRoutes from './src/server/routes/authRoutes.ts';
import peopleAndAcademicRoutes from './src/server/routes/peopleAndAcademicRoutes.ts';
import operationsRoutes from './src/server/routes/operationsRoutes.ts';
import campusRoutes from './src/server/routes/campusRoutes.ts';
import aiRoutes from './src/server/routes/aiRoutes.ts';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.set('trust proxy', 1);

  const allowedOrigins = new Set<string>();
  if (process.env.APP_URL) allowedOrigins.add(process.env.APP_URL);
  allowedOrigins.add(`http://localhost:${PORT}`);
  allowedOrigins.add(`http://127.0.0.1:${PORT}`);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '4mb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', apiLimiter);

  // Initialize DB & optional MongoDB
  getDb();
  await connectOptionalMongoDB();

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', platform: 'CAMPUS360' });
  });

  // Mount API routes
  app.use('/api/auth', authRoutes);
  app.use('/api', peopleAndAcademicRoutes);
  app.use('/api', operationsRoutes);
  app.use('/api', campusRoutes);
  app.use('/api/ai', aiRoutes);

  // API 404 handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Frontend middleware (Vite in dev, static dist in production)
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[CAMPUS360] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[CAMPUS360] Fatal startup error:', err);
  process.exit(1);
});
