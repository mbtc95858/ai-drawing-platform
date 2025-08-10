from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.pool import StaticPool
from database_models import Base, User, Category, File, Collection
import os
from pathlib import Path
from typing import Generator

# 数据库配置
DATABASE_URL = "sqlite:///./collections.db"

# 创建数据库引擎
engine = create_engine(
    DATABASE_URL,
    connect_args={
        "check_same_thread": False,  # SQLite特定配置
    },
    poolclass=StaticPool,
    echo=False  # 设置为True可以看到SQL语句
)

# 创建会话工厂
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db() -> Generator[Session, None, None]:
    """获取数据库会话"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_database():
    """初始化数据库"""
    # 创建所有表
    Base.metadata.create_all(bind=engine)
    
    # 执行初始化SQL脚本
    sql_file = Path("database_init.sql")
    if sql_file.exists():
        with open(sql_file, 'r', encoding='utf-8') as f:
            sql_content = f.read()
            
        # 分割SQL语句并执行
        with engine.connect() as conn:
            # 分割SQL语句（以分号分割）
            statements = [stmt.strip() for stmt in sql_content.split(';') if stmt.strip()]
            
            for statement in statements:
                if statement:
                    try:
                        conn.execute(text(statement))
                    except Exception as e:
                        print(f"执行SQL语句时出错: {statement[:50]}... 错误: {e}")
            
            conn.commit()
    
    print("数据库初始化完成")

def get_default_user_id() -> int:
    """获取默认用户ID（单用户模式）"""
    return 1

def ensure_default_user(db: Session) -> User:
    """确保默认用户存在"""
    user = db.query(User).filter(User.id == 1).first()
    if not user:
        user = User(
            id=1,
            username="default_user",
            email="user@example.com"
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    return user

def get_or_create_default_category(db: Session) -> Category:
    """获取或创建默认分类"""
    category = db.query(Category).filter(
        Category.user_id == 1,
        Category.name == "默认分类"
    ).first()
    
    if not category:
        category = Category(
            name="默认分类",
            description="系统默认分类",
            user_id=1
        )
        db.add(category)
        db.commit()
        db.refresh(category)
    
    return category

def get_or_create_auto_category(db: Session, file_type: str) -> Category:
    """根据文件类型获取或创建自动分类"""
    user_id = 1
    
    # 根据文件类型确定分类名称
    if file_type == "image":
        category_name = "图片"
        category_description = "自动分类：图片文件"
    elif file_type == "video":
        category_name = "视频"
        category_description = "自动分类：视频文件"
    else:
        # 其他类型使用默认分类
        return get_or_create_default_category(db)
    
    # 查找是否已存在该分类
    category = db.query(Category).filter(
        Category.user_id == user_id,
        Category.name == category_name
    ).first()
    
    if not category:
        category = Category(
            name=category_name,
            description=category_description,
            user_id=user_id
        )
        db.add(category)
        db.commit()
        db.refresh(category)
    
    return category

# 数据库操作辅助函数
def get_file_by_url(db: Session, url: str) -> File:
    """根据URL获取文件记录"""
    return db.query(File).filter(File.original_url == url).first()

def get_user_collections(db: Session, user_id: int = 1, category_id: int = None, limit: int = 50, offset: int = 0):
    """获取用户收藏列表"""
    query = db.query(Collection).filter(Collection.user_id == user_id)
    
    if category_id:
        query = query.filter(Collection.category_id == category_id)
    
    return query.order_by(Collection.created_at.desc()).offset(offset).limit(limit).all()

def get_user_categories(db: Session, user_id: int = 1):
    """获取用户分类列表"""
    return db.query(Category).filter(Category.user_id == user_id).order_by(Category.name).all()