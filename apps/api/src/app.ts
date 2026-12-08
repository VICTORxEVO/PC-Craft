import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_VERSION, APP_NAME } from '@ibuildit/shared';
import { env } from './config/env.js';
import {
  errorHandler,
  notFoundHandler,
} from './middlewares/error.middleware.js';
import { apiRateLimiter } from './middlewares/rateLimit.middleware.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { builderRouter } from './modules/builder/builder.routes.js';
import { bundlesRouter } from './modules/bundles/bundles.routes.js';
import { merchantsRouter } from './modules/merchants/merchants.routes.js';
import { ordersRouter } from './modules/orders/orders.routes.js';
import { productsRouter } from './modules/products/products.routes.js';
import { reviewsRouter } from './modules/reviews/reviews.routes.js';
import { uploadsRouter } from './modules/uploads/uploads.routes.js';
import { wishlistRouter } from './modules/wishlist/wishlist.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // Local dev uploads static serving
  app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

  const apiBase = `/api/${API_VERSION}`;
  app.use(apiBase, apiRateLimiter);

  app.get(`${apiBase}/health`, (_req, res) => {
    res.json({
      status: 'ok',
      app: APP_NAME,
      version: API_VERSION,
      timestamp: new Date().toISOString(),
    });
  });

  app.use(`${apiBase}/auth`, authRouter);
  app.use(`${apiBase}/uploads`, uploadsRouter);
  app.use(`${apiBase}/products`, productsRouter);
  app.use(`${apiBase}/builds`, builderRouter);
  app.use(`${apiBase}/bundles`, bundlesRouter);
  app.use(`${apiBase}/merchants`, merchantsRouter);
  app.use(`${apiBase}/orders`, ordersRouter);
  app.use(`${apiBase}/wishlist`, wishlistRouter);
  app.use(`${apiBase}/reviews`, reviewsRouter);
  app.use(`${apiBase}/admin`, adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
