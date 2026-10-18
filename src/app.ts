// This file configures Express and registers middleware before the routes that use it.

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import healthRoutes from './routes/health.routes';

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  }),
)

app.use(express.json({ limit: '10kb'}));

app.use('/api/health', healthRoutes);

export default app;

