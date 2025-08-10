# Docker 部署指南

本项目支持完整的 Docker 容器化部署，包含前端和后端服务。

## 快速开始

### 1. 构建并启动所有服务

```bash
# 构建并启动所有服务
docker-compose up --build

# 后台运行
docker-compose up --build -d
```

### 2. 访问应用

- **前端界面**: http://localhost:3002
- **后端API**: http://localhost:8000
- **API文档**: http://localhost:8000/docs

### 3. 停止服务

```bash
# 停止所有服务
docker-compose down

# 停止并删除数据卷
docker-compose down -v
```

## 服务架构

### 后端服务 (FastAPI)
- **端口**: 8000
- **技术栈**: Python 3.11, FastAPI, SQLAlchemy
- **数据持久化**: SQLite 数据库
- **文件存储**: uploads, outputs, collections 目录

### 前端服务 (React + Vite)
- **端口**: 3002
- **技术栈**: React 18, TypeScript, Vite
- **构建**: 生产环境优化构建

## 高级配置

### 环境变量

可以通过 `.env` 文件或 `docker-compose.yml` 中的 `environment` 配置环境变量：

```yaml
services:
  backend:
    environment:
      - DATABASE_URL=sqlite:///./collections.db
      - DEBUG=false
  frontend:
    environment:
      - VITE_API_URL=http://backend:8000
```

### 数据持久化

重要数据目录已配置为数据卷挂载：
- `./webapp/backend/collections` - 数据库和集合文件
- `./webapp/backend/uploads` - 用户上传文件
- `./webapp/backend/outputs` - 生成的输出文件

### 健康检查

后端服务配置了健康检查，确保服务正常运行：
- 检查间隔：30秒
- 超时时间：10秒
- 重试次数：3次

## 生产环境部署

### 1. 构建生产镜像

```bash
# 构建所有镜像
docker-compose build

# 推送到镜像仓库（可选）
docker tag test_backend:latest your-registry/ai-drawing-backend:latest
docker tag test_frontend:latest your-registry/ai-drawing-frontend:latest
docker push your-registry/ai-drawing-backend:latest
docker push your-registry/ai-drawing-frontend:latest
```

### 2. 服务器部署

```bash
# 在服务器上拉取代码
git clone <your-repo>
cd <project-directory>

# 启动服务
docker-compose up -d
```

### 3. 反向代理配置 (Nginx)

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # 前端
    location / {
        proxy_pass http://localhost:3002;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # 后端API
    location /api/ {
        proxy_pass http://localhost:8000/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

## 故障排除

### 查看日志

```bash
# 查看所有服务日志
docker-compose logs

# 查看特定服务日志
docker-compose logs backend
docker-compose logs frontend

# 实时查看日志
docker-compose logs -f
```

### 重新构建服务

```bash
# 重新构建特定服务
docker-compose build backend
docker-compose up -d backend

# 强制重新构建所有服务
docker-compose build --no-cache
docker-compose up -d
```

### 进入容器调试

```bash
# 进入后端容器
docker-compose exec backend bash

# 进入前端容器
docker-compose exec frontend sh
```

## 优势

✅ **环境一致性**: 开发、测试、生产环境完全一致  
✅ **快速部署**: 一键启动所有服务  
✅ **依赖隔离**: 不依赖宿主机环境  
✅ **易于扩展**: 支持水平扩展和负载均衡  
✅ **数据持久化**: 重要数据不会丢失  
✅ **健康监控**: 自动检测服务状态  

现在您的应用已经完全容器化，可以在任何支持 Docker 的环境中一键部署！