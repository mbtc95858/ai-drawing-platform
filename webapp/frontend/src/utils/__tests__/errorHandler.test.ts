import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import { classifyError, handleError, safeFetch, ErrorType, ErrorSeverity } from '../errorHandler'

// Mock toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warning: jest.fn(),
  },
}))

// Get mocked toast for testing
import { toast as sonnerToast } from 'sonner'
const mockToast = sonnerToast

// Mock console methods
const mockConsoleError = jest.fn()
const mockConsoleWarn = jest.fn()
global.console = {
  ...console,
  error: mockConsoleError,
  warn: mockConsoleWarn,
}

// Mock fetch
const mockFetch = jest.fn() as jest.MockedFunction<typeof fetch>
global.fetch = mockFetch

describe('errorHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('classifyError', () => {
    it('should classify network errors correctly', () => {
      const networkError = new Error('Failed to fetch')
      const result = classifyError(networkError)
      
      expect(result.type).toBe(ErrorType.NETWORK)
      expect(result.severity).toBe(ErrorSeverity.HIGH)
    })

    it('should classify validation errors correctly', () => {
      const validationError = new Error('Invalid input format')
      const result = classifyError(validationError)
      
      expect(result.type).toBe(ErrorType.VALIDATION)
      expect(result.severity).toBe(ErrorSeverity.MEDIUM)
    })

    it('should classify timeout errors correctly', () => {
      const timeoutError = new Error('Request timeout')
      const result = classifyError(timeoutError)
      
      expect(result.type).toBe(ErrorType.TIMEOUT)
      expect(result.severity).toBe(ErrorSeverity.MEDIUM)
    })

    it('should classify permission errors correctly', () => {
      const permissionError = new Error('Access denied')
      const result = classifyError(permissionError)
      
      expect(result.type).toBe(ErrorType.PERMISSION)
      expect(result.severity).toBe(ErrorSeverity.HIGH)
    })

    it('should classify unknown errors as application errors', () => {
      const unknownError = new Error('Something went wrong')
      const result = classifyError(unknownError)
      
      expect(result.type).toBe(ErrorType.APPLICATION)
      expect(result.severity).toBe(ErrorSeverity.MEDIUM)
    })
  })

  describe('handleError', () => {
    it('should show warning toast for medium severity errors', () => {
      const error = new Error('Application error')
      handleError(error, 'Test operation failed')
      
      expect(mockToast.warning).toHaveBeenCalledWith(
        expect.stringContaining('应用程序错误'),
        expect.any(Object)
      )
    })

    it('should show warning toast for medium severity errors', () => {
      const error = new Error('Invalid input')
      handleError(error, 'Validation failed')
      
      expect(mockToast.warning).toHaveBeenCalledWith(
        expect.stringContaining('输入数据格式不正确'),
        expect.any(Object)
      )
    })

    it('should not show toast when showToast is false', () => {
      const error = new Error('Silent error')
      handleError(error, 'Silent operation', { showToast: false })
      
      expect(mockToast.error).not.toHaveBeenCalled()
      expect(mockToast.warning).not.toHaveBeenCalled()
    })
  })

  describe('safeFetch', () => {
    it('should make successful request', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({ success: true })
      }
      ;(fetch as any).mockResolvedValueOnce(mockResponse)

      const result = await safeFetch('/api/test')
      expect(result).toEqual(mockResponse)
    })

    it('should throw error on failed request', async () => {
      ;(fetch as any).mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found'
      })

      await expect(safeFetch('/api/test')).rejects.toThrow('HTTP 404: Not Found')
    })

    it('should throw error on network failure', async () => {
      ;(fetch as any).mockRejectedValueOnce(new Error('Network error'))

      await expect(safeFetch('/api/test')).rejects.toThrow('Network error')
    })

    it('should use custom options', async () => {
      const mockData = { success: true }
      ;(fetch as any).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockData)
      })

      await safeFetch('/api/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      expect(fetch).toHaveBeenCalledWith('/api/test', expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: expect.any(AbortSignal)
      }))
    })
  })
})