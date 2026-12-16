import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import orderRoutes from './routes/orderRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { securityHeaders, isProductionRuntime } from './middleware/auth.js';
import { store, isServerlessRuntime } from './data/store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set('trust proxy', 1);

let initPromise = null;
export async function initServerApp() {
  if (!initPromise) {
    initPromise = store.ensureLoaded({ checkRemote: true }).catch((err) => {
      initPromise = null;
      console.warn('Store initialization warning:', err.message);
    });
  }
  await initPromise;
}

const normalizeOrigin = (value) => String(value || '').trim().replace(/\/+$/, '');

const configuredOrigins = [
  ...String(process.env.CLIENT_URL || '').split(','),
  ...String(process.env.CLIENT_ORIGIN || '').split(','),
]
  .map(normalizeOrigin)
  .filter(Boolean);

const allowedOrigins = new Set(
  [
    'https://baker-s-den-client.vercel.app',
    ...configuredOrigins,
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_BRANCH_URL ? [`https://${process.env.VERCEL_BRANCH_URL}`] : []),
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
      : []),
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:6103',
    'http://127.0.0.1:6103',
  ].map(normalizeOrigin)
);

const localOriginPattern = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const corsOptions = {
  origin(origin, callback) {
    if (!origin) {
      return callback(null, true);
    }
    const normalized = normalizeOrigin(origin);
    if (
      allowedOrigins.has(normalized) ||
      (!isProductionRuntime() && localOriginPattern.test(normalized))
    ) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  optionsSuccessStatus: 204,
};

app.use(securityHeaders);
app.use(cors(corsOptions));
app.options('/{*splat}', cors(corsOptions));
app.use(
  express.json({
    limit: '3mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

if (!isServerlessRuntime) {
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
}

app.use('/api', async (_req, _res, next) => {
  await store.ensureLoaded({ checkRemote: true });
  next();
});

app.get('/', (_req, res) => res.json({ status: 'ok', message: 'API is running' }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok', message: 'API is running' }));

// Public storefront & guest order routes (NO customer login or registration endpoints exist)
app.use('/api', orderRoutes);

// Staff-only Admin authentication & protected dashboard routes
app.use('/api/admin', adminRoutes);

const PORT = process.env.PORT || 5000;

if (!process.env.VERCEL) {
  initServerApp().finally(() => {
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  });
}

export default app;
