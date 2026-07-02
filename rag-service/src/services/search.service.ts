import { getPool } from '../db';
import { generateEmbedding } from './embedding.service';
import { config } from '../config';

export interface SearchRequest {
  query: string;
  datasetId: string;
  topK?: number;
  similarityThreshold?: number;
  metadata?: Record<string, any>;
  tags?: string[];
  chatHistory?: Array<{ role: string; content: string }>;
  maxChunksPerDoc?: number;
  retrievalMode?: string;
}

export interface SearchResult {
  chunk_id: string;
  document_id: string;
  document_title: string;
  section_title: string;
  content: string;
  score: number;
  metadata: Record<string, any>;
  tags: string[];
  highlights: string[];
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  total: number;
  latency_ms: number;
}

/**
 * Rewrite query based on chat history for better retrieval
 */
function rewriteQuery(query: string, chatHistory?: Array<{ role: string; content: string }>): string {
  if (!chatHistory || chatHistory.length === 0) {
    return query;
  }

  // Simple query rewriting: combine recent user messages with current query
  const recentUserMessages = chatHistory
    .filter((m) => m.role === 'user')
    .slice(-3)
    .map((m) => m.content);

  if (recentUserMessages.length === 0) return query;

  // Use the most recent context + current query
  const context = recentUserMessages.join(' ');
  return `${context} ${query}`;
}

/**
 * Perform vector similarity search
 */
export async function search(req: SearchRequest): Promise<SearchResponse> {
  const startTime = Date.now();
  const pool = await getPool();

  const topK = req.topK || config.search.defaultTopK;
  const threshold = req.similarityThreshold ?? config.search.defaultSimilarityThreshold;

  // Rewrite query with chat history context
  const effectiveQuery = rewriteQuery(req.query, req.chatHistory);

  // Generate query embedding
  const queryEmbedding = await generateEmbedding(effectiveQuery);
  const embeddingStr = `[${queryEmbedding.join(',')}]`;

  // Build the SQL query with optional metadata/tag filters
  let sql = `
    SELECT
      c.id as chunk_id,
      c.document_id,
      COALESCE(d.title, d.filename, '') as document_title,
      '' as section_title,
      c.content,
      1 - (c.embedding <=> $1::vector) as score,
      c.metadata,
      c.tags
    FROM rag_chunks c
    JOIN rag_documents d ON c.document_id = d.id
    WHERE c.dataset_id = $2
      AND 1 - (c.embedding <=> $1::vector) > $3
  `;
  const values: any[] = [embeddingStr, req.datasetId, threshold];
  let idx = 4;

  // Add metadata filter (group_ids)
  if (req.metadata?.group_ids && Array.isArray(req.metadata.group_ids) && req.metadata.group_ids.length > 0) {
    sql += ` AND (c.metadata->>'group_ids' IS NULL OR c.metadata->'group_ids' ?| $${idx++})`;
    values.push(req.metadata.group_ids.map(String));
  }

  // Add tags filter
  if (req.tags && req.tags.length > 0) {
    sql += ` AND c.tags && $${idx++}`;
    values.push(req.tags);
  }

  sql += ` ORDER BY c.embedding <=> $1::vector`;
  sql += ` LIMIT $${idx++}`;
  values.push(topK * 2); // Fetch more for post-processing

  const result = await pool.query(sql, values);

  // Post-process: limit chunks per document if specified
  let results = result.rows;
  if (req.maxChunksPerDoc && req.maxChunksPerDoc > 0) {
    const docCounts: Record<string, number> = {};
    results = results.filter((row) => {
      const docId = row.document_id;
      docCounts[docId] = (docCounts[docId] || 0) + 1;
      return docCounts[docId] <= req.maxChunksPerDoc!;
    });
  }

  // Limit to topK
  results = results.slice(0, topK);

  // Format results
  const searchResults: SearchResult[] = results.map((row) => ({
    chunk_id: row.chunk_id,
    document_id: row.document_id,
    document_title: row.document_title,
    section_title: row.section_title || '',
    content: row.content,
    score: parseFloat(row.score),
    metadata: row.metadata || {},
    tags: row.tags || [],
    highlights: [],
  }));

  return {
    query: effectiveQuery,
    results: searchResults,
    total: searchResults.length,
    latency_ms: Date.now() - startTime,
  };
}
