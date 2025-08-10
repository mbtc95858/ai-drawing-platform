import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { Download, Eye, Trash2, Clock, Calendar, Workflow, Timer, AlertCircle, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog'
import { TaskResult } from '../store/useAppStore'
import CollectButton from './CollectButton'

interface TaskResultCardProps {
  taskResult: TaskResult
  onDeleteTask?: (taskId: string) => void
}

export function TaskResultCard({ taskResult, onDeleteTask }: TaskResultCardProps) {
  const [, setSelectedImage] = useState<string | null>(null)
  const [downloadingIndex, setDownloadingIndex] = useState<number | null>(null)
  const [imageLoadStates, setImageLoadStates] = useState<Record<number, 'loading' | 'loaded' | 'error'>>({})
  const [videoLoadStates, setVideoLoadStates] = useState<Record<number, 'loading' | 'loaded' | 'error'>>({})
  
  const handleImageLoad = (index: number) => {
    setImageLoadStates(prev => ({ ...prev, [index]: 'loaded' }))
  }
  
  const handleImageError = (index: number) => {
    setImageLoadStates(prev => ({ ...prev, [index]: 'error' }))
  }
  
  const handleVideoLoad = (index: number) => {
    setVideoLoadStates(prev => ({ ...prev, [index]: 'loaded' }))
  }
  
  const handleVideoError = (index: number) => {
    setVideoLoadStates(prev => ({ ...prev, [index]: 'error' }))
  }
  
  const handleImageLoadStart = (index: number) => {
    setImageLoadStates(prev => ({ ...prev, [index]: 'loading' }))
  }
  
  const handleVideoLoadStart = (index: number) => {
    setVideoLoadStates(prev => ({ ...prev, [index]: 'loading' }))
  }

  const handleDownload = async (fileUrl: string, index: number, isVideo: boolean = false) => {
    try {
      setDownloadingIndex(index)
      const response = await fetch(fileUrl)
      if (!response.ok) {
        throw new Error('下载失败')
      }
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.style.display = 'none'
      a.href = url
      
      const fileExtension = isVideo ? '.mp4' : '.png'
      const fileName = `${taskResult.workflow}_${isVideo ? 'video' : 'image'}_${index + 1}${fileExtension}`
      a.download = fileName
      
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      console.error('下载失败:', error)
      alert('下载失败，请重试')
    } finally {
      setDownloadingIndex(null)
    }
  }

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  const formatElapsedTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const remainingSeconds = Math.floor(seconds % 60)
    
    if (hours > 0) {
      return `${hours}小时${minutes}分钟${remainingSeconds}秒`
    } else if (minutes > 0) {
      return `${minutes}分钟${remainingSeconds}秒`
    } else {
      return `${remainingSeconds}秒`
    }
  }

  return (
    <Card className="w-full task-result-card">
      <CardHeader className="pb-3">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Badge variant={taskResult.status === 'completed' ? 'default' : 'destructive'}>
              {taskResult.status === 'completed' ? '已完成' : '失败'}
            </Badge>
            {onDeleteTask && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDeleteTask(taskResult.taskId)}
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Workflow className="h-5 w-5 text-primary" />
            {taskResult.workflow}
          </CardTitle>
        </div>
        
        <div className="space-y-2 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            <span>开始时间: {formatDate(taskResult.createdAt)}</span>
          </div>
          {taskResult.completedAt && (
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              <span>完成时间: {formatDate(taskResult.completedAt)}</span>
            </div>
          )}
          {taskResult.elapsedTime && (
            <div className="flex items-center gap-2">
              <Timer className="h-4 w-4" />
              <span>耗时: {formatElapsedTime(taskResult.elapsedTime)}</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <span className="text-xs bg-muted px-2 py-1 rounded">
              任务ID: {taskResult.displayTaskId}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {taskResult.status === 'failed' && taskResult.error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
            <p className="text-sm text-red-600">
              <strong>错误信息:</strong> {taskResult.error}
            </p>
          </div>
        )}
        
        {taskResult.status === 'completed' && (taskResult.images.length > 0 || taskResult.videos.length > 0) && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-medium">
                生成结果 
                {taskResult.images.length > 0 && ` (${taskResult.images.length}张图片)`}
                {taskResult.videos.length > 0 && ` (${taskResult.videos.length}个视频)`}
              </h4>
            </div>
            
            <div className="space-y-6">
              {taskResult.images.length > 0 && (
                <div className="space-y-4">
                  <h5 className="text-sm font-medium text-muted-foreground">图片结果</h5>
                  {taskResult.images.map((imageUrl, index) => {
                    const loadState = imageLoadStates[index] || 'loading'
                    return (
                      <div key={`image-${index}`} className="group relative">
                        <div className="overflow-hidden rounded-lg border bg-muted relative min-h-[200px] flex items-center justify-center">
                          {loadState === 'loading' && (
                            <div className="absolute inset-0 flex items-center justify-center bg-muted">
                              <div className="flex flex-col items-center gap-2">
                                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                <span className="text-sm text-muted-foreground">加载中...</span>
                              </div>
                            </div>
                          )}
                          {loadState === 'error' && (
                            <div className="absolute inset-0 flex items-center justify-center bg-muted">
                              <div className="flex flex-col items-center gap-2">
                                <AlertCircle className="h-6 w-6 text-red-500" />
                                <span className="text-sm text-red-500">图片加载失败</span>
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  onClick={() => {
                                    handleImageLoadStart(index)
                                    const img = document.querySelector(`img[data-index="${index}"]`) as HTMLImageElement
                                    if (img) {
                                      img.src = img.src
                                    }
                                  }}
                                >
                                  重试
                                </Button>
                              </div>
                            </div>
                          )}
                          <img
                            data-index={index}
                            src={imageUrl}
                            alt={`Generated image ${index + 1}`}
                            className={`w-full h-auto object-contain transition-transform group-hover:scale-105 ${
                              loadState === 'loaded' ? 'opacity-100' : 'opacity-0'
                            }`}
                            onLoadStart={() => handleImageLoadStart(index)}
                            onLoad={() => handleImageLoad(index)}
                            onError={() => handleImageError(index)}
                          />
                        </div>
                        
                        <div className="mt-2 flex gap-1">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1"
                                onClick={() => setSelectedImage(imageUrl)}
                              >
                                <Eye className="h-3 w-3 mr-1" />
                                预览
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-4xl">
                              <DialogHeader>
                                <DialogTitle>图片预览</DialogTitle>
                                <DialogDescription>
                                  工作流: {taskResult.workflow} | 生成时间: {formatDate(taskResult.createdAt)}
                                </DialogDescription>
                              </DialogHeader>
                              <div className="flex justify-center">
                                <img
                                  src={imageUrl}
                                  alt="Preview"
                                  className="max-w-full max-h-[70vh] object-contain rounded-lg"
                                />
                              </div>
                            </DialogContent>
                          </Dialog>

                          <CollectButton
                            imageUrl={imageUrl}
                            title={`${taskResult.workflow} - 图片${index + 1}`}
                            description={`任务ID: ${taskResult.displayTaskId}, 生成时间: ${formatDate(taskResult.createdAt)}`}
                            variant="outline"
                            size="sm"
                            className="shrink-0"
                          />

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownload(imageUrl, index, false)}
                            disabled={downloadingIndex === index}
                            className="shrink-0"
                          >
                            {downloadingIndex === index ? (
                              <div className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            ) : (
                              <Download className="h-3 w-3" />
                            )}
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {taskResult.videos.length > 0 && (
                <div className="space-y-4">
                  <h5 className="text-sm font-medium text-muted-foreground">视频结果</h5>
                  {taskResult.videos.map((videoUrl, index) => {
                    const loadState = videoLoadStates[index] || 'loading'
                    return (
                      <div key={`video-${index}`} className="group relative">
                        <div className="overflow-hidden rounded-lg border bg-muted relative min-h-[200px] flex items-center justify-center">
                          {loadState === 'loading' && (
                            <div className="absolute inset-0 flex items-center justify-center bg-muted">
                              <div className="flex flex-col items-center gap-2">
                                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                <span className="text-sm text-muted-foreground">加载中...</span>
                              </div>
                            </div>
                          )}
                          {loadState === 'error' && (
                            <div className="absolute inset-0 flex items-center justify-center bg-muted">
                              <div className="flex flex-col items-center gap-2">
                                <AlertCircle className="h-6 w-6 text-red-500" />
                                <span className="text-sm text-red-500">视频加载失败</span>
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  onClick={() => {
                                    handleVideoLoadStart(index)
                                    const video = document.querySelector(`video[data-index="${index}"]`) as HTMLVideoElement
                                    if (video) {
                                      video.load()
                                    }
                                  }}
                                >
                                  重试
                                </Button>
                              </div>
                            </div>
                          )}
                          <video
                            data-index={index}
                            src={videoUrl}
                            controls
                            className={`w-full h-auto object-contain ${
                              loadState === 'loaded' ? 'opacity-100' : 'opacity-0'
                            }`}
                            preload="metadata"
                            onLoadStart={() => handleVideoLoadStart(index)}
                            onCanPlay={() => handleVideoLoad(index)}
                            onError={() => handleVideoError(index)}
                          >
                            您的浏览器不支持视频播放。
                          </video>
                        </div>
                        
                        <div className="mt-2 flex gap-1">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1"
                              >
                                <Eye className="h-3 w-3 mr-1" />
                                全屏预览
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-4xl">
                              <DialogHeader>
                                <DialogTitle>视频预览</DialogTitle>
                                <DialogDescription>
                                  工作流: {taskResult.workflow} | 生成时间: {formatDate(taskResult.createdAt)}
                                </DialogDescription>
                              </DialogHeader>
                              <div className="flex justify-center">
                                <video
                                  src={videoUrl}
                                  controls
                                  className="max-w-full max-h-[70vh] object-contain rounded-lg"
                                  preload="metadata"
                                >
                                  您的浏览器不支持视频播放。
                                </video>
                              </div>
                            </DialogContent>
                          </Dialog>

                          <CollectButton
                            imageUrl={videoUrl}
                            title={`视频-${taskResult.displayTaskId}-${index + 1}`}
                            description={`任务ID: ${taskResult.displayTaskId}, 生成时间: ${formatDate(taskResult.createdAt)}`}
                            variant="outline"
                            size="sm"
                            className="shrink-0"
                          />

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownload(videoUrl, taskResult.images.length + index, true)}
                            disabled={downloadingIndex === (taskResult.images.length + index)}
                            className="shrink-0"
                          >
                            {downloadingIndex === (taskResult.images.length + index) ? (
                              <div className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            ) : (
                              <Download className="h-3 w-3" />
                            )}
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
        
        {taskResult.status === 'completed' && taskResult.images.length === 0 && taskResult.videos.length === 0 && (
          <div className="text-center py-6 text-muted-foreground">
            <p>该任务未生成结果</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}