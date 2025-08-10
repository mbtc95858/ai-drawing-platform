import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { Workflow } from '../types/workflow'
import { getApiUrl } from '../config/api'
import { handleError, safeFetch } from '../utils/errorHandler'
import { toast } from '../components/ui/toast-enhanced'

export interface Backend {
  id: string
  name: string
  type: 'comfyui' | 'runninghub'
  url: string
  apiKey?: string
  status: 'online' | 'offline' | 'busy'
  config?: Record<string, any>
}

export interface Task {
  id: string
  status: 'queued' | 'processing' | 'completed' | 'error'
  progress: number
  created_at: string
  result?: {
    image_url: string
    [key: string]: any
  }
  error?: string
}

export interface GeneratedImage {
  id: string
  url: string
  workflow_id: string
  backend_id: string
  parameters: Record<string, any>
  created_at: string
  thumbnail?: string
}

export interface TaskResult {
  id: string
  taskId: string
  displayTaskId: string
  workflow: string
  createdAt: number
  completedAt?: number
  elapsedTime?: number
  images: string[]
  videos: string[]
  status: 'completed' | 'failed'
  error?: string
}

interface AppState {
  // Workflows
  workflows: Workflow[]
  selectedWorkflow: Workflow | null
  
  // Backends
  backends: Backend[]
  selectedBackend: Backend | null
  
  // Tasks
  currentTask: Task | null
  
  // Gallery
  generatedImages: GeneratedImage[]
  
  // Task Results History
  taskResults: TaskResult[]
  dailyTaskCount: Record<string, number>
  
  // UI State
  isSettingsOpen: boolean
  isGenerating: boolean
  
  // Form data
  formData: Record<string, any>
  uploadedFiles: Record<string, File>
  maskData: Record<string, string> // base64 encoded masks
}

interface AppActions {
  // Workflows
  setWorkflows: (workflows: Workflow[]) => void
  selectWorkflow: (workflow: Workflow | null) => void
  
  // Backends
  setBackends: (backends: Backend[]) => void
  selectBackend: (backend: Backend | null) => void
  addBackend: (backend: Backend) => void
  updateBackend: (id: string, updates: Partial<Backend>) => void
  removeBackend: (id: string) => void
  
  // Tasks
  setCurrentTask: (task: Task | null) => void
  updateTaskProgress: (progress: number) => void
  updateTaskStatus: (status: Task['status']) => void
  setTaskResult: (result: Task['result']) => void
  setTaskError: (error: string) => void
  
  // Gallery
  addGeneratedImage: (image: GeneratedImage) => void
  removeGeneratedImage: (id: string) => void
  clearGallery: () => void
  
  // Task Results History
  addTaskResult: (taskResult: TaskResult) => void
  removeTaskResult: (taskId: string) => void
  clearTaskResults: () => void
  updateDailyTaskCount: (date: string, count: number) => void
  
  // UI State
  setSettingsOpen: (open: boolean) => void
  setGenerating: (generating: boolean) => void
  
  // Form data
  updateFormData: (key: string, value: any) => void
  setFormData: (data: Record<string, any>) => void
  clearFormData: () => void
  setUploadedFile: (key: string, file: File) => void
  removeUploadedFile: (key: string) => void
  setMaskData: (key: string, mask: string) => void
  removeMaskData: (key: string) => void
  
  // Actions
  loadWorkflows: () => Promise<void>
  loadBackends: () => Promise<void>
  generateImage: () => Promise<void>
  
  // Local storage
  saveToLocalStorage: () => void
  loadFromLocalStorage: () => void
}

type AppStore = AppState & AppActions

const initialState: AppState = {
  workflows: [],
  selectedWorkflow: null,
  backends: [],
  selectedBackend: null,
  currentTask: null,
  generatedImages: [],
  taskResults: [],
  dailyTaskCount: {},
  isSettingsOpen: false,
  isGenerating: false,
  formData: {},
  uploadedFiles: {},
  maskData: {},
}

export const useAppStore = create<AppStore>()(devtools(
  (set, get) => ({
    ...initialState,
    
    // Workflows
    setWorkflows: (workflows) => set({ workflows }),
    selectWorkflow: (workflow) => {
      set({ selectedWorkflow: workflow })
      if (workflow) {
        // Reset form data when workflow changes
        const formData: Record<string, any> = {}
        workflow.fields.forEach(field => {
          if (field.default !== undefined) {
            formData[field.key] = field.default
          }
        })
        set({ formData })
      }
    },
    
    // Backends
    setBackends: (backends) => set({ backends }),
    selectBackend: (backend) => set({ selectedBackend: backend }),
    addBackend: (backend) => {
      const { backends } = get()
      set({ backends: [...backends, backend] })
      get().saveToLocalStorage()
    },
    updateBackend: (id, updates) => {
      const { backends } = get()
      const index = backends.findIndex(b => b.id === id)
      if (index !== -1) {
        const newBackends = [...backends]
        newBackends[index] = { ...newBackends[index], ...updates }
        set({ backends: newBackends })
        get().saveToLocalStorage()
      }
    },
    removeBackend: (id) => {
      const { backends, selectedBackend } = get()
      const newBackends = backends.filter(b => b.id !== id)
      set({ 
        backends: newBackends,
        selectedBackend: selectedBackend?.id === id ? null : selectedBackend
      })
      get().saveToLocalStorage()
    },
    
    // Tasks
    setCurrentTask: (task) => set({ currentTask: task }),
    updateTaskProgress: (progress) => {
      const { currentTask } = get()
      if (currentTask) {
        set({ currentTask: { ...currentTask, progress } })
      }
    },
    updateTaskStatus: (status) => {
      const { currentTask } = get()
      if (currentTask) {
        set({ currentTask: { ...currentTask, status } })
      }
    },
    setTaskResult: (result) => {
      const { currentTask } = get()
      if (currentTask) {
        set({ currentTask: { ...currentTask, result } })
        
        // Add to gallery and task results if completed
        if (result?.images && result.images.length > 0) {
          const { selectedWorkflow, selectedBackend, formData, dailyTaskCount } = get()
          
          // Add to gallery for each image
          result.images.forEach((imageUrl: string, index: number) => {
            const image: GeneratedImage = {
              id: `${currentTask.id}_${index}`,
              url: imageUrl,
              workflow_id: selectedWorkflow?.id || '',
              backend_id: selectedBackend?.id || '',
              parameters: formData,
              created_at: new Date().toISOString()
            }
            get().addGeneratedImage(image)
          })
          
          // Add to task results history
          const now = Date.now()
          const today = new Date().toISOString().split('T')[0]
          const currentCount = dailyTaskCount[today] || 0
          const newCount = currentCount + 1
          
          const displayTaskId = `${today}_${newCount.toString().padStart(3, '0')}`
          
          const taskResult: TaskResult = {
            id: currentTask.id,
            taskId: currentTask.id,
            displayTaskId: displayTaskId,
            workflow: selectedWorkflow?.name || 'Unknown',
            createdAt: now,
            completedAt: now,
            elapsedTime: 0,
            images: result.images,
            videos: result.videos || [],
            status: 'completed'
          }
          
          get().addTaskResult(taskResult)
        }
      }
    },
    setTaskError: (error) => {
      const { currentTask } = get()
      if (currentTask) {
        set({ currentTask: { ...currentTask, error } })
      }
    },
    
    // Gallery
    addGeneratedImage: (image) => {
      const { generatedImages } = get()
      set({ generatedImages: [image, ...generatedImages] })
      get().saveToLocalStorage()
    },
    removeGeneratedImage: (id) => {
      const { generatedImages } = get()
      set({ generatedImages: generatedImages.filter(img => img.id !== id) })
      get().saveToLocalStorage()
    },
    clearGallery: () => {
      set({ generatedImages: [] })
      get().saveToLocalStorage()
    },
    
    // Task Results History
    addTaskResult: (taskResult) => {
      const { taskResults, dailyTaskCount } = get()
      const newTaskResults = [taskResult, ...taskResults]
      
      // Update daily task count
      const today = new Date().toISOString().split('T')[0]
      const todayCount = (dailyTaskCount[today] || 0) + 1
      const newDailyTaskCount = { ...dailyTaskCount, [today]: todayCount }
      
      set({ 
        taskResults: newTaskResults,
        dailyTaskCount: newDailyTaskCount
      })
      get().saveToLocalStorage()
    },
    removeTaskResult: (taskId) => {
      const { taskResults } = get()
      const newTaskResults = taskResults.filter(task => task.taskId !== taskId)
      set({ taskResults: newTaskResults })
      get().saveToLocalStorage()
    },
    clearTaskResults: () => {
      set({ taskResults: [], dailyTaskCount: {} })
      get().saveToLocalStorage()
    },
    updateDailyTaskCount: (date, count) => {
      const { dailyTaskCount } = get()
      set({ dailyTaskCount: { ...dailyTaskCount, [date]: count } })
      get().saveToLocalStorage()
    },
    
    // UI State
    setSettingsOpen: (open) => set({ isSettingsOpen: open }),
    setGenerating: (generating) => set({ isGenerating: generating }),
    
    // Form data
    updateFormData: (key, value) => {
      const { formData } = get()
      set({ formData: { ...formData, [key]: value } })
    },
    setFormData: (data) => set({ formData: data }),
    clearFormData: () => set({ formData: {} }),
    setUploadedFile: (key, file) => {
      const { uploadedFiles } = get()
      set({ uploadedFiles: { ...uploadedFiles, [key]: file } })
    },
    removeUploadedFile: (key) => {
      const { uploadedFiles } = get()
      const newFiles = { ...uploadedFiles }
      delete newFiles[key]
      set({ uploadedFiles: newFiles })
    },
    setMaskData: (key, mask) => {
      const { maskData } = get()
      set({ maskData: { ...maskData, [key]: mask } })
    },
    removeMaskData: (key) => {
      const { maskData } = get()
      const newMasks = { ...maskData }
      delete newMasks[key]
      set({ maskData: newMasks })
    },
    
    // Actions
    loadWorkflows: async () => {
      try {
        const response = await safeFetch(getApiUrl('/v1/workflows'))
        const workflows = await response.json()
        set({ workflows })
      } catch (error) {
        handleError(error, 'Failed to load workflows')
      }
    },
    
    loadBackends: async () => {
      try {
        const response = await safeFetch(getApiUrl('/v1/backends'))
        const backends = await response.json()
        set({ backends })
      } catch (error) {
        handleError(error, 'Failed to load backends')
      }
    },
    
    generateImage: async () => {
      const { selectedWorkflow, selectedBackend, formData, uploadedFiles, maskData } = get()
      
      if (!selectedWorkflow || !selectedBackend) {
        toast.error('请选择工作流和后端')
        throw new Error('Please select workflow and backend')
      }
      
      set({ isGenerating: true })
      toast.loading('开始生成图像...')
      
      try {
        // Prepare form data
        const requestData = new FormData()
        requestData.append('workflow_id', selectedWorkflow.id)
        requestData.append('backend_id', selectedBackend.id)
        
        // Add form parameters
        const parameters = { ...formData }
        
        // Add uploaded files
        Object.entries(uploadedFiles).forEach(([key, file]) => {
          requestData.append(key, file)
          parameters[key] = file.name
        })
        
        // Add mask data
        Object.entries(maskData).forEach(([key, mask]) => {
          parameters[key] = mask
        })
        
        requestData.append('parameters', JSON.stringify(parameters))
        
        // Submit generation request
        const response = await fetch(getApiUrl('/v1/generate'), {
          method: 'POST',
          body: requestData
        })
        
        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(`Generation failed: ${errorText}`)
        }
        
        const { task_id } = await response.json()
        toast.success('任务已提交，正在处理...')
        
        // Create task and start monitoring
        const task: Task = {
          id: task_id,
          status: 'queued',
          progress: 0,
          created_at: new Date().toISOString()
        }
        
        set({ currentTask: task })
        
        // Start SSE monitoring
        const eventSource = new EventSource(getApiUrl(`/v1/tasks/${task_id}/events`))
        
        eventSource.onmessage = (event) => {
          const data = JSON.parse(event.data)
          const { currentTask } = get()
          
          if (currentTask && currentTask.id === task_id) {
            set({
              currentTask: {
                ...currentTask,
                status: data.status,
                progress: data.progress,
                error: data.error
              }
            })
            
            if (data.status === 'completed') {
              // Fetch result
              fetch(getApiUrl(`/v1/task/${task_id}/result`))
                .then(response => response.json())
                .then(data => {
                  console.log('Task result data:', data)
                  if (data.images && data.images.length > 0) {
                    // Handle the actual backend response format
                    get().setTaskResult({ 
                      image_url: data.images[0] || '',
                      images: data.images,
                      videos: data.videos || []
                    })
                    toast.success('图像生成完成！')
                  } else {
                    throw new Error('No images in result')
                  }
                })
                .catch(error => {
                  const errorMsg = `Failed to fetch result: ${error.message}`
                  get().setTaskError(errorMsg)
                  handleError(error, '获取生成结果失败')
                  toast.dismiss('generation')
                })
              
              eventSource.close()
              set({ isGenerating: false })
            } else if (data.status === 'error') {
              toast.error(`生成失败: ${data.error || '未知错误'}`)
              eventSource.close()
              set({ isGenerating: false })
            }
          }
        }
        
        eventSource.onerror = () => {
          eventSource.close()
          get().setTaskError('Connection lost')
          toast.error('连接中断，请重试')
          set({ isGenerating: false })
        }
        
      } catch (error) {
        set({ isGenerating: false })
        handleError(error, '图像生成失败')
        toast.dismiss('generation')
        throw error
      }
    },
    
    // Local storage
    saveToLocalStorage: () => {
      const { backends, generatedImages, taskResults, dailyTaskCount } = get()
      localStorage.setItem('ai-drawing-backends', JSON.stringify(backends))
      localStorage.setItem('ai-drawing-gallery', JSON.stringify(generatedImages))
      localStorage.setItem('ai-drawing-task-results', JSON.stringify(taskResults))
      localStorage.setItem('ai-drawing-daily-count', JSON.stringify(dailyTaskCount))
    },
    
    loadFromLocalStorage: () => {
      try {
        const backendsData = localStorage.getItem('ai-drawing-backends')
        const galleryData = localStorage.getItem('ai-drawing-gallery')
        const taskResultsData = localStorage.getItem('ai-drawing-task-results')
        const dailyCountData = localStorage.getItem('ai-drawing-daily-count')
        
        if (backendsData) {
          const backends = JSON.parse(backendsData)
          set({ backends })
        }
        
        if (galleryData) {
          const generatedImages = JSON.parse(galleryData)
          set({ generatedImages })
        }
        
        if (taskResultsData) {
          const taskResults = JSON.parse(taskResultsData)
          set({ taskResults })
        }
        
        if (dailyCountData) {
          const dailyTaskCount = JSON.parse(dailyCountData)
          set({ dailyTaskCount })
        }
      } catch (error) {
        handleError(error, 'Failed to load from localStorage', { showToast: false })
      }
    },
  }),
  {
    name: 'ai-drawing-store',
  }
))