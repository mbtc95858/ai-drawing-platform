import { toast as sonnerToast, Toaster } from 'sonner'
import { 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Info, 
  Loader2, 

  X
} from 'lucide-react'
import { Button } from './button'

// Enhanced toast types
export type ToastType = 'success' | 'error' | 'warning' | 'info' | 'loading'

// Toast options interface
export interface ToastOptions {
  duration?: number
  dismissible?: boolean
  action?: {
    label: string
    onClick: () => void
  }
  onDismiss?: () => void
  position?: 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right'
}

// Enhanced toast content component
function ToastContent({ 
  type, 
  title, 
  description, 
  action, 
  onDismiss 
}: {
  type: ToastType
  title: string
  description?: string
  action?: ToastOptions['action']
  onDismiss?: () => void
}) {
  const getIcon = () => {
    switch (type) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-600" />
      case 'error':
        return <XCircle className="w-5 h-5 text-red-600" />
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-600" />
      case 'info':
        return <Info className="w-5 h-5 text-blue-600" />
      case 'loading':
        return <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
      default:
        return <Info className="w-5 h-5 text-gray-600" />
    }
  }

  const getBgColor = () => {
    switch (type) {
      case 'success':
        return 'bg-green-50 border-green-200'
      case 'error':
        return 'bg-red-50 border-red-200'
      case 'warning':
        return 'bg-yellow-50 border-yellow-200'
      case 'info':
        return 'bg-blue-50 border-blue-200'
      case 'loading':
        return 'bg-blue-50 border-blue-200'
      default:
        return 'bg-gray-50 border-gray-200'
    }
  }

  return (
    <div className={`flex items-start gap-3 p-4 rounded-lg border ${getBgColor()} min-w-[300px] max-w-[500px]`}>
      <div className="flex-shrink-0 mt-0.5">
        {getIcon()}
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="font-medium text-gray-900 text-sm">
          {title}
        </div>
        {description && (
          <div className="text-gray-600 text-sm mt-1 leading-relaxed">
            {description}
          </div>
        )}
        
        {action && (
          <div className="mt-3">
            <Button
              size="sm"
              variant="outline"
              onClick={action.onClick}
              className="h-8 px-3 text-xs"
            >
              {action.label}
            </Button>
          </div>
        )}
      </div>
      
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="flex-shrink-0 p-1 rounded-md hover:bg-gray-100 transition-colors"
        >
          <X className="w-4 h-4 text-gray-400" />
        </button>
      )}
    </div>
  )
}

// Enhanced toast functions
export const toast = {
  success: (title: string, description?: string, options?: ToastOptions) => {
    return sonnerToast.custom(
      (t) => (
        <ToastContent
          type="success"
          title={title}
          description={description}
          action={options?.action}
          onDismiss={options?.onDismiss || (() => sonnerToast.dismiss(t))}
        />
      ),
      {
        duration: options?.duration || 4000,
        ...options
      }
    )
  },

  error: (title: string, description?: string, options?: ToastOptions) => {
    return sonnerToast.custom(
      (t) => (
        <ToastContent
          type="error"
          title={title}
          description={description}
          action={options?.action}
          onDismiss={options?.onDismiss || (() => sonnerToast.dismiss(t))}
        />
      ),
      {
        duration: options?.duration || 6000,
        ...options
      }
    )
  },

  warning: (title: string, description?: string, options?: ToastOptions) => {
    return sonnerToast.custom(
      (t) => (
        <ToastContent
          type="warning"
          title={title}
          description={description}
          action={options?.action}
          onDismiss={options?.onDismiss || (() => sonnerToast.dismiss(t))}
        />
      ),
      {
        duration: options?.duration || 5000,
        ...options
      }
    )
  },

  info: (title: string, description?: string, options?: ToastOptions) => {
    return sonnerToast.custom(
      (t) => (
        <ToastContent
          type="info"
          title={title}
          description={description}
          action={options?.action}
          onDismiss={options?.onDismiss || (() => sonnerToast.dismiss(t))}
        />
      ),
      {
        duration: options?.duration || 4000,
        ...options
      }
    )
  },

  loading: (title: string, description?: string, options?: Omit<ToastOptions, 'duration'>) => {
    return sonnerToast.custom(
      (t) => (
        <ToastContent
          type="loading"
          title={title}
          description={description}
          action={options?.action}
          onDismiss={options?.onDismiss || (() => sonnerToast.dismiss(t))}
        />
      ),
      {
        duration: Infinity, // Loading toasts don't auto-dismiss
        ...options
      }
    )
  },

  // Network error specific toast
  networkError: (options?: ToastOptions) => {
    return toast.error(
      '网络连接失败',
      '请检查网络连接后重试',
      {
        action: {
          label: '重试',
          onClick: () => window.location.reload()
        },
        ...options
      }
    )
  },

  // API error specific toast
  apiError: (message?: string, options?: ToastOptions) => {
    return toast.error(
      'API调用失败',
      message || '服务器响应异常，请稍后重试',
      options
    )
  },

  // Validation error specific toast
  validationError: (message?: string, options?: ToastOptions) => {
    return toast.warning(
      '输入验证失败',
      message || '请检查输入内容格式是否正确',
      options
    )
  },

  // Permission error specific toast
  permissionError: (options?: ToastOptions) => {
    return toast.error(
      '权限不足',
      '您没有执行此操作的权限',
      options
    )
  },

  // Update existing toast
  update: (id: string | number, type: ToastType, title: string, description?: string) => {
    sonnerToast.custom(
      (t) => (
        <ToastContent
          type={type}
          title={title}
          description={description}
          onDismiss={() => sonnerToast.dismiss(t)}
        />
      ),
      { id }
    )
  },

  // Dismiss toast
  dismiss: (id?: string | number) => {
    sonnerToast.dismiss(id)
  },

  // Dismiss all toasts
  dismissAll: () => {
    sonnerToast.dismiss()
  },

  // Promise toast - shows loading, then success/error
  promise: <T,>(
    promise: Promise<T>,
    {
      loading,
      success,
      error,
    }: {
      loading: string
      success: string | ((data: T) => string)
      error: string | ((error: any) => string)
    }
  ) => {
    const id = toast.loading(loading)
    
    return promise
      .then((data) => {
        const successMessage = typeof success === 'function' ? success(data) : success
        toast.update(id, 'success', successMessage)
        return data
      })
      .catch((err) => {
        const errorMessage = typeof error === 'function' ? error(err) : error
        toast.update(id, 'error', errorMessage)
        throw err
      })
  }
}

// Enhanced Toaster component
export function EnhancedToaster() {
  return (
    <Toaster
      position="top-right"
      expand={true}
      richColors={false}
      closeButton={false}
      toastOptions={{
        style: {
          background: 'transparent',
          border: 'none',
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
        },
      }}
    />
  )
}

export default toast