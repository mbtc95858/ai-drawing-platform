#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import os
import sqlite3
import ffmpeg
from config import config

def update_video_durations():
    """为现有的视频文件更新duration信息"""
    conn = sqlite3.connect('collections.db')
    cursor = conn.cursor()
    
    try:
        # 查找所有duration为None的视频文件
        cursor.execute('SELECT id, filename, local_path FROM files WHERE file_type LIKE "video%" AND duration IS NULL')
        video_files = cursor.fetchall()
        
        print(f"找到 {len(video_files)} 个需要更新duration的视频文件")
        
        updated_count = 0
        for file_id, filename, local_path in video_files:
            if os.path.exists(local_path):
                try:
                    # 使用ffprobe提取视频时长
                    probe = ffmpeg.probe(local_path, cmd=config.ffprobe_path)
                    video_stream = next((stream for stream in probe['streams'] if stream['codec_type'] == 'video'), None)
                    
                    if video_stream and 'duration' in video_stream:
                        duration = float(video_stream['duration'])
                        cursor.execute('UPDATE files SET duration = ? WHERE id = ?', (duration, file_id))
                        conn.commit()
                        updated_count += 1
                        print(f"更新文件 {filename}: {duration:.2f}秒")
                    else:
                        print(f"无法获取文件 {filename} 的时长信息")
                        
                except Exception as e:
                    print(f"处理文件 {filename} 时出错: {e}")
                    conn.rollback()
            else:
                print(f"文件不存在: {local_path}")
        
        print(f"\n成功更新了 {updated_count} 个视频文件的duration信息")
        
    except Exception as e:
        print(f"更新过程中出错: {e}")
        conn.rollback()
    finally:
        conn.close()

if __name__ == "__main__":
    update_video_durations()