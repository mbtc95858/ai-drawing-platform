from sqlalchemy import Column, Integer, String, DateTime, Text, Boolean, ForeignKey, Float
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from datetime import datetime

Base = declarative_base()

class User(Base):
    """用户表 - 为多用户支持预留"""
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关系
    categories = relationship("Category", back_populates="user")
    collections = relationship("Collection", back_populates="user")

class Category(Base):
    """分类表"""
    __tablename__ = "categories"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关系
    user = relationship("User", back_populates="categories")
    collections = relationship("Collection", back_populates="category")

class File(Base):
    """文件表 - 存储下载的文件信息"""
    __tablename__ = "files"
    
    id = Column(Integer, primary_key=True, index=True)
    original_url = Column(String(500), nullable=False, index=True)
    local_path = Column(String(300), nullable=True)  # 本地存储路径
    filename = Column(String(200), nullable=False)
    file_type = Column(String(20), nullable=False)  # image, video
    file_format = Column(String(10), nullable=False)  # jpg, png, mp4, etc.
    file_size = Column(Integer, nullable=True)  # 文件大小（字节）
    duration = Column(Float, nullable=True)  # 视频时长（秒）
    mime_type = Column(String(100), nullable=True)  # MIME类型
    file_hash = Column(String(64), nullable=True, index=True)  # 文件内容哈希值
    download_status = Column(String(20), default="pending")  # pending, downloading, completed, failed
    download_progress = Column(Float, default=0.0)  # 下载进度 0-100
    error_message = Column(Text, nullable=True)  # 下载失败时的错误信息
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关系
    collections = relationship("Collection", back_populates="file")

class Collection(Base):
    """收藏表 - 用户收藏的文件记录"""
    __tablename__ = "collections"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    file_id = Column(Integer, ForeignKey("files.id"), nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    notes = Column(Text, nullable=True)  # 用户备注
    is_favorite = Column(Boolean, default=False)  # 是否为特别收藏
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关系
    user = relationship("User", back_populates="collections")
    file = relationship("File", back_populates="collections")
    category = relationship("Category", back_populates="collections")
    
    # 确保同一用户不会重复收藏同一文件
    __table_args__ = (
        {'sqlite_autoincrement': True},
    )