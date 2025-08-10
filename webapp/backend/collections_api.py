from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Request, UploadFile, File as FastAPIFile, Form
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, HttpUrl
from datetime import datetime
import os
import hashlib
import shutil
from pathlib import Path

from database import get_db, get_default_user_id, ensure_default_user, get_or_create_default_category, get_or_create_auto_category
from database_models import Collection, Category, File, User
from file_service import download_and_store_file
import logging
import ffmpeg
from config import config

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/collections", tags=["collections"])

# Pydantic模型
class CategoryCreate(BaseModel):
    name: str
    description: Optional[str] = None

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None

class CategoryResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    user_id: int
    created_at: datetime
    updated_at: datetime
    collection_count: int = 0

    class Config:
        from_attributes = True

class CollectionCreate(BaseModel):
    url: HttpUrl
    category_id: Optional[int] = None
    title: Optional[str] = None
    description: Optional[str] = None

class CollectionResponse(BaseModel):
    id: int
    title: Optional[str]
    description: Optional[str]
    user_id: int
    category_id: int
    file_id: int
    created_at: datetime
    updated_at: datetime
    
    # 关联数据
    category: CategoryResponse
    file: Dict[str, Any]

    class Config:
        from_attributes = True

class FileResponse(BaseModel):
    id: int
    original_url: str
    filename: str
    local_path: str
    file_type: str
    file_size: int
    duration: float = None
    mime_type: str
    file_hash: str
    download_status: str
    created_at: datetime

    class Config:
        from_attributes = True

# 分类管理API
@router.get("/categories", response_model=List[CategoryResponse])
async def get_categories(db: Session = Depends(get_db)):
    """获取用户的所有分类"""
    user_id = get_default_user_id()
    ensure_default_user(db)
    
    categories = db.query(Category).filter(Category.user_id == user_id).all()
    
    # 计算每个分类的收藏数量
    result = []
    for category in categories:
        collection_count = db.query(Collection).filter(
            Collection.category_id == category.id
        ).count()
        
        category_dict = {
            "id": category.id,
            "name": category.name,
            "description": category.description,
            "user_id": category.user_id,
            "created_at": category.created_at if category.created_at is not None else datetime.utcnow(),
            "updated_at": category.updated_at if category.updated_at is not None else datetime.utcnow(),
            "collection_count": collection_count
        }
        result.append(CategoryResponse(**category_dict))
    
    return result

@router.post("/categories", response_model=CategoryResponse)
async def create_category(category_data: CategoryCreate, db: Session = Depends(get_db)):
    """创建新分类"""
    user_id = get_default_user_id()
    ensure_default_user(db)
    
    # 检查分类名是否已存在
    existing = db.query(Category).filter(
        Category.user_id == user_id,
        Category.name == category_data.name
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="分类名已存在")
    
    category = Category(
        name=category_data.name,
        description=category_data.description,
        user_id=user_id
    )
    
    db.add(category)
    db.commit()
    db.refresh(category)
    
    return CategoryResponse(
        id=category.id,
        name=category.name,
        description=category.description,
        user_id=category.user_id,
        created_at=category.created_at,
        updated_at=category.updated_at,
        collection_count=0
    )

@router.put("/categories/{category_id}", response_model=CategoryResponse)
async def update_category(category_id: int, category_data: CategoryUpdate, db: Session = Depends(get_db)):
    """更新分类"""
    user_id = get_default_user_id()
    
    category = db.query(Category).filter(
        Category.id == category_id,
        Category.user_id == user_id
    ).first()
    
    if not category:
        raise HTTPException(status_code=404, detail="分类不存在")
    
    # 检查新名称是否与其他分类冲突
    if category_data.name and category_data.name != category.name:
        existing = db.query(Category).filter(
            Category.user_id == user_id,
            Category.name == category_data.name,
            Category.id != category_id
        ).first()
        
        if existing:
            raise HTTPException(status_code=400, detail="分类名已存在")
    
    # 更新字段
    if category_data.name is not None:
        category.name = category_data.name
    if category_data.description is not None:
        category.description = category_data.description
    
    category.updated_at = datetime.utcnow()
    
    db.commit()
    db.refresh(category)
    
    collection_count = db.query(Collection).filter(
        Collection.category_id == category.id
    ).count()
    
    return CategoryResponse(
        id=category.id,
        name=category.name,
        description=category.description,
        user_id=category.user_id,
        created_at=category.created_at,
        updated_at=category.updated_at,
        collection_count=collection_count
    )

@router.delete("/categories/{category_id}")
async def delete_category(category_id: int, db: Session = Depends(get_db)):
    """删除分类"""
    user_id = get_default_user_id()
    
    category = db.query(Category).filter(
        Category.id == category_id,
        Category.user_id == user_id
    ).first()
    
    if not category:
        raise HTTPException(status_code=404, detail="分类不存在")
    
    # 检查是否有收藏使用此分类
    collection_count = db.query(Collection).filter(
        Collection.category_id == category_id
    ).count()
    
    if collection_count > 0:
        # 将收藏移动到默认分类
        default_category = get_or_create_default_category(db)
        db.query(Collection).filter(
            Collection.category_id == category_id
        ).update({Collection.category_id: default_category.id})
    
    db.delete(category)
    db.commit()
    
    return {"message": "分类删除成功"}

# 收藏管理API
@router.post("/collect", response_model=Dict[str, Any])
async def collect_item(collection_data: CollectionCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """收藏一个URL"""
    user_id = get_default_user_id()
    ensure_default_user(db)
    
    url = str(collection_data.url)
    
    # 检查是否已经收藏过
    existing_file = db.query(File).filter(File.original_url == url).first()
    if existing_file:
        existing_collection = db.query(Collection).filter(
            Collection.user_id == user_id,
            Collection.file_id == existing_file.id
        ).first()
        
        if existing_collection:
            return {
                "success": True,
                "message": "已经收藏过此文件",
                "collection_id": existing_collection.id,
                "file_id": existing_file.id
            }
    
    try:
        # 异步下载文件
        download_result = await download_and_store_file(url, db)
        
        if not download_result['success']:
            raise HTTPException(status_code=400, detail=f"文件下载失败: {download_result['error']}")
        
        file_id = download_result['file_id']
        
        # 获取文件信息以确定类型
        file_record = db.query(File).filter(File.id == file_id).first()
        
        # 获取或创建分类
        if collection_data.category_id:
            category = db.query(Category).filter(
                Category.id == collection_data.category_id,
                Category.user_id == user_id
            ).first()
            if not category:
                raise HTTPException(status_code=404, detail="分类不存在")
        else:
            # 根据文件类型自动分类
            category = get_or_create_auto_category(db, file_record.file_type)
        
        # 创建收藏记录
        collection = Collection(
            user_id=user_id,
            category_id=category.id,
            file_id=file_id,
            notes=collection_data.description if hasattr(collection_data, 'description') else None
        )
        
        db.add(collection)
        db.commit()
        db.refresh(collection)
        
        return {
            "success": True,
            "message": "收藏成功",
            "collection_id": collection.id,
            "file_id": file_id,
            "download_info": download_result
        }
        
    except Exception as e:
        logger.error(f"收藏失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"收藏失败: {str(e)}")

@router.get("/", response_model=List[CollectionResponse])
async def get_collections(
    request: Request,
    category_id: Optional[int] = None,
    limit: int = 50,
    offset: int = 0,
    db: Session = Depends(get_db)
):
    """获取收藏列表"""
    user_id = get_default_user_id()
    
    query = db.query(Collection).filter(Collection.user_id == user_id)
    
    if category_id:
        query = query.filter(Collection.category_id == category_id)
    
    collections = query.order_by(Collection.created_at.desc()).offset(offset).limit(limit).all()
    
    result = []
    for collection in collections:
        # 获取关联的分类和文件信息
        category = db.query(Category).filter(Category.id == collection.category_id).first()
        file_info = db.query(File).filter(File.id == collection.file_id).first()
        
        category_data = {
            "id": category.id,
            "name": category.name,
            "description": category.description,
            "user_id": category.user_id,
            "created_at": category.created_at or datetime.utcnow(),
            "updated_at": category.updated_at or datetime.utcnow(),
            "collection_count": 0
        }
        
        # 将本地路径转换为可访问的URL
        local_url = None
        if file_info.local_path:
            # 动态获取当前请求的host地址
            host = request.headers.get("host", "localhost:8000")
            scheme = "https" if request.headers.get("x-forwarded-proto") == "https" else "http"
            local_url = f"{scheme}://{host}/{file_info.local_path.replace(chr(92), '/')}"
        
        file_data = {
            "id": file_info.id,
            "original_url": file_info.original_url,
            "filename": file_info.filename,
            "local_path": local_url,
            "file_type": file_info.file_type,
            "file_size": file_info.file_size,
            "duration": file_info.duration,
            "mime_type": file_info.mime_type,
            "file_hash": file_info.file_hash,
            "download_status": file_info.download_status,
            "created_at": file_info.created_at
        }
        
        collection_data = {
            "id": collection.id,
            "title": collection.file.filename if collection.file else "未知文件",
            "description": collection.notes or "",
            "user_id": collection.user_id,
            "category_id": collection.category_id,
            "file_id": collection.file_id,
            "created_at": collection.created_at,
            "updated_at": collection.updated_at,
            "category": CategoryResponse(**category_data),
            "file": file_data
        }
        
        result.append(CollectionResponse(**collection_data))
    
    return result

@router.delete("/collections/{collection_id}")
async def delete_collection(collection_id: int, db: Session = Depends(get_db)):
    """删除收藏"""
    user_id = get_default_user_id()
    
    collection = db.query(Collection).filter(
        Collection.id == collection_id,
        Collection.user_id == user_id
    ).first()
    
    if not collection:
        raise HTTPException(status_code=404, detail="收藏不存在")
    
    db.delete(collection)
    db.commit()
    
    return {"message": "收藏删除成功"}

@router.get("/files/{file_id}", response_model=FileResponse)
async def get_file_info(file_id: int, request: Request, db: Session = Depends(get_db)):
    """获取文件信息"""
    file_info = db.query(File).filter(File.id == file_id).first()
    
    if not file_info:
        raise HTTPException(status_code=404, detail="文件不存在")
    
    # 将本地路径转换为可访问的URL
    local_url = None
    if file_info.local_path:
        # 动态获取当前请求的host地址
        host = request.headers.get("host", "localhost:8000")
        scheme = "https" if request.headers.get("x-forwarded-proto") == "https" else "http"
        local_url = f"{scheme}://{host}/{file_info.local_path.replace(chr(92), '/')}"
    
    return FileResponse(
        id=file_info.id,
        original_url=file_info.original_url,
        filename=file_info.filename,
        local_path=local_url,
        file_type=file_info.file_type,
        file_size=file_info.file_size,
        mime_type=file_info.mime_type,
        file_hash=file_info.file_hash,
        download_status=file_info.download_status,
        created_at=file_info.created_at,
        duration=file_info.duration
    )

@router.get("/stats")
async def get_collection_stats(db: Session = Depends(get_db)):
    """获取收藏统计信息"""
    user_id = get_default_user_id()
    
    total_collections = db.query(Collection).filter(Collection.user_id == user_id).count()
    total_categories = db.query(Category).filter(Category.user_id == user_id).count()
    
    # 按文件类型统计
    file_type_stats = db.query(
        File.file_type,
        db.func.count(Collection.id).label('count')
    ).join(
        Collection, File.id == Collection.file_id
    ).filter(
        Collection.user_id == user_id
    ).group_by(File.file_type).all()
    
    # 计算总文件大小
    total_size = db.query(
        db.func.sum(File.file_size)
    ).join(
        Collection, File.id == Collection.file_id
    ).filter(
        Collection.user_id == user_id
    ).scalar() or 0
    
    return {
        "total_collections": total_collections,
        "total_categories": total_categories,
        "total_size": total_size,
        "file_type_stats": {stat.file_type: stat.count for stat in file_type_stats}
    }


@router.post("/upload", response_model=Dict[str, Any])
async def upload_and_collect(
    file: UploadFile = FastAPIFile(...),
    category_id: Optional[int] = Form(None),
    category_name: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    db: Session = Depends(get_db)
):
    """上传文件并收藏"""
    user_id = get_default_user_id()
    ensure_default_user(db)
    
    # 验证文件
    if not file.filename:
        raise HTTPException(status_code=400, detail="文件名不能为空")
    
    # 获取或创建分类（稍后根据文件类型决定）
    specified_category = None
    if category_id:
        specified_category = db.query(Category).filter(
            Category.id == category_id,
            Category.user_id == user_id
        ).first()
        if not specified_category:
            raise HTTPException(status_code=404, detail="分类不存在")
    elif category_name:
        # 创建新分类
        specified_category = db.query(Category).filter(
            Category.name == category_name,
            Category.user_id == user_id
        ).first()
        if not specified_category:
            specified_category = Category(
                name=category_name,
                user_id=user_id,
                description=f"通过上传创建的分类"
            )
            db.add(specified_category)
            db.commit()
            db.refresh(specified_category)
    
    try:
        # 读取文件内容
        file_content = await file.read()
        file_size = len(file_content)
        
        # 计算文件哈希
        file_hash = hashlib.md5(file_content).hexdigest()
        
        # 检查是否已经存在相同的文件
        existing_file = db.query(File).filter(File.file_hash == file_hash).first()
        if existing_file:
            # 检查是否已经收藏过
            existing_collection = db.query(Collection).filter(
                Collection.user_id == user_id,
                Collection.file_id == existing_file.id
            ).first()
            
            if existing_collection:
                return {
                    "success": True,
                    "message": "已经收藏过此文件",
                    "collection_id": existing_collection.id,
                    "file_id": existing_file.id
                }
        
        # 确保上传目录存在
        upload_dir = Path("uploads")
        upload_dir.mkdir(exist_ok=True)
        
        # 生成唯一文件名
        file_extension = Path(file.filename).suffix
        unique_filename = f"{file_hash}{file_extension}"
        file_path = upload_dir / unique_filename
        
        # 保存文件
        with open(file_path, "wb") as buffer:
            buffer.write(file_content)
        
        # 确定文件类型
        file_type = "other"
        if file_extension.lower() in [".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp"]:
            file_type = "image"
        elif file_extension.lower() in [".mp4", ".avi", ".mov", ".wmv", ".flv", ".webm"]:
            file_type = "video"
        elif file_extension.lower() in [".mp3", ".wav", ".flac", ".aac", ".ogg"]:
            file_type = "audio"
        elif file_extension.lower() in [".pdf", ".doc", ".docx", ".txt", ".rtf"]:
            file_type = "document"
        
        # 提取视频时长（如果是视频文件）
        duration = None
        if file_type == "video":
            try:
                probe = ffmpeg.probe(str(file_path), cmd=config.ffprobe_path)
                duration = float(probe['streams'][0]['duration'])
            except Exception as e:
                logger.warning(f"无法提取视频时长: {str(e)}")
                duration = None
        
        # 创建文件记录
        if not existing_file:
            file_record = File(
                filename=file.filename,
                file_path=str(file_path),
                file_size=file_size,
                file_type=file_type,
                file_hash=file_hash,
                original_url=f"upload://{file.filename}",
                download_status="completed",
                duration=duration
            )
            db.add(file_record)
            db.commit()
            db.refresh(file_record)
            file_id = file_record.id
        else:
            file_id = existing_file.id
        
        # 确定最终使用的分类
        if specified_category:
            final_category = specified_category
        else:
            # 根据文件类型自动分类
            final_category = get_or_create_auto_category(db, file_type)
        
        # 创建收藏记录
        collection = Collection(
            user_id=user_id,
            category_id=final_category.id,
            file_id=file_id,
            notes=description
        )
        
        db.add(collection)
        db.commit()
        db.refresh(collection)
        
        return {
            "success": True,
            "message": "文件上传并收藏成功",
            "collection_id": collection.id,
            "file_id": file_id,
            "filename": file.filename,
            "file_size": file_size,
            "file_type": file_type,
            "category_name": final_category.name
        }
        
    except Exception as e:
        logger.error(f"文件上传失败: {str(e)}")
        # 如果保存失败，删除已上传的文件
        if 'file_path' in locals() and file_path.exists():
            file_path.unlink()
        raise HTTPException(status_code=500, detail=f"文件上传失败: {str(e)}")