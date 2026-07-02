# PandaWiki RAG Service

兼容 raglite-go-sdk API 的 RAG（检索增强生成）服务。

## 功能

- **数据集管理**：创建、删除、更新、列出数据集
- **文档管理**：上传、解析、删除文档，支持全格式（PDF/Word/Excel/Markdown/HTML/CSV/JSON/XML）
- **向量检索**：基于 pgvector 的语义搜索，支持 metadata 和 tags 过滤
- **模型管理**：管理 Embedding、Chat、Rerank 模型配置
- **多格式解析**：自动识别文件格式并解析文本内容

## 技术栈

- **运行时**: Node.js + TypeScript
- **Web 框架**: Express.js
- **向量存储**: PostgreSQL + pgvector
- **Embedding**: OpenAI 兼容 API / 本地模型

## 快速开始

### 使用 Docker Compose（推荐）

```bash
# 在项目根目录
docker-compose up -d rag-service
```

### 本地开发

```bash
# 安装依赖
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env 填写配置

# 运行数据库迁移
npm run migrate

# 启动开发服务
npm run dev
```

## 配置

| 环境变量 | 默认值 | 说明 |
|---------|--------|------|
| PORT | 8080 | 服务端口 |
| ADMIN_TOKEN | sk-1234567890 | Bearer Token |
| PG_HOST | localhost | PostgreSQL 地址 |
| PG_PORT | 5432 | PostgreSQL 端口 |
| PG_USER | panda-wiki | PostgreSQL 用户名 |
| PG_PASSWORD | panda-wiki-secret | PostgreSQL 密码 |
| PG_DATABASE | panda-wiki | 数据库名 |
| EMBEDDING_PROVIDER | openai | Embedding 提供商 (openai/local) |
| EMBEDDING_API_BASE | https://api.openai.com/v1 | Embedding API 地址 |
| EMBEDDING_API_KEY | - | Embedding API Key |
| EMBEDDING_MODEL | text-embedding-3-small | Embedding 模型名 |
| EMBEDDING_DIMENSION | 1536 | 向量维度 |
| CHUNK_SIZE | 512 | 文本分块大小 |
| CHUNK_OVERLAP | 50 | 分块重叠大小 |

## API 端点

所有端点兼容 raglite-go-sdk@v0.2.1。

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/health` | 健康检查 |
| POST | `/api/v1/datasets` | 创建数据集 |
| GET | `/api/v1/datasets` | 列出数据集 |
| GET | `/api/v1/datasets/:id` | 获取数据集 |
| PUT | `/api/v1/datasets/:id` | 更新数据集 |
| DELETE | `/api/v1/datasets/:id` | 删除数据集 |
| GET | `/api/v1/datasets/:id/stats` | 数据集统计 |
| POST | `/api/v1/datasets/:id/documents` | 上传文档 |
| GET | `/api/v1/datasets/:id/documents` | 列出文档 |
| GET | `/api/v1/datasets/:id/documents/:doc_id` | 获取文档 |
| DELETE | `/api/v1/datasets/:id/documents/:doc_id` | 删除文档 |
| POST | `/api/v1/datasets/:id/documents/batch-delete` | 批量删除 |
| PATCH | `/api/v1/datasets/:id/documents/:doc_id` | 更新文档 |
| POST | `/api/v1/search` | 向量检索 |
| POST | `/api/v1/models` | 创建模型 |
| GET | `/api/v1/models` | 列出模型 |
| GET | `/api/v1/models/:id` | 获取模型 |
| PUT | `/api/v1/models/:id` | 更新模型 |
| DELETE | `/api/v1/models/:id` | 删除模型 |
| POST | `/api/v1/models/upsert` | Upsert 模型 |
| POST | `/api/v1/models/check` | 检查模型 |
| POST | `/api/v1/models/provider/supported` | 供应商模型列表 |
