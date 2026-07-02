import { getPool } from '../db';

export interface Dataset {
  id: string;
  name: string;
  description: string;
  config: any;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface CreateDatasetInput {
  name: string;
  description?: string;
  config?: any;
}

export interface UpdateDatasetInput {
  name?: string;
  description?: string;
  config?: any;
  status?: string;
}

export async function createDataset(input: CreateDatasetInput): Promise<Dataset> {
  const pool = await getPool();
  const result = await pool.query(
    `INSERT INTO rag_datasets (name, description, config)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [input.name, input.description || '', JSON.stringify(input.config || {})]
  );
  return result.rows[0];
}

export async function getDataset(id: string): Promise<Dataset | null> {
  const pool = await getPool();
  const result = await pool.query('SELECT * FROM rag_datasets WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function listDatasets(params?: { status?: string }): Promise<{ datasets: Dataset[]; total: number }> {
  const pool = await getPool();
  let query = 'SELECT * FROM rag_datasets';
  const values: any[] = [];

  if (params?.status) {
    query += ' WHERE status = $1';
    values.push(params.status);
  }

  query += ' ORDER BY created_at DESC';

  const result = await pool.query(query, values);
  return {
    datasets: result.rows,
    total: result.rows.length,
  };
}

export async function updateDataset(id: string, input: UpdateDatasetInput): Promise<Dataset | null> {
  const pool = await getPool();
  const sets: string[] = [];
  const values: any[] = [];
  let idx = 1;

  if (input.name !== undefined) {
    sets.push(`name = $${idx++}`);
    values.push(input.name);
  }
  if (input.description !== undefined) {
    sets.push(`description = $${idx++}`);
    values.push(input.description);
  }
  if (input.config !== undefined) {
    sets.push(`config = $${idx++}`);
    values.push(JSON.stringify(input.config));
  }
  if (input.status !== undefined) {
    sets.push(`status = $${idx++}`);
    values.push(input.status);
  }

  sets.push(`updated_at = NOW()`);
  values.push(id);

  const result = await pool.query(
    `UPDATE rag_datasets SET ${sets.join(', ')} WHERE id = $${idx} RETURNING *`,
    values
  );
  return result.rows[0] || null;
}

export async function deleteDataset(id: string): Promise<boolean> {
  const pool = await getPool();
  const result = await pool.query('DELETE FROM rag_datasets WHERE id = $1', [id]);
  return (result.rowCount || 0) > 0;
}

export async function getDatasetStats(datasetId: string): Promise<any> {
  const pool = await getPool();

  const datasetResult = await pool.query('SELECT * FROM rag_datasets WHERE id = $1', [datasetId]);
  if (datasetResult.rows.length === 0) return null;

  const statsResult = await pool.query(
    `SELECT
       COUNT(*) as total_documents,
       COUNT(*) FILTER (WHERE status = 'pending') as pending_docs,
       COUNT(*) FILTER (WHERE status = 'processing') as processing_docs,
       COUNT(*) FILTER (WHERE status = 'completed') as completed_docs,
       COUNT(*) FILTER (WHERE status = 'failed') as failed_docs,
       COALESCE(SUM(file_size), 0) as total_file_size
     FROM rag_documents WHERE dataset_id = $1`,
    [datasetId]
  );

  return {
    dataset: datasetResult.rows[0],
    ...statsResult.rows[0],
  };
}
