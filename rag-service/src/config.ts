import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '8080'),
  host: process.env.HOST || '0.0.0.0',
  adminToken: process.env.ADMIN_TOKEN || 'sk-1234567890',

  pg: {
    host: process.env.PG_HOST || 'localhost',
    port: parseInt(process.env.PG_PORT || '5432'),
    user: process.env.PG_USER || 'panda-wiki',
    password: process.env.PG_PASSWORD || 'panda-wiki-secret',
    database: process.env.PG_DATABASE || 'panda-wiki',
  },

  embedding: {
    provider: (process.env.EMBEDDING_PROVIDER || 'openai') as 'openai' | 'local',
    apiBase: process.env.EMBEDDING_API_BASE || 'https://api.openai.com/v1',
    apiKey: process.env.EMBEDDING_API_KEY || '',
    model: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
    dimension: parseInt(process.env.EMBEDDING_DIMENSION || '1536'),
    localModel: process.env.LOCAL_EMBEDDING_MODEL || 'Xenova/all-MiniLM-L6-v2',
  },

  chunking: {
    size: parseInt(process.env.CHUNK_SIZE || '512'),
    overlap: parseInt(process.env.CHUNK_OVERLAP || '50'),
  },

  search: {
    defaultTopK: parseInt(process.env.DEFAULT_TOP_K || '10'),
    defaultSimilarityThreshold: parseFloat(process.env.DEFAULT_SIMILARITY_THRESHOLD || '0.3'),
  },
};
