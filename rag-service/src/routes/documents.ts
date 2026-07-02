import { Router, Request, Response } from 'express';
import multer from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import { successResponse, errorResponse } from '../utils/response';
import * as documentService from '../services/document.service';

const upload = multer({
  dest: '/tmp/rag-uploads/',
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
});

const router = Router({ mergeParams: true });

// POST /api/v1/datasets/:id/documents - Upload document
router.post('/', upload.single('file'), async (req: Request, res: Response) => {
  try {
    const datasetId = req.params.id;
    const file = req.file;

    if (!file) {
      return errorResponse(res, 'No file uploaded', 400);
    }

    // Parse tags and metadata from form fields
    let tags: string[] | undefined;
    let metadata: Record<string, any> | undefined;

    if (req.body.tags) {
      try {
        tags = JSON.parse(req.body.tags);
      } catch {
        tags = [req.body.tags];
      }
    }

    if (req.body.metadata) {
      try {
        metadata = JSON.parse(req.body.metadata);
      } catch {
        metadata = {};
      }
    }

    const doc = await documentService.uploadDocument({
      datasetId,
      file,
      title: req.body.title || file.originalname,
      documentId: req.body.document_id,
      tags,
      metadata,
    });

    successResponse(res, {
      document_id: doc.id,
      status: doc.status,
      message: 'Document uploaded successfully',
      filename: doc.filename,
      title: doc.title,
      size: doc.file_size,
    });
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// GET /api/v1/datasets/:id/documents - List documents
router.get('/', async (req: Request, res: Response) => {
  try {
    const datasetId = req.params.id;
    let documentIds: string[] | undefined;

    if (req.query.document_ids) {
      documentIds = (req.query.document_ids as string).split(',').filter(Boolean);
    }

    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.page_size as string) || 20;

    const result = await documentService.listDocuments(datasetId, {
      documentIds,
      page,
      pageSize: pageSize > 0 ? pageSize : undefined,
    });

    successResponse(res, {
      documents: result.documents,
      total: result.total,
      page,
      page_size: pageSize,
    });
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// GET /api/v1/datasets/:id/documents/:doc_id - Get document
router.get('/:doc_id', async (req: Request, res: Response) => {
  try {
    const doc = await documentService.getDocument(req.params.id, req.params.doc_id);
    if (!doc) {
      return errorResponse(res, 'Document not found', 404);
    }
    successResponse(res, doc);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// DELETE /api/v1/datasets/:id/documents/:doc_id - Delete document
router.delete('/:doc_id', async (req: Request, res: Response) => {
  try {
    const deleted = await documentService.deleteDocument(req.params.id, req.params.doc_id);
    if (!deleted) {
      return errorResponse(res, 'Document not found', 404);
    }
    successResponse(res, null);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// POST /api/v1/datasets/:id/documents/batch-delete - Batch delete documents
router.post('/batch-delete', async (req: Request, res: Response) => {
  try {
    const documentIds = req.body.document_ids;
    if (!documentIds || !Array.isArray(documentIds) || documentIds.length === 0) {
      return errorResponse(res, 'document_ids is required', 400);
    }

    await documentService.batchDeleteDocuments(req.params.id, documentIds);
    successResponse(res, null);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

// PATCH /api/v1/datasets/:id/documents/:doc_id - Update document
router.patch('/:doc_id', async (req: Request, res: Response) => {
  try {
    const doc = await documentService.updateDocument(req.params.id, req.params.doc_id, {
      metadata: req.body.metadata,
      tags: req.body.tags,
    });
    if (!doc) {
      return errorResponse(res, 'Document not found', 404);
    }
    successResponse(res, doc);
  } catch (error: any) {
    errorResponse(res, error.message, 500);
  }
});

export default router;
