import aiohttp
import aiofiles
import asyncio
from pathlib import Path
from typing import Optional, Dict, Any, Tuple
from urllib.parse import urlparse, unquote
import hashlib
import mimetypes
from datetime import datetime
import os
from sqlalchemy.orm import Session
from database_models import File, Collection
from database import get_db
import logging
import ffmpeg
from config import config

# 配置日志
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# 文件存储配置
BASE_STORAGE_PATH = Path("collections")
MAX_FILE_SIZE = 100 * 1024 * 1024  # 100MB
ALLOWED_EXTENSIONS = {
    'image': {'.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg'},
    'video': {'.mp4', '.avi', '.mov', '.wmv', '.flv', '.webm', '.mkv'}
}
DOWNLOAD_TIMEOUT = 300  # 5分钟超时
MAX_CONCURRENT_DOWNLOADS = 3

# 全局下载信号量
download_semaphore = asyncio.Semaphore(MAX_CONCURRENT_DOWNLOADS)

class FileDownloadError(Exception):
    """文件下载异常"""
    pass

class FileValidationError(Exception):
    """文件验证异常"""
    pass

def get_file_type(filename: str) -> Optional[str]:
    """根据文件扩展名判断文件类型"""
    ext = Path(filename).suffix.lower()
    for file_type, extensions in ALLOWED_EXTENSIONS.items():
        if ext in extensions:
            return file_type
    return None

def generate_file_hash(content: bytes) -> str:
    """生成文件内容的MD5哈希"""
    return hashlib.md5(content).hexdigest()

def get_filename_from_url(url: str) -> str:
    """从URL中提取文件名"""
    parsed = urlparse(url)
    filename = unquote(Path(parsed.path).name)
    
    # 如果没有文件名或扩展名，生成一个
    if not filename or '.' not in filename:
        url_hash = hashlib.md5(url.encode()).hexdigest()[:8]
        filename = f"file_{url_hash}"
    
    return filename

def get_storage_path(file_type: str, filename: str) -> Path:
    """生成文件存储路径"""
    today = datetime.now().strftime("%Y-%m-%d")
    storage_dir = BASE_STORAGE_PATH / file_type / today
    storage_dir.mkdir(parents=True, exist_ok=True)
    
    # 确保文件名唯一
    base_path = storage_dir / filename
    counter = 1
    while base_path.exists():
        name_part = Path(filename).stem
        ext_part = Path(filename).suffix
        new_filename = f"{name_part}_{counter}{ext_part}"
        base_path = storage_dir / new_filename
        counter += 1
    
    return base_path

async def validate_file_content(content: bytes, filename: str) -> Tuple[str, str]:
    """验证文件内容和类型"""
    if len(content) == 0:
        raise FileValidationError("文件内容为空")
    
    if len(content) > MAX_FILE_SIZE:
        raise FileValidationError(f"文件大小超过限制 ({MAX_FILE_SIZE / 1024 / 1024:.1f}MB)")
    
    # 检测MIME类型
    mime_type, _ = mimetypes.guess_type(filename)
    file_type = get_file_type(filename)
    
    if not file_type:
        raise FileValidationError(f"不支持的文件类型: {filename}")
    
    # 简单的文件头验证
    if file_type == 'image':
        # 检查常见图片文件头
        image_signatures = [
            b'\xff\xd8\xff',  # JPEG
            b'\x89PNG\r\n\x1a\n',  # PNG
            b'GIF87a', b'GIF89a',  # GIF
            b'RIFF',  # WebP (需要进一步检查)
            b'BM',  # BMP
        ]
        
        if not any(content.startswith(sig) for sig in image_signatures):
            # WebP特殊检查
            if not (content.startswith(b'RIFF') and b'WEBP' in content[:12]):
                logger.warning(f"图片文件头验证失败: {filename}")
    
    elif file_type == 'video':
        # 检查常见视频文件头
        video_signatures = [
            b'\x00\x00\x00\x18ftypmp4',  # MP4
            b'\x00\x00\x00\x20ftypmp4',  # MP4
            b'RIFF',  # AVI
            b'\x1aE\xdf\xa3',  # MKV
        ]
        
        if not any(content.startswith(sig) for sig in video_signatures):
            logger.warning(f"视频文件头验证失败: {filename}")
    
    return file_type, mime_type or 'application/octet-stream'

async def download_file_from_url(url: str, session: aiohttp.ClientSession) -> Tuple[bytes, str]:
    """从URL下载文件"""
    try:
        async with session.get(url, timeout=aiohttp.ClientTimeout(total=DOWNLOAD_TIMEOUT)) as response:
            if response.status != 200:
                raise FileDownloadError(f"HTTP错误: {response.status}")
            
            # 检查Content-Length
            content_length = response.headers.get('Content-Length')
            if content_length and int(content_length) > MAX_FILE_SIZE:
                raise FileDownloadError(f"文件大小超过限制: {content_length} bytes")
            
            # 获取文件名
            filename = get_filename_from_url(url)
            
            # 尝试从Content-Disposition获取文件名
            content_disposition = response.headers.get('Content-Disposition', '')
            if 'filename=' in content_disposition:
                try:
                    filename = content_disposition.split('filename=')[1].strip('"\'')
                except:
                    pass
            
            # 下载文件内容
            content = await response.read()
            
            return content, filename
            
    except asyncio.TimeoutError:
        raise FileDownloadError("下载超时")
    except aiohttp.ClientError as e:
        raise FileDownloadError(f"网络错误: {str(e)}")
    except Exception as e:
        raise FileDownloadError(f"下载失败: {str(e)}")

async def save_file_to_storage(content: bytes, filename: str, file_type: str) -> Path:
    """保存文件到存储目录"""
    storage_path = get_storage_path(file_type, filename)
    
    try:
        async with aiofiles.open(storage_path, 'wb') as f:
            await f.write(content)
        
        logger.info(f"文件保存成功: {storage_path}")
        return storage_path
        
    except Exception as e:
        # 清理可能创建的文件
        if storage_path.exists():
            storage_path.unlink()
        raise FileDownloadError(f"文件保存失败: {str(e)}")

async def download_and_store_file(url: str, db: Session) -> Dict[str, Any]:
    """下载并存储文件的主要函数"""
    async with download_semaphore:  # 限制并发下载数
        try:
            # 检查文件是否已存在
            existing_file = db.query(File).filter(File.original_url == url).first()
            if existing_file:
                return {
                    'success': True,
                    'file_id': existing_file.id,
                    'message': '文件已存在',
                    'file_path': existing_file.local_path
                }
            
            # 下载文件
            async with aiohttp.ClientSession() as session:
                content, filename = await download_file_from_url(url, session)
            
            # 验证文件
            file_type, mime_type = await validate_file_content(content, filename)
            
            # 生成文件哈希
            file_hash = generate_file_hash(content)
            
            # 检查是否有相同内容的文件
            existing_hash_file = db.query(File).filter(File.file_hash == file_hash).first()
            if existing_hash_file:
                # 创建新的URL记录，但指向相同的文件
                file_format = filename.split('.')[-1].lower() if '.' in filename else 'unknown'
                new_file = File(
                    original_url=url,
                    filename=filename,
                    local_path=existing_hash_file.local_path,
                    file_type=file_type,
                    file_format=file_format,
                    file_size=len(content),
                    mime_type=mime_type,
                    file_hash=file_hash,
                    download_status='completed',
                    duration=existing_hash_file.duration  # 复用已有文件的时长信息
                )
                db.add(new_file)
                db.commit()
                db.refresh(new_file)
                
                return {
                    'success': True,
                    'file_id': new_file.id,
                    'message': '文件内容已存在，创建新记录',
                    'file_path': new_file.local_path
                }
            
            # 保存文件
            storage_path = await save_file_to_storage(content, filename, file_type)
            
            # 提取视频时长（如果是视频文件）
            duration = None
            if file_type == "video":
                try:
                    probe = ffmpeg.probe(str(storage_path), cmd=config.ffprobe_path)
                    duration = float(probe['streams'][0]['duration'])
                except Exception as e:
                    logger.warning(f"无法提取视频时长: {str(e)}")
                    duration = None
            
            # 创建数据库记录
            file_format = filename.split('.')[-1].lower() if '.' in filename else 'unknown'
            file_record = File(
                original_url=url,
                filename=filename,
                local_path=str(storage_path),
                file_type=file_type,
                file_format=file_format,
                file_size=len(content),
                mime_type=mime_type,
                file_hash=file_hash,
                download_status='completed',
                duration=duration
            )
            
            db.add(file_record)
            db.commit()
            db.refresh(file_record)
            
            logger.info(f"文件下载完成: {url} -> {storage_path}")
            
            return {
                'success': True,
                'file_id': file_record.id,
                'message': '文件下载成功',
                'file_path': str(storage_path),
                'file_type': file_type,
                'file_size': len(content)
            }
            
        except (FileDownloadError, FileValidationError) as e:
            logger.error(f"文件处理失败 {url}: {str(e)}")
            return {
                'success': False,
                'error': str(e),
                'url': url
            }
        except Exception as e:
            logger.error(f"未知错误 {url}: {str(e)}")
            return {
                'success': False,
                'error': f'未知错误: {str(e)}',
                'url': url
            }

def get_file_info(file_path: str) -> Dict[str, Any]:
    """获取文件信息"""
    path = Path(file_path)
    if not path.exists():
        return {'exists': False}
    
    stat = path.stat()
    return {
        'exists': True,
        'size': stat.st_size,
        'modified': datetime.fromtimestamp(stat.st_mtime).isoformat(),
        'type': get_file_type(path.name)
    }

def cleanup_orphaned_files(db: Session) -> Dict[str, int]:
    """清理孤立文件（数据库中不存在但磁盘上存在的文件）"""
    cleaned_count = 0
    total_size = 0
    
    if not BASE_STORAGE_PATH.exists():
        return {'cleaned_count': 0, 'total_size': 0}
    
    # 获取数据库中所有文件路径
    db_files = {file.local_path for file in db.query(File).all()}
    
    # 遍历存储目录
    for file_path in BASE_STORAGE_PATH.rglob('*'):
        if file_path.is_file():
            file_path_str = str(file_path)
            if file_path_str not in db_files:
                try:
                    file_size = file_path.stat().st_size
                    file_path.unlink()
                    cleaned_count += 1
                    total_size += file_size
                    logger.info(f"清理孤立文件: {file_path}")
                except Exception as e:
                    logger.error(f"清理文件失败 {file_path}: {e}")
    
    return {'cleaned_count': cleaned_count, 'total_size': total_size}