import { Router, Request, Response } from 'express';
import { successResponse } from '../utils/response';
import { getPool } from '../db';

const router = Router();

router.get('/health', async (_req: Request, res: Response) => {
  try {
    const pool = await getPool();
    await pool.query('SELECT 1');
    successResponse(res, {
      status: 'healthy',
      service: 'pandawiki-rag-service',
    });
  } catch (error: any) {
    res.status(503).json({
      success: false,
      message: 'Service unhealthy: ' + error.message,
      data: { status: 'unhealthy', service: 'pandawiki-rag-service' },
    });
  }
});

export default router;
