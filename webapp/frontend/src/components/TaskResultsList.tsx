import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { TaskResultCard } from './TaskResultCard'
import { Image as ImageIcon, History, Trash2 } from 'lucide-react'
import { ScrollArea } from './ui/scroll-area'
import { Button } from './ui/button'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from './ui/alert-dialog'
import { TaskResult } from '../store/useAppStore'

interface TaskResultsListProps {
  taskResults: TaskResult[]
  onDeleteTask?: (taskId: string) => void
  onClearAllTasks?: () => void
}

export function TaskResultsList({ taskResults, onDeleteTask, onClearAllTasks }: TaskResultsListProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  const handleClearAll = () => {
    onClearAllTasks?.()
    setIsDialogOpen(false)
  }
  if (taskResults.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">暂无生成结果</h3>
          <p className="text-muted-foreground text-center">
            开始生成您的第一个AI作品吧！
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5" />
            生成历史 ({taskResults.length})
          </div>
          {taskResults.length > 0 && (
            <AlertDialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  清空历史
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>确认删除所有历史记录</AlertDialogTitle>
                  <AlertDialogDescription>
                    此操作将永久删除所有 {taskResults.length} 条生成历史记录，包括图片和视频。此操作无法撤销。
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>取消</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleClearAll}
                    className="bg-red-600 hover:bg-red-700"
                  >
                    确认删除
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {/* 滚动容器，固定高度以显示约3个完整的任务结果 */}
         <ScrollArea className="h-[calc(100vh-300px)] px-6 pb-6 task-results-container">
           <div className="space-y-4 task-results-grid">
            {taskResults.map((taskResult, index) => (
              <TaskResultCard
                key={`${taskResult.taskId}-${taskResult.createdAt}-${index}`}
                taskResult={taskResult}
                onDeleteTask={onDeleteTask}
              />
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}