import { toast } from 'sonner'

// Error types for better categorization
export enum ErrorType {
  NETWORK = 'NETWORK',
  API = 'API',
  VALIDATION = 'VALIDATION',
  AUTHENTICATION = 'AUTHENTICATION',
  PERMISSION = 'PERMISSION',
  NOT_FOUND = 'NOT_FOUND',
  SERVER = 'SERVER',
  CLIENT = 'CLIENT',
  APPLICATION = 'APPLICATION',
  TIMEOUT = 'TIMEOUT',
  UNKNOWN = 'UNKNOWN'
}

// Error severity levels
export enum ErrorSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

// Structured error interface
export interface AppError {
  type: ErrorType
  severity: ErrorSeverity
  message: string
  originalError?: Error
  context?: string
  timestamp: Date
  userMessage: string
  actionable?: boolean
  retryable?: boolean
}

// Error messages in Chinese
const ERROR_MESSAGES = {
  [ErrorType.NETWORK]: {
    user: '网络连接失败，请检查网络设置后重试',
    dev: 'Network request failed'
  },
  [ErrorType.API]: {
    user: 'API调用失败，请稍后重试',
    dev: 'API request failed'
  },
  [ErrorType.VALIDATION]: {
    user: '输入数据格式不正确，请检查后重新提交',
    dev: 'Validation error'
  },
  [ErrorType.AUTHENTICATION]: {
    user: '身份验证失败，请重新登录',
    dev: 'Authentication failed'
  },
  [ErrorType.PERMISSION]: {
    user: '权限不足，无法执行此操作',
    dev: 'Permission denied'
  },
  [ErrorType.NOT_FOUND]: {
    user: '请求的资源不存在',
    dev: 'Resource not found'
  },
  [ErrorType.SERVER]: {
    user: '服务器内部错误，请稍后重试',
    dev: 'Internal server error'
  },
  [ErrorType.CLIENT]: {
    user: '客户端错误，请刷新页面后重试',
    dev: 'Client error'
  },
  [ErrorType.APPLICATION]: {
    user: '应用程序错误，请稍后重试',
    dev: 'Application error'
  },
  [ErrorType.TIMEOUT]: {
    user: '请求超时，请稍后重试',
    dev: 'Request timeout'
  },
  [ErrorType.UNKNOWN]: {
    user: '发生未知错误，请联系技术支持',
    dev: 'Unknown error occurred'
  }
}

// Classify error based on different criteria
export function classifyError(error: any, context?: string): AppError {
  let type = ErrorType.APPLICATION
  let severity = ErrorSeverity.MEDIUM
  let retryable = false
  let actionable = true

  // Network errors
  if ((error instanceof TypeError && error.message.includes('fetch')) || error.message?.includes('Failed to fetch')) {
    type = ErrorType.NETWORK
    severity = ErrorSeverity.HIGH
    retryable = true
  }
  // CORS errors
  else if (error.message?.includes('CORS') || error.message?.includes('cross-origin')) {
    type = ErrorType.NETWORK
    severity = ErrorSeverity.HIGH
    retryable = false
    actionable = false
  }
  // Timeout errors
  else if (error.name === 'AbortError' || error.message?.includes('timeout') || error.message?.includes('Request timeout')) {
    type = ErrorType.TIMEOUT
    severity = ErrorSeverity.MEDIUM
    retryable = true
  }
  // Permission errors based on message
  else if (error.message?.includes('Access denied') || error.message?.includes('Permission denied') || error.message?.includes('Forbidden')) {
    type = ErrorType.PERMISSION
    severity = ErrorSeverity.HIGH
    retryable = false
    actionable = false
  }
  // Validation errors based on message
  else if (error.message?.includes('Invalid input') || error.message?.includes('Validation') || error.message?.includes('validation')) {
    type = ErrorType.VALIDATION
    severity = ErrorSeverity.MEDIUM
    retryable = false
  }

  // HTTP status code based classification
  else if (error.status) {
    const status = error.status
    if (status >= 400 && status < 500) {
      if (status === 401) {
        type = ErrorType.AUTHENTICATION
        severity = ErrorSeverity.HIGH
        retryable = false
      } else if (status === 403) {
        type = ErrorType.PERMISSION
        severity = ErrorSeverity.HIGH
        retryable = false
        actionable = false
      } else if (status === 404) {
        type = ErrorType.NOT_FOUND
        severity = ErrorSeverity.MEDIUM
        retryable = false
      } else if (status === 422) {
        type = ErrorType.VALIDATION
        severity = ErrorSeverity.LOW
        retryable = false
      } else {
        type = ErrorType.CLIENT
        severity = ErrorSeverity.MEDIUM
        retryable = false
      }
    } else if (status >= 500) {
      type = ErrorType.SERVER
      severity = ErrorSeverity.HIGH
      retryable = true
    }
  }
  // API response errors
  else if (error.response) {
    type = ErrorType.API
    severity = ErrorSeverity.MEDIUM
    retryable = true
  }

  const errorMessages = ERROR_MESSAGES[type]
  const userMessage = errorMessages.user
  const devMessage = errorMessages.dev

  return {
    type,
    severity,
    message: process.env.NODE_ENV === 'development' ? 
      `${devMessage}: ${error.message || error}` : devMessage,
    originalError: error instanceof Error ? error : new Error(String(error)),
    context,
    timestamp: new Date(),
    userMessage,
    actionable,
    retryable
  }
}

// Handle and display errors to users
export function handleError(error: any, context?: string, options?: {
  showToast?: boolean
  logToConsole?: boolean
  reportToService?: boolean
}) {
  const {
    showToast = true,
    logToConsole = true,
    reportToService = false
  } = options || {}

  const appError = classifyError(error, context)

  // Log to console in development
  if (logToConsole && process.env.NODE_ENV === 'development') {
    console.group(`🚨 Error in ${context || 'Unknown Context'}`)
    console.error('Classified Error:', appError)
    console.error('Original Error:', error)
    console.groupEnd()
  }

  // Show user-friendly toast notification
  if (showToast) {
    const toastOptions = {
      duration: appError.severity === ErrorSeverity.CRITICAL ? 10000 : 5000,
      action: appError.retryable ? {
        label: '重试',
        onClick: () => window.location.reload()
      } : undefined
    }

    switch (appError.severity) {
      case ErrorSeverity.CRITICAL:
        toast.error(appError.userMessage, toastOptions)
        break
      case ErrorSeverity.HIGH:
        toast.error(appError.userMessage, toastOptions)
        break
      case ErrorSeverity.MEDIUM:
        toast.warning(appError.userMessage, toastOptions)
        break
      case ErrorSeverity.LOW:
        toast.info(appError.userMessage, toastOptions)
        break
    }
  }

  // Report to error tracking service (placeholder)
  if (reportToService && process.env.NODE_ENV === 'production') {
    // TODO: Integrate with error tracking service like Sentry
    console.log('Would report to error service:', appError)
  }

  return appError
}

// Async error handler for promises
export function handleAsyncError<T>(
  promise: Promise<T>,
  context?: string,
  options?: Parameters<typeof handleError>[2]
): Promise<T> {
  return promise.catch((error) => {
    handleError(error, context, options)
    throw error // Re-throw to allow caller to handle if needed
  })
}

// Wrapper for fetch requests with error handling
export async function safeFetch(
  url: string,
  options?: RequestInit,
  context?: string
): Promise<Response> {
  try {
    // Create timeout controller
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 30000) // 30 second timeout
    
    const response = await fetch(url, {
      ...options,
      signal: options?.signal || controller.signal,
    })
    
    clearTimeout(timeoutId)

    if (!response.ok) {
      const error = new Error(`HTTP ${response.status}: ${response.statusText}`)
      ;(error as any).status = response.status
      ;(error as any).response = response
      throw error
    }

    return response
  } catch (error) {
    handleError(error, context || `Fetch ${url}`)
    throw error
  }
}

// Error boundary error handler
export function handleBoundaryError(error: Error, errorInfo: any, context?: string) {
  const appError = classifyError(error, context || 'Error Boundary')
  
  console.group('🚨 Error Boundary Caught Error')
  console.error('Error:', error)
  console.error('Error Info:', errorInfo)
  console.error('Classified:', appError)
  console.groupEnd()

  // Report critical errors
  if (appError.severity === ErrorSeverity.CRITICAL && process.env.NODE_ENV === 'production') {
    // TODO: Report to error tracking service
    console.log('Would report critical error to service')
  }

  return appError
}