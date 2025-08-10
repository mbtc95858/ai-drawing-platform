import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

// 类型定义
export interface Category {
  id: number
  name: string
  description?: string
  color?: string
  user_id: number
  created_at: string
  updated_at: string
  collection_count: number
}

export interface FileInfo {
  id: number
  original_url: string
  filename: string
  local_path: string
  file_type: string
  file_size: number
  duration?: number
  mime_type: string
  file_hash: string
  download_status: string
  created_at: string
}

export interface Collection {
  id: number
  title?: string
  description?: string
  user_id: number
  category_id: number
  file_id: number
  created_at: string
  updated_at: string
  category: Category
  file: FileInfo
}

export interface CollectionStats {
  total_collections: number
  total_categories: number
  total_size: number
  file_type_stats: Record<string, number>
}

export interface CollectRequest {
  url: string
  category_id?: number
  title?: string
  description?: string
}

export interface CollectResponse {
  success: boolean
  message?: string
  error?: string
  collection_id?: number
  file_id?: number
  download_info?: any
}

interface CollectionStore {
  // 状态
  categories: Category[]
  collections: Collection[]
  stats: CollectionStats | null
  loading: boolean
  error: string | null
  
  // 分类管理
  loadCategories: () => Promise<void>
  createCategory: (data: { name: string; description?: string; color?: string }) => Promise<Category>
  updateCategory: (id: number, data: { name?: string; description?: string; color?: string }) => Promise<Category>
  deleteCategory: (id: number) => Promise<void>
  
  // 收藏管理
  loadCollections: (categoryId?: number, limit?: number, offset?: number) => Promise<void>
  collectItem: (data: CollectRequest) => Promise<CollectResponse>
  uploadAndCollect: (file: File, categoryId?: number, categoryName?: string, description?: string) => Promise<any>
  deleteCollection: (id: number) => Promise<void>
  
  // 统计信息
  loadStats: () => Promise<void>
  
  // 工具方法
  clearError: () => void
  reset: () => void
}

const API_BASE = '/api/collections'

export const useCollectionStore = create<CollectionStore>()(devtools(
  (set, get) => ({
    // 初始状态
    categories: [],
    collections: [],
    stats: null,
    loading: false,
    error: null,
    
    // 分类管理
    loadCategories: async () => {
      set({ loading: true, error: null })
      try {
        const response = await fetch(`${API_BASE}/categories`)
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }
        const categories = await response.json()
        set({ categories, loading: false })
      } catch (error) {
        console.error('加载分类失败:', error)
        set({ 
          error: error instanceof Error ? error.message : '加载分类失败', 
          loading: false 
        })
      }
    },
    
    createCategory: async (data) => {
      set({ loading: true, error: null })
      try {
        const response = await fetch(`${API_BASE}/categories`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
        })
        
        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.detail || `HTTP ${response.status}`)
        }
        
        const newCategory = await response.json()
        set(state => ({ 
          categories: [...state.categories, newCategory],
          loading: false 
        }))
        
        return newCategory
      } catch (error) {
        console.error('创建分类失败:', error)
        const errorMessage = error instanceof Error ? error.message : '创建分类失败'
        set({ error: errorMessage, loading: false })
        throw error
      }
    },
    
    updateCategory: async (id, data) => {
      set({ loading: true, error: null })
      try {
        const response = await fetch(`${API_BASE}/categories/${id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
        })
        
        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.detail || `HTTP ${response.status}`)
        }
        
        const updatedCategory = await response.json()
        set(state => ({
          categories: state.categories.map(cat => 
            cat.id === id ? updatedCategory : cat
          ),
          loading: false
        }))
        
        return updatedCategory
      } catch (error) {
        console.error('更新分类失败:', error)
        const errorMessage = error instanceof Error ? error.message : '更新分类失败'
        set({ error: errorMessage, loading: false })
        throw error
      }
    },
    
    deleteCategory: async (id) => {
      set({ loading: true, error: null })
      try {
        const response = await fetch(`${API_BASE}/categories/${id}`, {
          method: 'DELETE',
        })
        
        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.detail || `HTTP ${response.status}`)
        }
        
        set(state => ({
          categories: state.categories.filter(cat => cat.id !== id),
          loading: false
        }))
      } catch (error) {
        console.error('删除分类失败:', error)
        const errorMessage = error instanceof Error ? error.message : '删除分类失败'
        set({ error: errorMessage, loading: false })
        throw error
      }
    },
    
    // 收藏管理
    loadCollections: async (categoryId, limit = 50, offset = 0) => {
      set({ loading: true, error: null })
      try {
        const params = new URLSearchParams({
          limit: limit.toString(),
          offset: offset.toString(),
        })
        
        if (categoryId) {
          params.append('category_id', categoryId.toString())
        }
        
        const response = await fetch(`${API_BASE}/?${params}`)
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }
        
        const collections = await response.json()
        set({ collections, loading: false })
      } catch (error) {
        console.error('加载收藏失败:', error)
        set({ 
          error: error instanceof Error ? error.message : '加载收藏失败', 
          loading: false 
        })
      }
    },
    
    collectItem: async (data) => {
      set({ loading: true, error: null })
      try {
        const response = await fetch(`${API_BASE}/collect`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
        })
        
        const result = await response.json()
        
        if (!response.ok) {
          return {
            success: false,
            error: result.detail || `HTTP ${response.status}`
          }
        }
        
        set({ loading: false })
        
        // 重新加载收藏列表
        get().loadCollections()
        
        return result
      } catch (error) {
        console.error('收藏失败:', error)
        const errorMessage = error instanceof Error ? error.message : '收藏失败'
        set({ error: errorMessage, loading: false })
        return {
          success: false,
          error: errorMessage
        }
      }
    },
    
    deleteCollection: async (id) => {
      set({ loading: true, error: null })
      try {
        const response = await fetch(`${API_BASE}/collections/${id}`, {
          method: 'DELETE',
        })
        
        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.detail || `HTTP ${response.status}`)
        }
        
        set(state => ({
          collections: state.collections.filter(col => col.id !== id),
          loading: false
        }))
      } catch (error) {
        console.error('删除收藏失败:', error)
        const errorMessage = error instanceof Error ? error.message : '删除收藏失败'
        set({ error: errorMessage, loading: false })
        throw error
      }
    },
    
    // 上传文件并收藏
    uploadAndCollect: async (file: File, categoryId?: number, categoryName?: string, description?: string) => {
      set({ loading: true, error: null })
      try {
        const formData = new FormData()
        formData.append('file', file)
        if (categoryId) {
          formData.append('category_id', categoryId.toString())
        }
        if (categoryName) {
          formData.append('category_name', categoryName)
        }
        if (description) {
          formData.append('description', description)
        }

        const response = await fetch(`${API_BASE}/upload`, {
          method: 'POST',
          body: formData
        })

        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.detail || `HTTP ${response.status}: ${response.statusText}`)
        }

        const result = await response.json()
        
        // 重新加载收藏列表和分类
        await get().loadCollections()
        await get().loadCategories()
        
        set({ loading: false })
        return result
      } catch (error) {
        console.error('文件上传失败:', error)
        const errorMessage = error instanceof Error ? error.message : '文件上传失败'
        set({ error: errorMessage, loading: false })
        throw error
      }
    },

    // 统计信息
    loadStats: async () => {
      set({ loading: true, error: null })
      try {
        const response = await fetch(`${API_BASE}/stats`)
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }
        const stats = await response.json()
        set({ stats, loading: false })
      } catch (error) {
        console.error('加载统计信息失败:', error)
        set({ 
          error: error instanceof Error ? error.message : '加载统计信息失败', 
          loading: false 
        })
      }
    },
    
    // 工具方法
    clearError: () => set({ error: null }),
    
    reset: () => set({
      categories: [],
      collections: [],
      stats: null,
      loading: false,
      error: null
    })
  }),
  {
    name: 'collection-store',
  }
))