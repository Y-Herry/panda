import { Request, Response, NextFunction } from 'express';
import { config } from '../config';

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Skip auth for health check
  if (req.path === '/health') {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      message: 'Missing or invalid Authorization header',
      data: null,
    });
    return;
  }

  const token = authHeader.substring(7);
  if (token !== config.adminToken) {
    res.status(403).json({
      success: false,
      message: 'Invalid API token',
      data: null,
    });
    return;
  }

  next();
}
