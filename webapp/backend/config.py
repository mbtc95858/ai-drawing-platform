import os
from pathlib import Path
from typing import Optional

class Config:
    """应用配置管理类"""
    
    def __init__(self):
        # 加载.env文件（如果存在）
        self._load_env_file()
    
    def _load_env_file(self):
        """加载.env文件中的环境变量"""
        env_file = Path(__file__).parent / '.env'
        if env_file.exists():
            with open(env_file, 'r', encoding='utf-8') as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith('#') and '=' in line:
                        key, value = line.split('=', 1)
                        os.environ.setdefault(key.strip(), value.strip())
    
    @property
    def ffprobe_path(self) -> str:
        """获取ffprobe可执行文件路径"""
        return os.getenv('FFPROBE_PATH', 'ffprobe')
    
    @property
    def ffmpeg_path(self) -> str:
        """获取ffmpeg可执行文件路径"""
        return os.getenv('FFMPEG_PATH', 'ffmpeg')
    
    @property
    def environment(self) -> str:
        """获取运行环境"""
        return os.getenv('ENVIRONMENT', 'production')
    
    @property
    def is_development(self) -> bool:
        """判断是否为开发环境"""
        return self.environment.lower() == 'development'
    
    @property
    def port(self) -> int:
        """获取端口号"""
        return int(os.getenv('PORT', 8000))
    
    @property
    def host(self) -> str:
        """获取主机地址"""
        return os.getenv('HOST', '0.0.0.0')
    
    @property
    def base_url(self) -> str:
        """获取基础URL"""
        return os.getenv('BASE_URL', f'http://localhost:{self.port}')
    
    @property
    def log_level(self) -> str:
        """获取日志级别"""
        return os.getenv('LOG_LEVEL', 'INFO')

# 全局配置实例
config = Config()