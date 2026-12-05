// the Express app: middleware + route mounting (like WebMvcConfigurer / DispatcherServlet setup)
// This file configures Express and registers middleware before the routes that use it.

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { getAllowedOrigin } from './config/env.js';
import healthRoutes from './routes/health.routes';
import transactionRoutes from './routes/transaction.routes';
import { errorHandler } from './middleware/error.middleware.js'
import authRoutes from './routes/auth.routes.js'
import adminRoutes from './routes/admin.routes.js'
import receiptRoutes from './routes/receipt.routes.js'
import voiceRoutes from './routes/voice.routes.js'
import investmentRoutes from './routes/investment.routes.js'
import stickerRoutes from './routes/sticker.routes.js'
import activityEventRoutes from './routes/activity-event.routes.js'
import { connectToDatabase } from './config/database.js'

const app = express();

app.use(helmet());

app.use((req, res, next) => {
  if (req.method !== 'POST' || req.path !== '/api/receipts/parse') {
    next()
    return
  }

  const rawRequestId = req.get('x-vercel-id')
  const requestId =
    rawRequestId && /^[A-Za-z0-9_.-]{1,128}$/.test(rawRequestId)
      ? rawRequestId
      : undefined
  let responseFinished = false

  req.once('aborted', () => {
    console.error('[receipt.parse] request aborted', { requestId })
  })

  res.once('finish', () => {
    responseFinished = true

    if (res.statusCode >= 400) {
      console.error('[receipt.parse] request failed', {
        requestId,
        statusCode: res.statusCode,
      })
    }
  })

  res.once('close', () => {
    if (!responseFinished) {
      console.error('[receipt.parse] connection closed before response', {
        requestId,
      })
    }
  })

  next()
})

app.use(
  cors({
    // Same value the origin guard enforces, read from one place.
    origin: getAllowedOrigin(),
    // Required for the refresh cookie to travel on cross-origin requests. The origin
    // is an explicit allowlist above, never '*', which browsers would reject alongside
    // credentials anyway.
    credentials: true,
  }),
)

// Serverless hosts such as Vercel never run server.ts, so the database is opened lazily
// on the first request of each instance. Skipped everywhere else, so local development
// and long-running hosts behave exactly as before.
if (process.env.VERCEL) {
  app.use(async (_req, _res, next) => {
    try {
      await connectToDatabase()
      next()
    } catch (error) {
      next(error)
    }
  })
}


/**
 * Mounted BEFORE the global body parser on purpose.
 *
 * The global 10kb limit below is right for ordinary JSON, but a base64 photo is
 * hundreds of kilobytes, so the global parser would answer 413 before the receipt
 * router's own larger limit was ever consulted. Mounting here means this router — which
 * brings its own parser for /parse — sees the raw request first, and every other
 * endpoint keeps the tight limit.
 */
app.use('/api/receipts', receiptRoutes)

app.use(express.json({ limit: '10kb'}));

const apiHealth = (_req: express.Request, res: express.Response) => {
  res.status(200).json({
    success: true,
    message: 'Pennywise API is running',
  })
}

app.get('/', apiHealth)
app.get('/api', apiHealth)

app.use('/api/auth', authRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/health', healthRoutes);
app.use('/api/transactions', transactionRoutes)
app.use('/api/voice', voiceRoutes)
app.use('/api/investments', investmentRoutes)
app.use('/api/stickers', stickerRoutes)
app.use('/api/activity', activityEventRoutes)

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  })
})

app.use(errorHandler)

export default app;
