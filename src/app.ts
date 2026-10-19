// the Express app: middleware + route mounting (like WebMvcConfigurer / DispatcherServlet setup)
// This file configures Express and registers middleware before the routes that use it.

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import healthRoutes from './routes/health.routes';
import transactionRoutes from './routes/transaction.routes';
import { errorHandler } from './middleware/error.middleware.js'
import authRoutes from './routes/auth.routes.js'

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  }),
)

app.use(express.json({ limit: '10kb'}));

app.use('/api/auth', authRoutes)
app.use('/api/health', healthRoutes);
app.use('/api/transactions', transactionRoutes)

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  })
})

app.use(errorHandler)

export default app;

