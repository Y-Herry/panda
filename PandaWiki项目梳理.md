# PandaWiki 项目完整梳理

## 一、技术栈总览

### 后端 (`backend/`)

| 类别 | 技术 |
|---|---|
| 语言 | **Go 1.24.3** |
| HTTP 框架 | **Echo v4** |
| 数据库 | **PostgreSQL** (通过 GORM ORM) |
| 消息队列 | **NATS** |
| 缓存 | **Redis** (go-redis) |
| 对象存储 | **MinIO** (S3 兼容) |
| AI/LLM | **Eino 框架** + DeepSeek / OpenAI / Ollama / Gemini 适配器 |
| RAG | `chaitin/raglite-go-sdk` |
| 认证 | JWT + LDAP |
| 依赖注入 | Google Wire (编译时) |
| API 文档 | Swaggo (Swagger) |
| 链路追踪 | OpenTelemetry + Sentry |
| 配置管理 | Viper (读取 `config.yml` + 环境变量覆盖) |
| 数据库迁移 | golang-migrate |

### 前端 - 管理后台 (`web/admin/`)

| 类别 | 技术 |
|---|---|
| 框架 | **React 19 + Vite 6** |
| UI 库 | **Material-UI (MUI) 7** |
| 状态管理 | **Redux Toolkit** |
| 路由 | React Router DOM 7 |
| 富文本编辑 | **Tiptap** + Yjs 协同编辑 |
| 图表 | ECharts |
| 拖拽 | DnD Kit |

### 前端 - 用户端 Wiki (`web/app/`)

| 类别 | 技术 |
|---|---|
| 框架 | **Next.js 16 + React 19** (SSR) |
| UI 库 | **Material-UI 7** |
| Markdown 渲染 | markdown-it + react-markdown |
| 图表/公式 | **Mermaid** (流程图) + **KaTeX** (数学公式) |

### 共享包 (`web/packages/`)

- `@panda-wiki/icons` — 图标组件库
- `@panda-wiki/themes` — 主题定义
- `@panda-wiki/ui` — 共享 UI 组件 (GSAP 动画、Swiper 轮播)

---

## 二、目录结构与功能

```
PandaWiki-main/
├── backend/                  # Go 后端服务
│   ├── cmd/
│   │   ├── api/              # HTTP API 服务入口 (端口 8000)
│   │   ├── consumer/         # 消息队列消费者 (异步任务处理)
│   │   └── migrate/          # 数据库迁移工具
│   ├── handler/              # HTTP 请求处理器
│   ├── usecase/              # 业务逻辑层
│   ├── repo/                 # 数据访问层
│   ├── domain/               # 领域模型
│   ├── api/                  # API 请求/响应结构体
│   ├── store/                # 存储抽象 + SQL 迁移文件
│   ├── mq/                   # 消息队列封装
│   ├── middleware/            # 认证、日志等中间件
│   ├── config/               # 配置读取 (config.yml + env)
│   ├── pkg/                  # 通用工具函数
│   ├── setup/                # 初始化逻辑
│   ├── server/               # 服务启动引导
│   ├── apm/ + telemetry/     # 监控与链路追踪
│   └── pro/                  # Pro 版本 (git submodule)
│
├── web/                      # 前端 monorepo (pnpm workspace)
│   ├── admin/                # 管理后台 (Vite + React)
│   ├── app/                  # 用户端 Wiki (Next.js SSR)
│   └── packages/
│       ├── icons/            # 图标库
│       ├── themes/           # 主题
│       └── ui/               # 共享 UI 组件
│
├── sdk/rag/                  # RAG SDK (Go)
│   ├── client.go             # RAG 客户端
│   ├── dataset.go            # 数据集管理
│   ├── document.go           # 文档操作
│   ├── chunk.go              # 文本分块
│   └── retrieval.go          # 检索操作
│
├── images/                   # README 截图素材
├── .github/                  # CI/CD 工作流
├── AGENTS.md                 # AI 编码代理指南
├── CONTRIBUTING.md           # 贡献指南
└── PROJECT_STRUCTURE.md      # 项目结构文档
```

---

## 三、本地启动方式

### 方式一：Docker Compose（推荐，最简单）

项目设计上依赖以下外部服务：PostgreSQL、Redis、NATS、MinIO、RAG 服务。官方推荐用 Docker Compose 部署：

```bash
cd backend
make dev    # 构建 Docker 镜像 + 在 deploy/ 目录启动 docker compose
```

> ⚠️ `deploy/` 目录被 `.gitignore` 忽略了，不在仓库中。你可能需要自行准备或从其他渠道获取。

### 方式二：前后端分别本地启动

#### 1. 启动后端

```bash
# 前提：本地已安装 Go 1.24+，并启动好 PostgreSQL、Redis、NATS、MinIO

cd backend

# 安装依赖
go mod tidy

# 生成 Swagger + Wire 代码
make generate

# 准备 config.yml（参考 backend/config/config.go 中的默认值）
# 需要配置 PG_DSN、REDIS_ADDR、MQ_NATS_SERVER、S3_ENDPOINT 等

# 运行数据库迁移
go run ./cmd/migrate

# 启动 API 服务
go run ./cmd/api

# 另开终端，启动消费者
go run ./cmd/consumer
```

#### 2. 启动前端

```bash
cd web

# 安装依赖（强制使用 pnpm）
pnpm install

# 方式 A：同时启动 admin + app
pnpm dev

# 方式 B：分别启动
cd web/admin && pnpm dev       # Vite 开发服务器
cd web/app && pnpm dev         # Next.js，端口 3010
```

#### 3. 前端环境变量配置

在 `web/admin/` 和 `web/app/` 下分别创建 `.env.local` 文件：

```bash
# web/admin/.env.local
TARGET=http://localhost:8000          # 后端 API 地址
DEV_KB_ID=your-knowledge-base-id     # 开发用的知识库 ID

# web/app/.env.local
TARGET=http://localhost:8000
```

#### 4. 生成 API 客户端（可选）

```bash
cd web
pnpm api    # 根据 Swagger 重新生成 API 类型和客户端代码
```

---

## 四、架构简图

```
┌──────────────┐     ┌──────────────┐
│  Admin (Vite) │     │ App (Next.js)│
│  管理后台      │     │  用户端 Wiki  │
└──────┬───────┘     └──────┬───────┘
       │  /api               │
       └──────────┬──────────┘
                  ▼
         ┌────────────────┐
         │  API Server     │  Go + Echo, 端口 8000
         │  (cmd/api)      │
         └───────┬────────┘
                 │
    ┌────────────┼────────────┐
    ▼            ▼            ▼
┌───────┐  ┌─────────┐  ┌─────────┐
│PostgreSQL│ │  Redis  │  │  NATS   │
│  数据库   │  │  缓存    │  │ 消息队列 │
└───────┘  └─────────┘  └────┬────┘
                              ▼
                     ┌────────────────┐
                     │ Consumer Worker │  异步任务处理
                     │ (cmd/consumer)  │
                     └───────┬────────┘
                             │
                     ┌───────┴───────┐
                     ▼               ▼
               ┌─────────┐    ┌──────────┐
               │  MinIO   │    │ RAG 服务  │
               │ 对象存储   │    │ (向量检索) │
               └─────────┘    └──────────┘
```

---

## 五、后端分层架构

| 层级 | 目录 | 职责 |
|---|---|---|
| Handler | `handler/` | HTTP 请求处理，参数校验，调用 usecase |
| Usecase | `usecase/` | 业务逻辑编排 |
| Repository | `repo/` | 数据访问与持久化 |
| Domain | `domain/` | 领域模型定义 |
| API | `api/` | 请求/响应 DTO 结构体 |
| Store | `store/` | 数据库抽象层 + SQL 迁移文件 |
| MQ | `mq/` | 消息队列生产/消费封装 |
| Middleware | `middleware/` | 认证鉴权、日志、跨域等中间件 |
| Config | `config/` | 配置文件读取 (Viper) |
| Setup | `setup/` | 依赖注入与初始化 |
| Server | `server/` | Echo 服务器启动引导 |
| APM/Telemetry | `apm/`, `telemetry/` | OpenTelemetry 链路追踪 + Sentry 错误上报 |

---

## 六、CI/CD 工作流

| 工作流 | 触发条件 | 功能 |
|---|---|---|
| `backend.yml` | Tag push `v*` | 构建 api + consumer Docker 镜像（含 Pro 版），推送至阿里云容器镜像服务 |
| `backend_check.yml` | PR 到 `main` 且改动 `backend/` | 运行 golangci-lint、go mod 检查、构建镜像（不推送） |
| `web.yml` | Tag push / 分支 push / PR 到 `main` 且改动 `web/` | 安装 pnpm，构建 admin + app，打包 Docker 镜像，Tag 时推送 |

---

## 七、关键注意事项

1. **Monorepo 架构**：仓库包含 4 个可部署产物 — `panda-wiki-api`、`panda-wiki-consumer`、`panda-wiki-nginx`（管理后台）、`panda-wiki-app`（用户端）
2. **Pro 版本**：`backend/pro` 是 git submodule（PandaWikiPro），有独立的 Dockerfile 和 Wire/Swagger 生成目标
3. **部署方式**：官方推荐 Docker Compose，`deploy/` 目录被 gitignore，不在仓库中
4. **外部依赖**：PostgreSQL、Redis、NATS、MinIO、RAG 服务是必须的，Caddy（反向代理）是可选的
5. **前端双应用**：管理后台用 Vite 开发服务器，用户端用 Next.js SSR，两者通过 pnpm workspace 共享组件库
6. **前端包管理器**：强制使用 pnpm（通过 `only-allow` 脚本检查），不支持 npm/yarn
