import { Router, Request, Response } from 'express';
import { successResponse, errorResponse } from '../utils/response';
import * as modelService from '../services/model.service';

const router = Router();

// POST /api/v1/models - Create model
router.post('/', async (req: Request, res: Response) => {
  try {
    const model = await modelService.createModel({
      name: req.body.name,
      model_type: req.body.model_type,
      provider: req.body.provider,
      model_name: req.body.model_name,
      config: req.body.config,
      capabilities: req.body.capabilities,
      is_default: req.body.is_default,
    });
    successResponse(res, model);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// GET /api/v1/models - List models
router.get('/', async (req: Request, res: Response) => {
  try {
    const result = await modelService.listModels({
      modelType: req.query.model_type as string,
      provider: req.query.provider as string,
      status: req.query.status as string,
    });
    successResponse(res, {
      models: result.models,
      total: result.total,
    });
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// GET /api/v1/models/:id - Get model
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const model = await modelService.getModel(req.params.id);
    if (!model) {
      return errorResponse(res, 'Model not found', 404);
    }
    successResponse(res, model);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// PUT /api/v1/models/:id - Update model
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const model = await modelService.updateModel(req.params.id, req.body);
    if (!model) {
      return errorResponse(res, 'Model not found', 404);
    }
    successResponse(res, model);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// DELETE /api/v1/models/:id - Delete model
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await modelService.deleteModel(req.params.id);
    if (!deleted) {
      return errorResponse(res, 'Model not found', 404);
    }
    successResponse(res, null);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// POST /api/v1/models/upsert - Upsert model
router.post('/upsert', async (req: Request, res: Response) => {
  try {
    const result = await modelService.upsertModel({
      name: req.body.name,
      model_type: req.body.model_type,
      provider: req.body.provider,
      model_name: req.body.model_name,
      config: req.body.config,
      capabilities: req.body.capabilities,
      is_default: req.body.is_default,
      is_active: req.body.is_active,
    });
    successResponse(res, result);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// POST /api/v1/models/check - Check model
router.post('/check', async (req: Request, res: Response) => {
  try {
    const result = await modelService.checkModel({
      provider: req.body.provider,
      model_name: req.body.model_name,
      config: req.body.config,
    });
    successResponse(res, result);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// POST /api/v1/models/provider/supported - List provider models
router.post('/provider/supported', async (_req: Request, res: Response) => {
  // This is a placeholder - in a real implementation, this would call the provider's API
  successResponse(res, {
    models: [],
  });
});

export default router;
