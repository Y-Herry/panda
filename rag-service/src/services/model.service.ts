import { getPool } from '../db';
import { v4 as uuidv4 } from 'uuid';

export interface Model {
  id: string;
  name: string;
  model_type: string;
  provider: string;
  model_name: string;
  config: any;
  capabilities: any;
  status: string;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateModelInput {
  name: string;
  model_type: string;
  provider?: string;
  model_name?: string;
  config?: any;
  capabilities?: any;
  is_default?: boolean;
}

export interface UpdateModelInput {
  name?: string;
  model_type?: string;
  provider?: string;
  model_name?: string;
  config?: any;
  capabilities?: any;
  status?: string;
  is_default?: boolean;
  is_active?: boolean;
}

export interface UpsertModelInput {
  name?: string;
  model_type: string;
  provider: string;
  model_name: string;
  config: any;
  capabilities?: any;
  is_default?: boolean;
  is_active?: boolean;
}

export async function createModel(input: CreateModelInput): Promise<Model> {
  const pool = await getPool();
  const result = await pool.query(
    `INSERT INTO rag_models (name, model_type, provider, model_name, config, capabilities, is_default)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      input.name,
      input.model_type,
      input.provider || '',
      input.model_name || '',
      JSON.stringify(input.config || {}),
      JSON.stringify(input.capabilities || {}),
      input.is_default || false,
    ]
  );
  return result.rows[0];
}

export async function getModel(id: string): Promise<Model | null> {
  const pool = await getPool();
  const result = await pool.query('SELECT * FROM rag_models WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function listModels(params?: {
  modelType?: string;
  provider?: string;
  status?: string;
}): Promise<{ models: Model[]; total: number }> {
  const pool = await getPool();
  let query = 'SELECT * FROM rag_models WHERE 1=1';
  const values: any[] = [];
  let idx = 1;

  if (params?.modelType) {
    query += ` AND model_type = $${idx++}`;
    values.push(params.modelType);
  }
  if (params?.provider) {
    query += ` AND provider = $${idx++}`;
    values.push(params.provider);
  }
  if (params?.status) {
    query += ` AND status = $${idx++}`;
    values.push(params.status);
  }

  query += ' ORDER BY created_at DESC';

  const result = await pool.query(query, values);
  return { models: result.rows, total: result.rows.length };
}

export async function updateModel(id: string, input: UpdateModelInput): Promise<Model | null> {
  const pool = await getPool();
  const sets: string[] = [];
  const values: any[] = [];
  let idx = 1;

  if (input.name !== undefined) {
    sets.push(`name = $${idx++}`);
    values.push(input.name);
  }
  if (input.model_type !== undefined) {
    sets.push(`model_type = $${idx++}`);
    values.push(input.model_type);
  }
  if (input.provider !== undefined) {
    sets.push(`provider = $${idx++}`);
    values.push(input.provider);
  }
  if (input.model_name !== undefined) {
    sets.push(`model_name = $${idx++}`);
    values.push(input.model_name);
  }
  if (input.config !== undefined) {
    sets.push(`config = $${idx++}`);
    values.push(JSON.stringify(input.config));
  }
  if (input.capabilities !== undefined) {
    sets.push(`capabilities = $${idx++}`);
    values.push(JSON.stringify(input.capabilities));
  }
  if (input.status !== undefined) {
    sets.push(`status = $${idx++}`);
    values.push(input.status);
  }
  if (input.is_default !== undefined) {
    sets.push(`is_default = $${idx++}`);
    values.push(input.is_default);
  }
  if (input.is_active !== undefined) {
    sets.push(`is_active = $${idx++}`);
    values.push(input.is_active);
  }

  if (sets.length === 0) return getModel(id);

  sets.push(`updated_at = NOW()`);
  values.push(id);

  const result = await pool.query(
    `UPDATE rag_models SET ${sets.join(', ')} WHERE id = $${idx} RETURNING *`,
    values
  );
  return result.rows[0] || null;
}

export async function deleteModel(id: string): Promise<boolean> {
  const pool = await getPool();
  const result = await pool.query('DELETE FROM rag_models WHERE id = $1', [id]);
  return (result.rowCount || 0) > 0;
}

export async function upsertModel(input: UpsertModelInput): Promise<{ action: string; model: Model }> {
  const pool = await getPool();

  // Try to find existing model by provider + model_name + model_type
  const existing = await pool.query(
    `SELECT * FROM rag_models WHERE provider = $1 AND model_name = $2 AND model_type = $3`,
    [input.provider, input.model_name, input.model_type]
  );

  if (existing.rows.length > 0) {
    // Update existing
    const model = await updateModel(existing.rows[0].id, {
      name: input.name,
      config: input.config,
      capabilities: input.capabilities,
      is_default: input.is_default,
      is_active: input.is_active,
    });
    return { action: 'updated', model: model! };
  }

  // Create new
  const model = await createModel({
    name: input.name || input.model_name,
    model_type: input.model_type,
    provider: input.provider,
    model_name: input.model_name,
    config: input.config,
    capabilities: input.capabilities,
    is_default: input.is_default,
  });
  return { action: 'created', model };
}

export async function checkModel(input: {
  provider: string;
  model_name: string;
  config: any;
}): Promise<{ valid: boolean; error?: string; model_info?: any }> {
  // Basic validation
  if (!input.provider || !input.model_name) {
    return { valid: false, error: 'Provider and model_name are required' };
  }

  if (!input.config?.api_base && !input.config?.api_key) {
    return { valid: false, error: 'API base or API key is required' };
  }

  // Could optionally make a test API call here
  return {
    valid: true,
    model_info: {
      provider: input.provider,
      model_name: input.model_name,
    },
  };
}
