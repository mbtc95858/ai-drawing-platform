from database import engine
from sqlalchemy import text

def add_duration_column():
    """添加duration字段到files表"""
    try:
        with engine.connect() as conn:
            # 检查字段是否已存在
            result = conn.execute(text("PRAGMA table_info(files)"))
            columns = [row[1] for row in result.fetchall()]
            
            if 'duration' not in columns:
                conn.execute(text('ALTER TABLE files ADD COLUMN duration REAL'))
                conn.commit()
                print("成功添加duration字段到files表")
            else:
                print("duration字段已存在")
    except Exception as e:
        print(f"添加duration字段失败: {e}")

if __name__ == "__main__":
    add_duration_column()