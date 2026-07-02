import OpenAI from 'openai';
import { config } from '../config';

let openaiClient: OpenAI | null = null;
let localPipeline: any = null;

/**
 * Initialize the embedding client based on provider configuration
 */
async function getEmbeddingFunction(): Promise<(text: string) => Promise<number[]>> {
  if (config.embedding.provider === 'local') {
    return getLocalEmbedding;
  }
  return getOpenAIEmbedding;
}

/**
 * OpenAI-compatible API embedding
 */
async function getOpenAIEmbedding(text: string): Promise<number[]> {
  if (!openaiClient) {
    openaiClient = new OpenAI({
      apiKey: config.embedding.apiKey,
      baseURL: config.embedding.apiBase,
    });
  }

  const response = await openaiClient.embeddings.create({
    model: config.embedding.model,
    input: text,
  });

  return response.data[0].embedding;
}

/**
 * Local embedding using @xenova/transformers
 */
async function getLocalEmbedding(text: string): Promise<number[]> {
  if (!localPipeline) {
    // Dynamic import to avoid loading heavy library when not needed
    const { pipeline } = await import('@xenova/transformers');
    localPipeline = await pipeline('feature-extraction', config.embedding.localModel);
  }

  const output = await localPipeline(text, { pooling: 'mean', normalize: true });
  return Array.from(output.data);
}

/**
 * Generate embedding for a single text
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const fn = await getEmbeddingFunction();
  return fn(text);
}

/**
 * Generate embeddings for multiple texts (batch)
 */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const fn = await getEmbeddingFunction();

  // Process in batches to avoid API rate limits
  const batchSize = 20;
  const results: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await Promise.all(batch.map((t) => fn(t)));
    results.push(...embeddings);
  }

  return results;
}

/**
 * Check if embedding service is available
 */
export async function checkEmbeddingHealth(): Promise<boolean> {
  try {
    await generateEmbedding('test');
    return true;
  } catch (e) {
    console.error('Embedding service health check failed:', e);
    return false;
  }
}
