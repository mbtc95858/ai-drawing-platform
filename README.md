# AI Drawing Platform

一个基于 FastAPI 和 React 的全栈 AI 绘图平台，支持多种 AI 后端和工作流管理。

## 🚀 快速开始

### 使用 Docker（推荐）

```bash
# 克隆项目
git clone <repository-url>
cd ai-drawing-platform

# 启动所有服务
docker-compose up --build
```

访问应用：
- **前端界面**: http://localhost:3002
- **后端API**: http://localhost:8000
- **API文档**: http://localhost:8000/docs

### 本地开发

#### 后端开发

```bash
cd webapp/backend

# 激活虚拟环境
.venv\Scripts\activate  # Windows
# source .venv/bin/activate  # Linux/macOS

# 安装依赖
pip install -r requirements.txt

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件配置必要参数

# 启动后端服务
python main.py
```

#### 前端开发

```bash
cd webapp/frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

## 📁 项目结构

```
.
├── docs/                   # 项目文档
│   └── deployment.md       # Docker 部署指南
├── scripts/                # 开发脚本
├── tasks/                  # 项目任务管理
├── webapp/                 # 应用代码
│   ├── backend/           # FastAPI 后端
│   │   ├── .venv/         # Python 虚拟环境
│   │   ├── .env           # 环境配置
│   │   ├── config.py      # 配置管理
│   │   ├── main.py        # 应用入口
│   │   └── ...            # 其他后端文件
│   └── frontend/          # React 前端
│       ├── src/           # 源代码
│       ├── package.json   # 依赖配置
│       └── ...            # 其他前端文件
├── docker-compose.yml     # Docker 编排配置
├── .dockerignore          # Docker 忽略文件
└── README.md              # 项目说明（本文件）
```

## 🛠️ 技术栈

### 后端
- **框架**: FastAPI
- **数据库**: SQLite
- **异步**: asyncio, aiofiles
- **媒体处理**: FFmpeg
- **部署**: Docker, Uvicorn

### 前端
- **框架**: React 18
- **构建工具**: Vite
- **语言**: TypeScript
- **状态管理**: Zustand
- **UI组件**: Radix UI
- **样式**: Tailwind CSS

## 📚 文档

- [Docker 部署指南](docs/deployment.md)
- [环境配置说明](webapp/backend/ENVIRONMENT_SETUP.md)
- [API 文档](http://localhost:8000/docs) (启动后端后访问)

## 🔧 开发指南

### 环境要求

- **Node.js**: >= 18.0.0
- **Python**: >= 3.11
- **Docker**: >= 20.0.0 (可选)
- **FFmpeg**: 用于媒体处理

### 代码规范

- 后端遵循 PEP 8 Python 代码规范
- 前端使用 ESLint 和 Prettier 进行代码格式化
- 提交信息遵循 Conventional Commits 规范

### 测试

```bash
# 后端测试
cd webapp/backend
pytest

# 前端测试
cd webapp/frontend
npm test
```

## 🚀 部署

### 生产环境部署

详细的部署指南请参考 [Docker 部署指南](docs/deployment.md)。

### 环境变量配置

关键环境变量：
- `ENVIRONMENT`: 运行环境 (development/production)
- `FFPROBE_PATH`: FFprobe 可执行文件路径
- `FFMPEG_PATH`: FFmpeg 可执行文件路径
- `DATABASE_URL`: 数据库连接字符串

完整配置说明请参考 [环境配置说明](webapp/backend/ENVIRONMENT_SETUP.md)。

## 🤝 贡献

1. Fork 项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。

## 🆘 支持

如果您遇到问题或有疑问，请：

1. 查看 [文档](docs/)
2. 搜索 [Issues](../../issues)
3. 创建新的 [Issue](../../issues/new)

---

**快速链接**: [部署指南](docs/deployment.md) | [API文档](http://localhost:8000/docs) | [环境配置](webapp/backend/ENVIRONMENT_SETUP.md)