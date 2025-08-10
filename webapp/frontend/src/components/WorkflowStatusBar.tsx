import { useEffect, useState } from 'react'
import { Clock, Zap, CheckCircle, XCircle, Loader2, Square } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Progress } from './ui/progress'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { getApiUrl } from '../config/api'
import { useToast } from './ui/use-toast'

interface ActiveTask {
  id: string;
  workflow_name: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'waiting';
  progress: number;
  current_step: string;
  elapsed_time: number;
  created_at: string;
  started_at?: string;
  queue_position?: number;
}

interface ActiveTasksResponse {
  active_tasks: ActiveTask[];
  total_active: number;
  max_concurrent: number;
  available_slots: number;
  waiting_count: number;
}

interface WorkflowStatusBarProps {
  onTaskComplete?: (taskId: string) => void
}

export function WorkflowStatusBar({ onTaskComplete }: WorkflowStatusBarProps) {
  const { toast } = useToast()
  const [activeTasks, setActiveTasks] = useState<ActiveTask[]>([])
  const [maxConcurrent, setMaxConcurrent] = useState<number>(0)
  const [availableSlots, setAvailableSlots] = useState<number>(0)
  const [previousTaskIds, setPreviousTaskIds] = useState<Set<string>>(new Set())
  const [completedTaskIds, setCompletedTaskIds] = useState<Set<string>>(new Set())

  const fetchActiveTasks = async () => {
    try {
      const apiUrl = getApiUrl('/v1/tasks/active')
      console.log('Fetching active tasks from:', apiUrl)
      
      const response = await fetch(apiUrl)
      
      console.log('Response status:', response.status)
      if (response.ok) {
        const data: ActiveTasksResponse = await response.json()
        console.log('Active tasks data:', data)
        const currentTaskIds = new Set(data.active_tasks.map(task => task.id))
        
        // Check for completed tasks (tasks that were in previous but not in current)
        const newlyCompletedTaskIds = Array.from(previousTaskIds).filter(id => !currentTaskIds.has(id))
        
        // Call onTaskComplete for each newly completed task that we haven't processed yet
        if (newlyCompletedTaskIds.length > 0 && onTaskComplete) {
          newlyCompletedTaskIds.forEach(taskId => {
            if (!completedTaskIds.has(taskId)) {
              console.log('Task completed:', taskId)
              onTaskComplete(taskId)
              setCompletedTaskIds(prev => new Set([...prev, taskId]))
            }
          })
        }
        
        setActiveTasks(data.active_tasks)
        setMaxConcurrent(data.max_concurrent)
        setAvailableSlots(data.available_slots)
        setPreviousTaskIds(currentTaskIds)
      } else {
        console.error('Failed to fetch active tasks, status:', response.status)
      }
    } catch (error) {
      // More detailed error logging
      if (error instanceof Error) {
        console.error('Failed to fetch active tasks - Error name:', error.name)
        console.error('Failed to fetch active tasks - Error message:', error.message)
        if (error.name === 'AbortError') {
          console.error('Request timed out')
        } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
          console.error('Network error - possibly CORS or connection issue')
        }
      } else {
        console.error('Failed to fetch active tasks - Unknown error:', error)
      }
    }
  }

  useEffect(() => {


    // Initial fetch
    fetchActiveTasks()

    // Set up polling every 10 seconds
    const interval = setInterval(fetchActiveTasks, 10000)

    // Additional check for completed tasks every 30 seconds
    const completedTasksCheck = setInterval(async () => {
      try {
        // Get all tasks from debug endpoint to check for completed ones
        const debugResponse = await fetch(getApiUrl('/v1/debug/tasks'))
        if (debugResponse.ok) {
          const debugData = await debugResponse.json()
          const allTasks = debugData.tasks || {}
          
          // Find completed tasks that we haven't processed yet
          Object.values(allTasks).forEach((task: any) => {
            if (task.status === 'completed' && !completedTaskIds.has(task.id) && onTaskComplete) {
              console.log('Found unprocessed completed task:', task.id)
              onTaskComplete(task.id)
              setCompletedTaskIds(prev => new Set([...prev, task.id]))
            }
          })
        }
      } catch (error) {
        console.error('Error checking completed tasks:', error)
      }
    }, 30000)

    return () => {
      clearInterval(interval)
      clearInterval(completedTasksCheck)
    }
  }, [onTaskComplete, completedTaskIds])

  const formatElapsedTime = (seconds: number): string => {
    if (seconds < 60) {
      return `${Math.floor(seconds)}秒`
    } else if (seconds < 3600) {
      const minutes = Math.floor(seconds / 60)
      const remainingSeconds = Math.floor(seconds % 60)
      return `${minutes}分${remainingSeconds}秒`
    } else {
      const hours = Math.floor(seconds / 3600)
      const minutes = Math.floor((seconds % 3600) / 60)
      return `${hours}时${minutes}分`
    }
  }

  const stopTask = async (taskId: string) => {
    try {
      const response = await fetch(getApiUrl(`/v1/tasks/${taskId}/stop`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        await response.json()
        toast({
          title: "任务已停止",
          description: "工作流任务已成功停止"
        })
        // 立即刷新任务列表
        fetchActiveTasks()
      } else {
        const error = await response.json()
        toast({
          title: "停止失败",
          description: error.detail || "停止任务时发生错误",
          variant: "destructive"
        })
      }
    } catch (error) {
      console.error('Error stopping task:', error)
      toast({
        title: "停止失败",
        description: "网络错误，请稍后重试",
        variant: "destructive"
      })
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-500" />
      case 'running':
        return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
      case 'waiting':
        return <Clock className="h-4 w-4 text-orange-500" />
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />
      default:
        return <Zap className="h-4 w-4 text-gray-500" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'running':
        return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'waiting':
        return 'bg-orange-100 text-orange-800 border-orange-200'
      case 'completed':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'failed':
        return 'bg-red-100 text-red-800 border-red-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  if (activeTasks.length === 0) {
    return (
      <Card className="w-full">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Zap className="h-4 w-4" />
            工作流状态
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground text-center py-4">
            当前没有运行中的工作流
          </div>
          <div className="text-xs text-muted-foreground text-center">
            运行中: {activeTasks.filter(t => t.status === 'running').length} | 等待中: {activeTasks.filter(t => t.status === 'waiting').length} | 可用槽位: {availableSlots}/{maxConcurrent}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
            工作流状态 ({activeTasks.length}/{maxConcurrent})
          </div>
          <Badge variant="outline" className="text-xs">
            可用: {availableSlots}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {activeTasks.map((task) => (
          <div key={task.id} className="border rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {getStatusIcon(task.status)}
                <span className="font-medium text-sm truncate max-w-[150px]">
                  {task.workflow_name}
                </span>
                <Badge 
                  variant="outline" 
                  className={`text-xs ${getStatusColor(task.status)}`}
                >
                  {task.status === 'pending' ? '等待中' : 
                   task.status === 'waiting' ? `队列中 #${task.queue_position}` : 
                   '运行中'}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {formatElapsedTime(task.elapsed_time)}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => stopTask(task.id)}
                  className="h-6 px-2 text-xs"
                >
                  <Square className="h-3 w-3" />
                </Button>
              </div>
            </div>
            
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground truncate max-w-[200px]">
                  {task.current_step}
                </span>
                <span className="text-muted-foreground">
                  {task.progress}%
                </span>
              </div>
              <Progress value={task.progress} className="h-1.5" />
            </div>
            
            <div className="text-xs text-muted-foreground">
              ID: {task.id.slice(0, 8)}...
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}