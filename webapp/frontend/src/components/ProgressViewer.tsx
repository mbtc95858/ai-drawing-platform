// import React from 'react'
import { Clock, CheckCircle, XCircle, Loader2, Zap } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Progress } from './ui/progress'
import { Badge } from './ui/badge'

interface Task {
  task_id?: string
  status?: string
  progress?: number
  current_step?: string
  error?: string
  result?: {
    images?: string[]
    output_text?: string
  }
  created_at?: string
  duration?: number
  workflow_name?: string
}

interface ProgressViewerProps {
  task: Task | null
}

export function ProgressViewer({ task }: ProgressViewerProps) {
  if (!task) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-8">
          <div className="text-center text-muted-foreground">
            <Zap className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>暂无生成任务</p>
            <p className="text-xs mt-1">开始生成后将显示进度信息</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4" />
      case 'running':
        return <Loader2 className="h-4 w-4 animate-spin" />
      case 'completed':
        return <CheckCircle className="h-4 w-4" />
      case 'failed':
        return <XCircle className="h-4 w-4" />
      default:
        return <Clock className="h-4 w-4" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-500'
      case 'running':
        return 'bg-blue-500'
      case 'completed':
        return 'bg-green-500'
      case 'failed':
        return 'bg-red-500'
      default:
        return 'bg-gray-500'
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending':
        return '等待中'
      case 'running':
        return '执行中'
      case 'completed':
        return '已完成'
      case 'failed':
        return '失败'
      default:
        return '未知状态'
    }
  }

  const formatDuration = (seconds: number) => {
    if (seconds < 60) {
      return `${seconds}秒`
    }
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}分${remainingSeconds}秒`
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            {getStatusIcon(task?.status || 'pending')}
            <CardTitle className="text-base">
              任务 #{task?.task_id?.slice(-8) || 'N/A'}
            </CardTitle>
          </div>
          <Badge 
            variant="secondary" 
            className={`${getStatusColor(task?.status || 'pending')} text-white`}
          >
            {getStatusText(task?.status || 'pending')}
          </Badge>
        </div>
        <CardDescription>
          {task?.workflow_name || '工作流任务'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Task Info */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">开始时间:</span>
            <p className="font-medium">
              {task?.created_at 
                ? new Date(task.created_at).toLocaleString()
                : '刚刚'
              }
            </p>
          </div>
          <div>
            <span className="text-muted-foreground">耗时:</span>
            <p className="font-medium">
              {task?.duration 
                ? formatDuration(task.duration)
                : task?.status === 'running' ? '计算中...' : '未知'
              }
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        {(task?.status === 'running') && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>进度</span>
              <span>{task?.progress || 0}%</span>
            </div>
            <Progress value={task?.progress || 0} className="w-full" />
          </div>
        )}

        {/* Current Step */}
        {task?.current_step && (
          <div className="space-y-2">
            <span className="text-sm text-muted-foreground">当前步骤:</span>
            <p className="text-sm font-medium">{task.current_step}</p>
          </div>
        )}

        {/* Error Message */}
        {task?.status === 'failed' && task?.error && (
          <div className="space-y-2">
            <span className="text-sm text-muted-foreground text-red-600">错误信息:</span>
            <p className="text-sm text-red-600 bg-red-50 p-2 rounded">
              {task.error}
            </p>
          </div>
        )}

        {/* Results */}
        {task?.status === 'completed' && task?.result && (
          <div className="space-y-2">
            <span className="text-sm text-muted-foreground">生成结果:</span>
            <div className="text-sm">
              {task.result.images && (
                <p>生成了 {task.result.images.length} 张图片</p>
              )}
              {task.result.output_text && (
                <p className="mt-2 p-2 bg-muted rounded">
                  {task.result.output_text}
                </p>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}