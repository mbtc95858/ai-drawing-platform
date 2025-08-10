# 环境配置说明

## 概述

本项目已优化环境变量依赖，提高了跨平台兼容性和可移植性。

## 环境变量配置

### 1. 创建 .env 文件

在 `webapp/backend/` 目录下创建 `.env` 文件，参考 `.env.example`：

```bash
cp .env.example .env
```

### 2. 配置 FFmpeg 路径

根据你的系统环境配置 FFmpeg 路径：

#### Windows 系统
```env
# 如果 FFmpeg 在系统 PATH 中
FFPROBE_PATH=ffprobe
FFMPEG_PATH=ffmpeg

# 如果使用自定义路径
FFPROBE_PATH=C:\\path\\to\\ffprobe.exe
FFMPEG_PATH=C:\\path\\to\\ffmpeg.exe
```

#### Linux/macOS 系统
```env
# 通常 FFmpeg 在系统 PATH 中
FFPROBE_PATH=ffprobe
FFMPEG_PATH=ffmpeg

# 如果使用自定义路径
FFPROBE_PATH=/usr/local/bin/ffprobe
FFMPEG_PATH=/usr/local/bin/ffmpeg
```

### 3. 环境设置

```env
# 开发环境
ENVIRONMENT=development

# 生产环境
ENVIRONMENT=production
```

## FFmpeg 安装

### Windows
1. 下载 FFmpeg: https://ffmpeg.org/download.html
2. 解压到目录（如 `C:\ffmpeg`）
3. 将 `C:\ffmpeg\bin` 添加到系统 PATH
4. 或在 `.env` 中指定完整路径

### Ubuntu/Debian
```bash
sudo apt update
sudo apt install ffmpeg
```

### macOS
```bash
# 使用 Homebrew
brew install ffmpeg

# 使用 MacPorts
sudo port install ffmpeg
```

## Docker 部署

使用 Docker 时，FFmpeg 已自动安装在容器中，无需额外配置：

```bash
docker-compose up --build
```

## 验证安装

运行以下命令验证 FFmpeg 是否正确安装：

```bash
# 验证 ffprobe
ffprobe -version

# 验证 ffmpeg
ffmpeg -version
```

## 故障排除

### 1. FFmpeg 未找到
- 确保 FFmpeg 已正确安装
- 检查 PATH 环境变量
- 在 `.env` 文件中指定完整路径

### 2. 权限问题
- 确保应用有权限访问 FFmpeg 可执行文件
- 在 Linux/macOS 上检查文件权限

### 3. 路径问题
- Windows 路径使用双反斜杠 `\\`
- 或使用正斜杠 `/`
- 避免路径中包含空格和特殊字符

## 配置类使用

项目中的 `config.py` 模块提供了统一的配置管理：

```python
from config import config

# 获取 FFmpeg 路径
ffprobe_path = config.ffprobe_path
ffmpeg_path = config.ffmpeg_path

# 检查环境
if config.is_development:
    print("开发环境")
```

这种方式确保了配置的一致性和可维护性。