import 'dotenv/config';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

import { initSchema } from './config/db.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import engagementRoutes from './routes/engagementRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import productRoutes from './routes/productRoutes.js';
import { ensureSeeded } from './scripts/seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Trust reverse proxy headers (Cloud Run / Nginx) for secure cookie detection
app.set('trust proxy', 1);

// Initialize SQLite schema and ensure all 20 sample products are seeded
initSchema();
ensureSeeded({ force: false });

// CORS configuration (supports separate frontend origin if configured)
const allowedOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin requests (no Origin header) or explicitly allowed origins
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS policy'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'CodeAlpha_EcommerceStore' });
});

// REST API Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api', engagementRoutes);

// Serve static frontend files and generated studio imagery
const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir));
app.use('/src/assets', express.static(path.join(__dirname, 'src', 'assets')));

// Clean page URL aliases without .html extension
const htmlPages = [
  'shop',
  'product',
  'cart',
  'checkout',
  'confirmation',
  'orders',
  'login',
  'register',
];

for (const page of htmlPages) {
  app.get(`/${page}`, (req, res) => {
    res.sendFile(path.join(publicDir, `${page}.html`));
  });
}

// 404 & global error middleware
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`CodeAlpha_EcommerceStore server running on http://localhost:${PORT}`);
});
