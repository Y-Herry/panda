import express from 'express';
import cors from 'cors';
import { config } from './config';
import { initDatabase, closeDatabase } from './db';
import { authMiddleware } from './middleware/auth';
import { errorHandler } from './middleware/error';
import healthRouter from './routes/health';
import datasetsRouter from './routes/datasets';
import documentsRouter from './routes/documents';
import searchRouter from './routes/search';
import modelsRouter from './routes/models';

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Auth middleware (applied to all /api routes)
app.use('/api', authMiddleware);

// Routes
app.use('/', healthRouter);
app.use('/api/v1/datasets', datasetsRouter);
app.use('/api/v1/datasets/:id/documents', documentsRouter);
app.use('/api/v1/search', searchRouter);
app.use('/api/v1/models', modelsRouter);

// Error handler
app.use(errorHandler);

// Start server
async function start() {
  try {
    // Initialize database
    await initDatabase();
    console.log('Database initialized');

    // Start listening
    app.listen(config.port, config.host, () => {
      console.log(`RAG service running on http://${config.host}:${config.port}`);
      console.log(`Admin token: ${config.adminToken.substring(0, 10)}...`);
      console.log(`Embedding provider: ${config.embedding.provider}`);
    });
  } catch (error) {
    console.error('Failed to start RAG service:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down...');
  await closeDatabase();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down...');
  await closeDatabase();
  process.exit(0);
});

start();
