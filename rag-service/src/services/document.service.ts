import { getPool } from '../db';
import { parseDocument } from './parser.service';
import { splitTextIntoChunks } from '../utils/chunker';
import { generateEmbedding } from './embedding.service';
import * as fs from 'fs';
import * as crypto from 'crypto';

export interface Document {
  id: string;
  dataset_id: string;
  title: string;
  filename: string;
  file_path: string;
  file_hash: string;
  file_size: number;
  metadata: any;
  tags: string[];
  status: string;
  progress_msg: string;
  created_at: string;
  updated_at: string;
}

export interface UploadDocumentInput {
  datasetId: string;
  file: Express.Multer.File;
  title?: string;
  documentId?: string; // For updates
  tags?: string[];
  metadata?: Record<string, any>;
}

export async function uploadDocument(input: UploadDocumentInput): Promise<Document> {
  const pool = await getPool();
  const { file, datasetId, title, tags, metadata } = input;

  // Compute file hash
  const fileBuffer = fs.readFileSync(file.path);
  const fileHash = crypto.createHash('md5').update(fileBuffer).digest('hex');

  if (input.documentId) {
    // Update existing document
    const result = await pool.query(
      `UPDATE rag_documents
       SET title = $1, filename = $2, file_path = $3, file_hash = $4, file_size = $5,
           metadata = $6, tags = $7, status = 'pending', progress_msg = '', updated_at = NOW()
       WHERE id = $8 AND dataset_id = $9
       RETURNING *`,
      [
        title || file.originalname,
        file.originalname,
        file.path,
        fileHash,
        file.size,
        JSON.stringify(metadata || {}),
        tags || [],
        input.documentId,
        datasetId,
      ]
    );

    if (result.rows.length === 0) {
      throw new Error('Document not found');
    }

    // Delete old chunks
    await pool.query('DELETE FROM rag_chunks WHERE document_id = $1', [input.documentId]);

    // Process document asynchronously
    processDocumentAsync(result.rows[0].id, file.path, file.originalname, datasetId, tags, metadata);

    return result.rows[0];
  }

  // Create new document
  const result = await pool.query(
    `INSERT INTO rag_documents (dataset_id, title, filename, file_path, file_hash, file_size, metadata, tags, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
     RETURNING *`,
    [
      datasetId,
      title || file.originalname,
      file.originalname,
      file.path,
      fileHash,
      file.size,
      JSON.stringify(metadata || {}),
      tags || [],
    ]
  );

  const doc = result.rows[0];

  // Process document asynchronously (parse, chunk, embed, store)
  processDocumentAsync(doc.id, file.path, file.originalname, datasetId, tags, metadata);

  return doc;
}

async function processDocumentAsync(
  docId: string,
  filePath: string,
  filename: string,
  datasetId: string,
  tags?: string[],
  metadata?: Record<string, any>
): Promise<void> {
  const pool = await getPool();

  try {
    // Update status to processing
    await pool.query(
      "UPDATE rag_documents SET status = 'processing', progress_msg = 'Parsing document...' WHERE id = $1",
      [docId]
    );

    // Parse document
    const parsed = await parseDocument(filePath, filename);
    if (!parsed.content || parsed.content.trim().length === 0) {
      await pool.query(
        "UPDATE rag_documents SET status = 'failed', progress_msg = 'No content extracted' WHERE id = $1",
        [docId]
      );
      return;
    }

    // Update progress
    await pool.query(
      "UPDATE rag_documents SET progress_msg = 'Chunking document...' WHERE id = $1",
      [docId]
    );

    // Split into chunks
    const chunks = splitTextIntoChunks(parsed.content);
    if (chunks.length === 0) {
      await pool.query(
        "UPDATE rag_documents SET status = 'failed', progress_msg = 'No chunks generated' WHERE id = $1",
        [docId]
      );
      return;
    }

    // Update progress
    await pool.query(
      `UPDATE rag_documents SET progress_msg = 'Generating embeddings for ${chunks.length} chunks...' WHERE id = $1`,
      [docId]
    );

    // Generate embeddings
    const embeddings = await Promise.all(
      chunks.map((chunk) => generateEmbedding(chunk.content))
    );

    // Update progress
    await pool.query(
      "UPDATE rag_documents SET progress_msg = 'Storing chunks...' WHERE id = $1",
      [docId]
    );

    // Store chunks with embeddings
    for (let i = 0; i < chunks.length; i++) {
      const embeddingStr = `[${embeddings[i].join(',')}]`;
      await pool.query(
        `INSERT INTO rag_chunks (document_id, dataset_id, content, embedding, metadata, tags, chunk_index)
         VALUES ($1, $2, $3, $4::vector, $5, $6, $7)`,
        [
          docId,
          datasetId,
          chunks[i].content,
          embeddingStr,
          JSON.stringify(metadata || {}),
          tags || [],
          chunks[i].index,
        ]
      );
    }

    // Update document status
    await pool.query(
      "UPDATE rag_documents SET status = 'completed', progress_msg = $2 WHERE id = $1",
      [docId, `Processed ${chunks.length} chunks`]
    );

    console.log(`Document ${docId} processed: ${chunks.length} chunks`);
  } catch (error: any) {
    console.error(`Failed to process document ${docId}:`, error);
    await pool.query(
      "UPDATE rag_documents SET status = 'failed', progress_msg = $2 WHERE id = $1",
      [docId, error.message || 'Unknown error']
    );
  }
}

export async function getDocument(datasetId: string, documentId: string): Promise<Document | null> {
  const pool = await getPool();
  const result = await pool.query(
    'SELECT * FROM rag_documents WHERE id = $1 AND dataset_id = $2',
    [documentId, datasetId]
  );
  return result.rows[0] || null;
}

export async function listDocuments(
  datasetId: string,
  params?: { documentIds?: string[]; page?: number; pageSize?: number }
): Promise<{ documents: Document[]; total: number }> {
  const pool = await getPool();
  let query = 'SELECT * FROM rag_documents WHERE dataset_id = $1';
  const values: any[] = [datasetId];
  let idx = 2;

  if (params?.documentIds && params.documentIds.length > 0) {
    query += ` AND id = ANY($${idx++})`;
    values.push(params.documentIds);
  }

  // Count total
  const countQuery = query.replace('SELECT *', 'SELECT COUNT(*)');
  const countResult = await pool.query(countQuery, values);
  const total = parseInt(countResult.rows[0].count);

  query += ' ORDER BY created_at DESC';

  if (params?.pageSize && params.pageSize > 0) {
    const page = params.page || 1;
    query += ` LIMIT $${idx++} OFFSET $${idx++}`;
    values.push(params.pageSize, (page - 1) * params.pageSize);
  }

  const result = await pool.query(query, values);
  return { documents: result.rows, total };
}

export async function deleteDocument(datasetId: string, documentId: string): Promise<boolean> {
  const pool = await getPool();
  // Chunks are deleted by CASCADE
  const result = await pool.query(
    'DELETE FROM rag_documents WHERE id = $1 AND dataset_id = $2',
    [documentId, datasetId]
  );
  return (result.rowCount || 0) > 0;
}

export async function batchDeleteDocuments(datasetId: string, documentIds: string[]): Promise<number> {
  const pool = await getPool();
  const result = await pool.query(
    'DELETE FROM rag_documents WHERE dataset_id = $1 AND id = ANY($2)',
    [datasetId, documentIds]
  );
  return result.rowCount || 0;
}

export async function updateDocument(
  datasetId: string,
  documentId: string,
  input: { metadata?: Record<string, any>; tags?: string[] }
): Promise<Document | null> {
  const pool = await getPool();
  const sets: string[] = [];
  const values: any[] = [];
  let idx = 1;

  if (input.metadata !== undefined) {
    sets.push(`metadata = $${idx++}`);
    values.push(JSON.stringify(input.metadata));
  }
  if (input.tags !== undefined) {
    sets.push(`tags = $${idx++}`);
    values.push(input.tags);
  }

  if (sets.length === 0) return getDocument(datasetId, documentId);

  sets.push(`updated_at = NOW()`);
  values.push(documentId, datasetId);

  const result = await pool.query(
    `UPDATE rag_documents SET ${sets.join(', ')} WHERE id = $${idx} AND dataset_id = $${idx + 1} RETURNING *`,
    values
  );
  return result.rows[0] || null;
}
