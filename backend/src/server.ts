import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import feedRoutes from './routes/feed.routes';
import projectRoutes from './routes/project.routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(helmet());
app.use(
  cors({
    origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json());

// Health Check
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Route registration
app.use('/api/feed', feedRoutes);
app.use('/api/projects', projectRoutes);

// Fallback 404 Route
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Global Error Handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('[Global Error]:', err.stack || err.message);
  const status = 'status' in err && typeof err.status === 'number' ? err.status : 500;
  res.status(status).json({
    error: err.message || 'An unexpected server error occurred',
  });
});

app.listen(PORT, () => {
  console.log(`[Server]: CampusBuzz backend service running on port ${PORT}`);
});

export default app;
