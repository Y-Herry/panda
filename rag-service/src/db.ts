import { Pool } from 'pg';
import pgvector from 'pgvector/pg';
import { config } from './config';

let pool: Pool;

export async function getPool(): Promise<Pool> {
  if (!pool) {
    pool = new Pool({
      host: config.pg.host,
      port: config.pg.port,
      user: config.pg.user,
      password: config.pg.password,
      database: config.pg.database,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });
  }
  return pool;
}

export async function initDatabase(): Promise<void> {
  const p = await getPool();

  // Step 1: Enable pgvector extension FIRST
  await p.query('CREATE EXTENSION IF NOT EXISTS vector');
  console.log('pgvector extension enabled');

  // Step 2: Register pgvector type on a dedicated connection
  const client = await p.connect();
  try {
    await pgvector.registerType(client);
    console.log('pgvector type registered');
  } finally {
    client.release();
  }

  // Step 3: Create tables with rag_ prefix to avoid conflicts with PandaWiki backend tables
  const dim = config.embedding.dimension;
  await p.query(`
    CREATE TABLE IF NOT EXISTS rag_datasets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(255) NOT NULL,
      description TEXT DEFAULT '',
      config JSONB DEFAULT '{}',
      status VARCHAR(50) DEFAULT 'active',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS rag_documents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      dataset_id UUID REFERENCES rag_datasets(id) ON DELETE CASCADE,
      title VARCHAR(500) DEFAULT '',
      filename VARCHAR(500) DEFAULT '',
      file_path TEXT DEFAULT '',
      file_hash VARCHAR(64) DEFAULT '',
      file_size BIGINT DEFAULT 0,
      metadata JSONB DEFAULT '{}',
      tags TEXT[] DEFAULT '{}',
      status VARCHAR(50) DEFAULT 'pending',
      progress_msg TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS rag_chunks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      document_id UUID REFERENCES rag_documents(id) ON DELETE CASCADE,
      dataset_id UUID REFERENCES rag_datasets(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      embedding vector(${dim}),
      metadata JSONB DEFAULT '{}',
      tags TEXT[] DEFAULT '{}',
      chunk_index INT DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS rag_models (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(255) NOT NULL,
      model_type VARCHAR(50) NOT NULL,
      provider VARCHAR(100) DEFAULT '',
      model_name VARCHAR(255) DEFAULT '',
      config JSONB DEFAULT '{}',
      capabilities JSONB DEFAULT '{}',
      status VARCHAR(50) DEFAULT 'active',
      is_default BOOLEAN DEFAULT false,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_rag_documents_dataset ON rag_documents(dataset_id);
    CREATE INDEX IF NOT EXISTS idx_rag_chunks_dataset ON rag_chunks(dataset_id);
    CREATE INDEX IF NOT EXISTS idx_rag_chunks_document ON rag_chunks(document_id);
    CREATE INDEX IF NOT EXISTS idx_rag_models_type ON rag_models(model_type);
  `);

  // Step 4: Try to create vector index (may fail if table is empty, that's OK)
  try {
    await p.query(`
      DO $$
      BEGIN
        IF NOT (
          SELECT EXISTS (
            SELECT 1 FROM pg_indexes WHERE indexname = 'idx_rag_chunks_embedding'
          )
        ) THEN
          CREATE INDEX idx_rag_chunks_embedding ON rag_chunks
          USING ivfflat (embedding vector_cosine_ops)
          WITH (lists = 10);
        END IF;
      END $$;
    `);
  } catch (e) {
    // Index creation may fail if table is empty or too few rows; ignore
    console.log('Note: Vector index will be created after data is inserted');
  }

  console.log('Database initialized successfully');
}

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
  }
}
