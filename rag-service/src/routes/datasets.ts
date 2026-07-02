import { Router, Request, Response } from 'express';
import { successResponse, errorResponse } from '../utils/response';
import * as datasetService from '../services/dataset.service';

const router = Router();

// POST /api/v1/datasets - Create dataset
router.post('/', async (req: Request, res: Response) => {
  try {
    const dataset = await datasetService.createDataset({
      name: req.body.name,
      description: req.body.description,
      config: req.body.config,
    });
    successResponse(res, dataset);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// GET /api/v1/datasets - List datasets
router.get('/', async (req: Request, res: Response) => {
  try {
    const result = await datasetService.listDatasets({
      status: req.query.status as string,
    });
    successResponse(res, {
      datasets: result.datasets,
      total: result.total,
      page: 1,
      page_size: result.total,
    });
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// GET /api/v1/datasets/:id - Get dataset
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const dataset = await datasetService.getDataset(req.params.id);
    if (!dataset) {
      return errorResponse(res, 'Dataset not found', 404);
    }
    successResponse(res, dataset);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// PUT /api/v1/datasets/:id - Update dataset
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const dataset = await datasetService.updateDataset(req.params.id, req.body);
    if (!dataset) {
      return errorResponse(res, 'Dataset not found', 404);
    }
    successResponse(res, dataset);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// DELETE /api/v1/datasets/:id - Delete dataset
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await datasetService.deleteDataset(req.params.id);
    if (!deleted) {
      return errorResponse(res, 'Dataset not found', 404);
    }
    successResponse(res, null);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// GET /api/v1/datasets/:id/stats - Get dataset stats
router.get('/:id/stats', async (req: Request, res: Response) => {
  try {
    const stats = await datasetService.getDatasetStats(req.params.id);
    if (!stats) {
      return errorResponse(res, 'Dataset not found', 404);
    }
    successResponse(res, stats);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

export default router;
