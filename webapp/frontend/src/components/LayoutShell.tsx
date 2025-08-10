import { useEffect, useState } from 'react'
import { Settings, Palette, Zap, Play, FileImage } from 'lucide-react'
import { Collections } from '@/pages/Collections'
import { Button } from './ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { DynamicInputPanel } from './DynamicInputPanel'
// import { ProgressViewer } from './ProgressViewer'
import { TaskResultsList } from './TaskResultsList'
import { WorkflowStatusBar } from './WorkflowStatusBar'
import AdminPanel from './AdminPanel'
import { useToast } from './ui/use-toast'
import { getApiUrl } from '../config/api'
import { useAppStore, TaskResult } from '../store/useAppStore'
import RunningHubAccountStatus from './RunningHubAccountStatus'
import { Workflow } from '../types/workflow'


interface BackendWorkflowField {
  name: string
  type: string
  label: string
  required?: boolean
  description?: string
  default?: any
  default_value?: any
  node_id?: string
  field_name?: string
}

interface BackendWorkflow {
  id: string
  name: string
  description: string
  workflow_id: string
  api_key?: string
  base_url?: string
  fields: BackendWorkflowField[]
  output_node_id?: string
  output_field_name?: string
}



export function LayoutShell() {
  const [workflows, setWorkflows] = useState<BackendWorkflow[]>([])
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null)
  const [inputValues, setInputValues] = useState<Record<string, any>>({})
  const [showAdmin, setShowAdmin] = useState(false)
  const [showCollections, setShowCollections] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [, setIsGenerating] = useState(false)
  
  const { toast } = useToast()
  
  // 使用 useAppStore 管理任务结果
  const { 
    taskResults, 
    dailyTaskCount, 
    addTaskResult, 
    removeTaskResult, 
    clearTaskResults,
    updateDailyTaskCount,
    loadFromLocalStorage 
  } = useAppStore()

  useEffect(() => {
    // 初始化时加载本地存储的数据
    loadFromLocalStorage()
    loadWorkflows()
  }, [])

  const loadWorkflows = async () => {
    try {
      const response = await fetch(getApiUrl('/v1/workflows'))
      if (response.ok) {
        const data = await response.json()
        setWorkflows(data.workflows || [])
      }
    } catch (error) {
      console.error('Failed to load workflows:', error)
      setWorkflows([])
    }
  }

  const handleWorkflowSelect = (workflowId: string) => {
    const workflow = workflows.find(w => w.id === workflowId)
    if (workflow) {
      // 转换字段格式以匹配DynamicInputPanel的期望
      const transformedWorkflow: Workflow = {
        ...workflow,
        fields: workflow.fields.map(field => ({
          name: field.name,
          key: field.name || field.label || `field_${Math.random()}`, // 确保key不为undefined
          type: field.type as any,
          label: field.label,
          required: field.required,
          default: field.default_value || field.default,
          description: field.description
        }))
      }
      setSelectedWorkflow(transformedWorkflow)
      // 重置输入值
      const defaultValues: Record<string, any> = {}
      transformedWorkflow.fields.forEach(field => {
        if (field.default !== undefined) {
          defaultValues[field.key] = field.default
        }
      })
      setInputValues(defaultValues)
    }
  }

  const handleGenerate = async () => {
    if (!selectedWorkflow) {
      toast({
        title: "请选择工作流",
        description: "请先选择一个工作流再开始生成",
        variant: "destructive"
      })
      return
    }

    // 检查必填字段
    const missingFields = selectedWorkflow.fields
      .filter(field => field.required && !inputValues[field.key])
      .map(field => field.label || field.key)
    
    if (missingFields.length > 0) {
      toast({
        title: "请填写必填字段",
        description: `请填写: ${missingFields.join(', ')}`,
        variant: "destructive"
      })
      return
    }

    setIsSubmitting(true)
    setIsGenerating(true)
    
    try {
      // 构建nodeInfoList
      const nodeInfoList = await Promise.all(
        selectedWorkflow.fields
          .filter(field => field.node_id && field.field_name && inputValues[field.key] !== undefined)
          .map(async field => {
            let fieldValue = inputValues[field.key]
            
            // 处理文件类型字段
            if (field.type === 'file' && Array.isArray(fieldValue) && fieldValue.length > 0) {
              // 对于文件类型，需要上传到RunningHub并获取fileName
              console.log('开始处理文件上传，文件数量:', fieldValue.length)
              const filePromises = fieldValue.map(async (file: File) => {
                if (file instanceof File) {
                  console.log('准备上传文件:', file.name, '大小:', file.size, '类型:', file.type)
                  // 上传到RunningHub
                  const formData = new FormData()
                  formData.append('file', file)
                  formData.append('api_key', selectedWorkflow.api_key || '')
                  
                  console.log('发送文件上传请求到:', getApiUrl('/v1/upload-to-runninghub'))
                  const uploadResponse = await fetch(getApiUrl('/v1/upload-to-runninghub'), {
                    method: 'POST',
                    body: formData
                  })
                  
                  console.log('文件上传响应状态:', uploadResponse.status, uploadResponse.statusText)
                  
                  if (!uploadResponse.ok) {
                    const errorText = await uploadResponse.text()
                    console.error('文件上传失败，响应内容:', errorText)
                    throw new Error(`文件上传失败: ${uploadResponse.status} ${uploadResponse.statusText} - ${errorText}`)
                  }
                  
                  const uploadResult = await uploadResponse.json()
                  console.log('文件上传成功，结果:', uploadResult)
                  return uploadResult.fileName
                }
                return file
              })
              const uploadedFileNames = await Promise.all(filePromises)
              console.log('所有文件上传完成，文件名:', uploadedFileNames)
              // 如果只有一个文件，直接返回fileName字符串，否则返回数组
              fieldValue = uploadedFileNames.length === 1 ? uploadedFileNames[0] : uploadedFileNames
            }
            
            return {
              nodeId: field.node_id,
              fieldName: field.field_name,
              fieldValue: fieldValue
            }
          })
      )

      const response = await fetch(getApiUrl('/v1/generate'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          runninghub_workflow_id: selectedWorkflow.workflow_id,
          api_key: selectedWorkflow.api_key,
          node_info_list: nodeInfoList,
          output_node_id: selectedWorkflow.output_node_id,
          output_field_name: selectedWorkflow.output_field_name || 'images'
        })
      })

      if (response.ok) {
        await response.json()
        toast({
          title: "任务已提交",
          description: `工作流 "${selectedWorkflow.name}" 已开始生成，请查看右侧状态栏`
        })
      } else {
        const errorData = await response.json()
        if (response.status === 429) {
          toast({
            title: "工作流队列已满",
            description: errorData.detail || "当前已达到最大并发数，请等待其他任务完成",
            variant: "destructive"
          })
        } else {
          throw new Error(errorData.detail || '生成请求失败')
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "未知错误"
      toast({
        title: "提交失败",
        description: errorMessage,
        variant: "destructive"
      })
    } finally {
      setIsSubmitting(false)
      setIsGenerating(false)
    }
  }



  const handleDeleteTask = (taskId: string) => {
    removeTaskResult(taskId)
    toast({
      title: "任务已删除",
      description: "任务结果已从列表中移除"
    })
  }

  const handleClearAllTasks = () => {
    clearTaskResults()
    toast({
      title: "历史记录已清空",
      description: "所有生成历史记录已被删除"
    })
  }

  const handleTaskComplete = async (taskId: string) => {
    try {
      console.log('handleTaskComplete called with taskId:', taskId)
      // 获取任务结果
      const resultResponse = await fetch(getApiUrl(`/v1/tasks/${taskId}`))
      console.log('Task response status:', resultResponse.status)
      if (resultResponse.ok) {
        const taskData = await resultResponse.json()
        console.log('Task data:', taskData)
        
        const workflowName = taskData.workflow_name || 'Unknown'
        const createdAt = taskData.created_at ? new Date(taskData.created_at).getTime() : Date.now()
        const completedAt = taskData.completed_at ? new Date(taskData.completed_at).getTime() : Date.now()
        const elapsedTime = taskData.elapsed_time || 0
        
        // 生成日期+序号格式的任务ID
        const taskDate = new Date(createdAt)
        const dateStr = taskDate.toISOString().split('T')[0] // YYYY-MM-DD格式
        
        // 更新当日任务计数
        const currentCount = dailyTaskCount[dateStr] || 0
        const newCount = currentCount + 1
        updateDailyTaskCount(dateStr, newCount)
        
        const displayTaskId = `${dateStr}_${newCount.toString().padStart(3, '0')}`
        
        const newTaskResult: TaskResult = {
          id: taskId,
          taskId: taskId,
          displayTaskId: displayTaskId,
          workflow: workflowName,
          createdAt: createdAt,
          completedAt: completedAt,
          elapsedTime: elapsedTime,
          images: taskData.result?.images || [],
          videos: taskData.result?.videos || [],
          status: taskData.status === 'failed' ? 'failed' : 'completed',
          error: taskData.error
        }
        
        console.log('Adding new task result:', newTaskResult)
        // 检查任务是否已存在，避免重复添加
        const existingIndex = taskResults.findIndex(task => task.taskId === taskId)
        if (existingIndex === -1) {
          console.log('Adding new task:', taskId)
          addTaskResult(newTaskResult)
        } else {
          console.log('Task already exists, skipping:', taskId)
        }
        
        if (newTaskResult.status === 'completed' && (newTaskResult.images.length > 0 || newTaskResult.videos.length > 0)) {
          const imageCount = newTaskResult.images.length
          const videoCount = newTaskResult.videos.length
          let description = `工作流 "${workflowName}" 成功生成`
          
          if (imageCount > 0 && videoCount > 0) {
            description += ` ${imageCount} 张图像和 ${videoCount} 个视频`
          } else if (imageCount > 0) {
            description += ` ${imageCount} 张图像`
          } else if (videoCount > 0) {
            description += ` ${videoCount} 个视频`
          }
          
          toast({
            title: "生成完成",
            description: description
          })
        } else if (newTaskResult.status === 'failed') {
          toast({
            title: "生成失败",
            description: `工作流 "${workflowName}" 执行失败: ${newTaskResult.error || '未知错误'}`,
            variant: "destructive"
          })
        } else {
          console.log('Task completed but no images found')
        }
      } else {
        console.error('Failed to fetch task:', resultResponse.status)
      }
    } catch (error) {
      console.error('Failed to handle task completion:', error)
    }
  }

  // 暴露函数到全局作用域以便测试
  useEffect(() => {
    (window as any).testHandleTaskComplete = handleTaskComplete
  }, [])

  if (showAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Settings className="h-8 w-8 text-primary" />
                <h1 className="text-2xl font-bold">工作流管理</h1>
              </div>
              <Button
                variant="outline"
                onClick={() => setShowAdmin(false)}
              >
                返回主页
              </Button>
            </div>
          </div>
        </header>
        <AdminPanel onWorkflowsChange={loadWorkflows} onBack={() => setShowAdmin(false)} />
      </div>
    )
  }

  if (showCollections) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileImage className="h-8 w-8 text-primary" />
                <h1 className="text-2xl font-bold">我的收藏</h1>
              </div>
              <div className="flex items-center gap-2">
                <Button
                   variant="outline"
                   onClick={() => {
                     setShowCollections(false)
                     setShowAdmin(true)
                   }}
                   className="flex items-center gap-2"
                 >
                   <Settings className="h-4 w-4" />
                   <span className="hidden sm:inline">管理</span>
                 </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowCollections(false)}
                >
                  返回主页
                </Button>
              </div>
            </div>
          </div>
        </header>
        <Collections />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Palette className="h-8 w-8 text-primary" />
                <h1 className="text-2xl font-bold">AI绘画工作室</h1>
              </div>
              
              {/* RunningHub Account Status */}
              <div className="hidden md:block">
                <RunningHubAccountStatus 
                  apiKey={selectedWorkflow?.api_key}
                  baseUrl={selectedWorkflow?.base_url || 'https://www.runninghub.cn'}
                  className="max-w-2xl"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => setShowCollections(true)}
                className="flex items-center gap-2"
              >
                <FileImage className="h-4 w-4" />
                <span className="hidden sm:inline">我的收藏</span>
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowAdmin(true)}
              >
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-6 max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Panel - Controls */}
          <div className="lg:col-span-2 space-y-6">
            {/* Workflow Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  选择工作流
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Select value={selectedWorkflow?.id || ''} onValueChange={handleWorkflowSelect}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="请选择一个工作流" />
                  </SelectTrigger>
                  <SelectContent>
                    {workflows.map((workflow) => (
                      <SelectItem key={workflow.id} value={workflow.id}>
                        <div className="flex flex-col">
                          <span className="font-medium">{workflow.name}</span>
                          <span className="text-xs text-muted-foreground">{workflow.description}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {workflows.length === 0 && (
                  <div className="text-center py-4 text-muted-foreground">
                    <Zap className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>暂无可用工作流</p>
                    <p className="text-xs mt-1">
                        请在管理页面添加工作流
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Large Input Area */}
            {selectedWorkflow && (
              <Card>
                <CardHeader>
                  <CardTitle>输入参数</CardTitle>
                  <CardDescription>
                    请填写工作流所需的参数信息
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <DynamicInputPanel 
                    workflow={selectedWorkflow}
                    values={inputValues}
                    onChange={setInputValues}
                  />
                </CardContent>
              </Card>
            )}

            {/* Generate Button */}
            <div className="flex flex-col gap-4">
              <Button 
                onClick={handleGenerate}
                disabled={isSubmitting || !selectedWorkflow}
                className="w-full h-12"
                size="lg"
              >
                <Play className="h-5 w-5 mr-2" />
                {isSubmitting ? "提交中..." : "开始生成"}
              </Button>
            </div>
          </div>

          {/* Right Panel - Status & Gallery */}
          <div className="space-y-6">
            {/* Workflow Status Bar */}
            <WorkflowStatusBar onTaskComplete={handleTaskComplete} />
            
            {/* Task Results */}
            <TaskResultsList 
              taskResults={taskResults} 
              onDeleteTask={handleDeleteTask}
              onClearAllTasks={handleClearAllTasks}
            />
          </div>
        </div>
      </div>
    </div>
  )
}