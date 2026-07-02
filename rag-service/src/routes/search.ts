import { Router, Request, Response } from 'express';
import { successResponse, errorResponse } from '../utils/response';
import * as searchService from '../services/search.service';

const router = Router();

// POST /api/v1/search - Search/retrieve chunks
router.post('/', async (req: Request, res: Response) => {
  try {
    const { query, dataset_id, top_k, similarity_threshold, metadata, tags, chat_history, max_chunks_per_doc, retrieval_mode } = req.body;

    if (!query) {
      return errorResponse(res, 'query is required', 400);
    }
    if (!dataset_id) {
      return errorResponse(res, 'dataset_id is required', 400);
    }

    const result = await searchService.search({
      query,
      datasetId: dataset_id,
      topK: top_k,
      similarityThreshold: similarity_threshold,
      metadata,
      tags,
      chatHistory: chat_history,
      maxChunksPerDoc: max_chunks_per_doc,
      retrievalMode: retrieval_mode,
    });

    successResponse(res, result);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

export default router;
