import { Response } from 'express';

export function successResponse(res: Response, data: any = null, message: string = ''): void {
  res.json({
    success: true,
    message,
    data,
  });
}

export function errorResponse(res: Response, message: string, statusCode: number = 400): void {
  res.status(statusCode).json({
    success: false,
    message,
    data: null,
  });
}
