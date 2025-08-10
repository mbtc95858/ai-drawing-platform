import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { Badge } from './ui/badge'
import { Checkbox } from './ui/checkbox'
import { useToast } from './ui/use-toast'
import { useCollectionStore, Collection } from '@/store/useCollectionStore'
import { 
  Search, 
  Filter, 
  Trash2, 
  Download, 
  Eye, 
  // Calendar, 
  FileImage, 
  Grid3X3, 
  List,
  ChevronLeft,
  ChevronRight,
  Plus,
  Upload
} from 'lucide-react'
import { formatDate, downloadBlob } from '@/lib/utils'
import { cn } from '@/lib/utils'

interface CollectionManagerProps {
  className?: string
}

export function CollectionManager({ className }: CollectionManagerProps) {
  const { toast } = useToast()
  const {
    collections,
    categories,
    stats,
    loading,
    error,
    loadCollections,
    loadCategories,
    loadStats,
    deleteCollection,
    createCategory,
    uploadAndCollect,
    clearError
  } = useCollectionStore()

  // 状态管理
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [selectedFileType, setSelectedFileType] = useState<string>('all')
  const [selectedItems, setSelectedItems] = useState<Set<number>>(new Set())
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [gridSize, setGridSize] = useState<'large' | 'medium' | 'small'>('large')
  const [currentPage, setCurrentPage] = useState(1)
  // 根据网格大小动态调整每页显示数量
  const getItemsPerPage = () => {
    switch (gridSize) {
      case 'large':
        return 20
      case 'medium':
        return 36
      case 'small':
        return 50
      default:
        return 20
    }
  }
  
  const itemsPerPage = getItemsPerPage()
  // const [previewImage, setPreviewImage] = useState<Collection | null>(null)
  const [showCreateCategory, setShowCreateCategory] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [isCreatingCategory, setIsCreatingCategory] = useState(false)
  const [showUploadDialog, setShowUploadDialog] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadCategoryId, setUploadCategoryId] = useState<string>('')
  const [uploadCategoryName, setUploadCategoryName] = useState('')
  const [uploadDescription, setUploadDescription] = useState('')
  const [isUploading, setIsUploading] = useState(false)

  // 加载数据
  useEffect(() => {
    loadCategories()
    loadStats()
    loadCollections()
  }, [])

  // 当网格大小或筛选条件改变时重置页码
  useEffect(() => {
    setCurrentPage(1)
  }, [gridSize, selectedCategory, selectedFileType])

  // 错误处理
  useEffect(() => {
    if (error) {
      toast({
        title: '错误',
        description: error,
        variant: 'destructive',
      })
      clearError()
    }
  }, [error, toast, clearError])

  // 筛选和搜索
  const filteredCollections = collections.filter(collection => {
    const matchesSearch = searchTerm === '' || 
      collection.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      collection.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      collection.file.filename.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesCategory = selectedCategory === 'all' || 
      collection.category_id.toString() === selectedCategory
    
    const matchesFileType = selectedFileType === 'all' ||
      (selectedFileType === 'image' && collection.file.file_type === 'image') ||
      (selectedFileType === 'video' && collection.file.file_type === 'video')
    
    return matchesSearch && matchesCategory && matchesFileType
  })

  // 分页
  const totalPages = Math.ceil(filteredCollections.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedCollections = filteredCollections.slice(startIndex, startIndex + itemsPerPage)

  // 处理选择
  const handleSelectItem = (id: number, checked: boolean) => {
    const newSelected = new Set(selectedItems)
    if (checked) {
      newSelected.add(id)
    } else {
      newSelected.delete(id)
    }
    setSelectedItems(newSelected)
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedItems(new Set(paginatedCollections.map(c => c.id)))
    } else {
      setSelectedItems(new Set())
    }
  }

  // 处理删除
  const handleDelete = async (id: number) => {
    try {
      await deleteCollection(id)
      toast({
        title: '成功',
        description: '收藏已删除',
      })
      setSelectedItems(prev => {
        const newSet = new Set(prev)
        newSet.delete(id)
        return newSet
      })
    } catch (error) {
      toast({
        title: '删除失败',
        description: error instanceof Error ? error.message : '未知错误',
        variant: 'destructive',
      })
    }
  }

  // 批量删除
  const handleBatchDelete = async () => {
    if (selectedItems.size === 0) return
    
    try {
      await Promise.all(Array.from(selectedItems).map(id => deleteCollection(id)))
      toast({
        title: '成功',
        description: `已删除 ${selectedItems.size} 个收藏`,
      })
      setSelectedItems(new Set())
    } catch (error) {
      toast({
         title: '创建分类失败',
         description: error instanceof Error ? error.message : '未知错误',
         variant: 'destructive',
       })
    }
  }

  // 创建新分类
  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) {
      toast({
        title: '错误',
        description: '分类名称不能为空',
        variant: 'destructive',
      })
      return
    }

    setIsCreatingCategory(true)
    try {
      await createCategory({
        name: newCategoryName.trim(),
        description: ''
      })
      toast({
        title: '成功',
        description: '分类创建成功',
      })
      setNewCategoryName('')
      setShowCreateCategory(false)
      loadCategories() // 重新加载分类列表
    } catch (error) {
      toast({
        title: '批量删除失败',
        description: error instanceof Error ? error.message : '未知错误',
        variant: 'destructive',
      })
    } finally {
      setIsCreatingCategory(false)
    }
  }

  // 处理文件选择
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setUploadFile(file)
    }
  }

  // 处理文件上传
  const handleUpload = async () => {
    if (!uploadFile) {
      toast({
        title: '错误',
        description: '请选择要上传的文件',
        variant: 'destructive',
      })
      return
    }

    // 验证分类选择
    if (!uploadCategoryId && !uploadCategoryName.trim()) {
      toast({
        title: '错误',
        description: '请选择现有分类或输入新分类名称',
        variant: 'destructive',
      })
      return
    }

    setIsUploading(true)
    try {
      const categoryId = uploadCategoryId ? parseInt(uploadCategoryId) : undefined
      const categoryName = uploadCategoryName.trim() || undefined
      
      await uploadAndCollect(
        uploadFile,
        categoryId,
        categoryName,
        uploadDescription.trim() || undefined
      )
      
      toast({
        title: '成功',
        description: '文件上传并收藏成功',
      })
      
      // 重置表单
      setUploadFile(null)
      setUploadCategoryId('')
      setUploadCategoryName('')
      setUploadDescription('')
      setShowUploadDialog(false)
      
      // 重新加载数据
      loadCollections()
      loadCategories()
    } catch (error) {
      toast({
        title: '上传失败',
        description: error instanceof Error ? error.message : '未知错误',
        variant: 'destructive',
      })
    } finally {
      setIsUploading(false)
    }
  }

  // 下载文件
  const handleDownload = async (collection: Collection) => {
    try {
      // 这里需要根据实际的文件服务实现下载逻辑
      const response = await fetch(`/api/collections/files/${collection.file.id}/download`)
      if (!response.ok) throw new Error('下载失败')
      
      const blob = await response.blob()
      downloadBlob(blob, collection.file.filename)
      
      toast({
        title: '下载成功',
        description: `文件 ${collection.file.filename} 已下载`,
      })
    } catch (error) {
      toast({
        title: '下载失败',
        description: error instanceof Error ? error.message : '未知错误',
        variant: 'destructive',
      })
    }
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  return (
    <div className={cn('space-y-6', className)}>
      {/* 统计信息 */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <FileImage className="h-4 w-4 text-blue-500" />
                <div>
                  <p className="text-sm font-medium">总收藏</p>
                  <p className="text-2xl font-bold">{stats.total_collections}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <Grid3X3 className="h-4 w-4 text-green-500" />
                <div>
                  <p className="text-sm font-medium">分类数</p>
                  <p className="text-2xl font-bold">{stats.total_categories}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <Download className="h-4 w-4 text-purple-500" />
                <div>
                  <p className="text-sm font-medium">总大小</p>
                  <p className="text-2xl font-bold">{formatFileSize(stats.total_size)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <FileImage className="h-4 w-4 text-orange-500" />
                <div>
                  <p className="text-sm font-medium">图片</p>
                  <p className="text-2xl font-bold">{stats.file_type_stats.image || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 搜索和筛选 */}
      <Card>
        <CardHeader>
          <CardTitle>收藏管理</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4 mb-4">
            {/* 搜索 */}
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="搜索收藏内容..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            
            {/* 分类筛选 */}
            <div className="flex gap-2">
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-48">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="选择分类" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">所有分类</SelectItem>
                  {categories.map(category => (
                    <SelectItem key={category.id} value={category.id.toString()}>
                      {category.name} ({category.collection_count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              {/* 文件类型筛选 */}
              <Select value={selectedFileType} onValueChange={setSelectedFileType}>
                <SelectTrigger className="w-32">
                  <FileImage className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="文件类型" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部</SelectItem>
                  <SelectItem value="image">图片</SelectItem>
                  <SelectItem value="video">视频</SelectItem>
                </SelectContent>
              </Select>
              
              {/* 新建分类按钮 */}
              <Dialog open={showCreateCategory} onOpenChange={setShowCreateCategory}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Plus className="h-4 w-4 mr-1" />
                    新建分类
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>新建分类</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">分类名称</label>
                      <Input
                        placeholder="输入分类名称"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !isCreatingCategory) {
                            handleCreateCategory()
                          }
                        }}
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setShowCreateCategory(false)
                          setNewCategoryName('')
                        }}
                      >
                        取消
                      </Button>
                      <Button
                        onClick={handleCreateCategory}
                        disabled={isCreatingCategory || !newCategoryName.trim()}
                      >
                        {isCreatingCategory ? '创建中...' : '创建'}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              
              {/* 文件上传按钮 */}
              <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Upload className="h-4 w-4 mr-1" />
                    上传文件
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                   <DialogHeader>
                     <DialogTitle>上传文件到收藏</DialogTitle>
                   </DialogHeader>
                   <div className="space-y-4">
                     {/* 文件选择 */}
                     <div className="space-y-2">
                       <label className="text-sm font-medium">选择文件</label>
                       <Input
                         type="file"
                         onChange={handleFileSelect}
                         disabled={isUploading}
                         accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
                       />
                       {uploadFile && (
                         <p className="text-sm text-gray-600">
                           已选择: {uploadFile.name} ({(uploadFile.size / 1024 / 1024).toFixed(2)} MB)
                         </p>
                       )}
                     </div>
                     
                     {/* 分类选择 */}
                     <div className="space-y-2">
                       <label className="text-sm font-medium">选择分类</label>
                       <Select value={uploadCategoryId} onValueChange={setUploadCategoryId}>
                         <SelectTrigger>
                           <SelectValue placeholder="选择现有分类" />
                         </SelectTrigger>
                         <SelectContent>
                           {categories.map(category => (
                             <SelectItem key={category.id} value={category.id.toString()}>
                               {category.name}
                             </SelectItem>
                           ))}
                         </SelectContent>
                       </Select>
                     </div>
                     
                     {/* 新分类名称 */}
                     <div className="space-y-2">
                       <label className="text-sm font-medium">或创建新分类</label>
                       <Input
                         placeholder="输入新分类名称"
                         value={uploadCategoryName}
                         onChange={(e) => setUploadCategoryName(e.target.value)}
                         disabled={isUploading || !!uploadCategoryId}
                       />
                     </div>
                     
                     {/* 描述 */}
                     <div className="space-y-2">
                       <label className="text-sm font-medium">描述（可选）</label>
                       <Input
                         placeholder="添加描述信息"
                         value={uploadDescription}
                         onChange={(e) => setUploadDescription(e.target.value)}
                         disabled={isUploading}
                       />
                     </div>
                     
                     <div className="flex justify-end gap-2">
                       <Button
                         variant="outline"
                         onClick={() => {
                           setShowUploadDialog(false)
                           setUploadFile(null)
                           setUploadCategoryId('')
                           setUploadCategoryName('')
                           setUploadDescription('')
                         }}
                         disabled={isUploading}
                       >
                         取消
                       </Button>
                       <Button
                         onClick={handleUpload}
                         disabled={isUploading || !uploadFile}
                       >
                         {isUploading ? '上传中...' : '上传并收藏'}
                       </Button>
                     </div>
                   </div>
                 </DialogContent>
              </Dialog>
            </div>
            
            {/* 视图模式 */}
            <div className="flex items-center gap-2">
              <div className="flex border rounded-md">
                <Button
                  variant={viewMode === 'grid' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('grid')}
                  className="rounded-r-none"
                >
                  <Grid3X3 className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === 'list' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('list')}
                  className="rounded-l-none"
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
              
              {/* 网格尺寸选择器 - 仅在网格模式下显示 */}
              {viewMode === 'grid' && (
                <div className="flex border rounded-md">
                  <Button
                    variant={gridSize === 'large' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setGridSize('large')}
                    className="rounded-r-none rounded-l-md text-xs px-2"
                    title="大尺寸"
                  >
                    大
                  </Button>
                  <Button
                    variant={gridSize === 'medium' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setGridSize('medium')}
                    className="rounded-none text-xs px-2"
                    title="中尺寸"
                  >
                    中
                  </Button>
                  <Button
                    variant={gridSize === 'small' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setGridSize('small')}
                    className="rounded-l-none rounded-r-md text-xs px-2"
                    title="小尺寸"
                  >
                    小
                  </Button>
                </div>
              )}
            </div>
          </div>
          
          {/* 批量操作 */}
          {selectedItems.size > 0 && (
            <div className="flex items-center gap-2 mb-4 p-3 bg-blue-50 rounded-md">
              <span className="text-sm text-blue-700">
                已选择 {selectedItems.size} 项
              </span>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleBatchDelete}
                className="ml-auto"
              >
                <Trash2 className="h-4 w-4 mr-1" />
                批量删除
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 收藏列表 */}
      {loading ? (
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        </div>
      ) : paginatedCollections.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <div className="text-center text-gray-500">
              <FileImage className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>暂无收藏内容</p>
              {searchTerm && <p className="text-sm mt-2">尝试调整搜索条件</p>}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className={cn(
          viewMode === 'grid' 
            ? `grid gap-4 ${
                gridSize === 'large' 
                  ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                  : gridSize === 'medium'
                  ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6'
                  : 'grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8'
              }`
            : 'space-y-4'
        )}>
          {/* 全选 */}
          {viewMode === 'list' && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    checked={selectedItems.size === paginatedCollections.length && paginatedCollections.length > 0}
                    onCheckedChange={handleSelectAll}
                  />
                  <span className="text-sm font-medium">全选</span>
                </div>
              </CardContent>
            </Card>
          )}
          
          {paginatedCollections.map(collection => (
            <Card key={collection.id} className={cn(
              'overflow-hidden transition-all hover:shadow-md',
              selectedItems.has(collection.id) && 'ring-2 ring-blue-500'
            )}>
              {viewMode === 'grid' ? (
                // 网格视图
                <>
                  <div className="relative">
                    {/* 3:4 比例容器，适配竖屏展示 */}
                    <div className="w-full aspect-[3/4] bg-gray-100 flex items-center justify-center overflow-hidden">
                      {collection.file.mime_type.startsWith('image/') ? (
                        <img
                          src={collection.file.original_url}
                          alt={collection.title || collection.file.filename}
                          className="max-w-full max-h-full object-contain"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement
                            target.src = '/placeholder-image.png'
                          }}
                        />
                      ) : collection.file.mime_type.startsWith('video/') ? (
                        <video
                          src={collection.file.original_url}
                          className="max-w-full max-h-full object-contain"
                          muted
                        />
                      ) : (
                        <div className="flex items-center justify-center w-full h-full">
                          <FileImage className="h-12 w-12 text-gray-400" />
                        </div>
                      )}
                    </div>
                    <div className="absolute top-2 left-2">
                      <Checkbox
                        checked={selectedItems.has(collection.id)}
                        onCheckedChange={(checked) => handleSelectItem(collection.id, checked as boolean)}
                        className="bg-white/80 backdrop-blur-sm"
                      />
                    </div>
                    {!collection.file.mime_type.startsWith('image/') && !collection.file.mime_type.startsWith('video/') && (
                      <Badge 
                        className="absolute top-2 right-2 bg-white/80 backdrop-blur-sm text-gray-700"
                        variant="secondary"
                      >
                        {collection.category.name}
                      </Badge>
                    )}
                  </div>
                  
                  <CardContent className="p-4">
                    {collection.file.mime_type.startsWith('image/') ? (
                      <div className="flex flex-col items-center justify-center text-xs text-gray-400 mb-3 space-y-1">
                        <span className="w-full text-center">{formatFileSize(collection.file.file_size)}</span>
                        <span className="w-full text-center">{formatDate(collection.created_at)}</span>
                      </div>
                    ) : collection.file.mime_type.startsWith('video/') ? (
                      <div className="flex flex-col items-center justify-center text-xs text-gray-400 mb-3 space-y-1">
                        <span className="w-full text-center">{collection.file.duration ? `${Math.floor(collection.file.duration / 60)}:${String(Math.floor(collection.file.duration % 60)).padStart(2, '0')}` : '未知时长'}</span>
                        <span className="w-full text-center">{formatDate(collection.created_at)}</span>
                      </div>
                    ) : (
                      <>
                        <h3 className="font-medium text-sm mb-2 line-clamp-2">
                          {collection.title || collection.file.filename}
                        </h3>
                        
                        {collection.description && (
                          <p className="text-xs text-gray-500 mb-2 line-clamp-2">
                            {collection.description}
                          </p>
                        )}
                        
                        <div className="flex items-center justify-between text-xs text-gray-400 mb-3">
                          <span>{formatFileSize(collection.file.file_size)}</span>
                          <span>{formatDate(collection.created_at)}</span>
                        </div>
                      </>
                    )}
                    
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownload(collection)}
                        className="flex-1"
                      >
                        <Download className="h-3 w-3" />
                      </Button>
                      
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" className="flex-1">
                            <Eye className="h-3 w-3" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-4xl">
                          <DialogHeader>
                            <DialogTitle>{collection.title || collection.file.filename}</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4">
                            {collection.file.mime_type.startsWith('image/') ? (
                              <img
                                src={collection.file.original_url}
                                alt={collection.title || collection.file.filename}
                                className="w-full max-h-96 object-contain rounded-md"
                              />
                            ) : collection.file.mime_type.startsWith('video/') ? (
                              <video
                                src={collection.file.original_url}
                                controls
                                className="w-full max-h-96 rounded-md"
                              />
                            ) : (
                              <div className="flex items-center justify-center w-full h-48 bg-gray-100 rounded-md">
                                <FileImage className="h-12 w-12 text-gray-400" />
                              </div>
                            )}
                            {collection.description && (
                              <p className="text-gray-600">{collection.description}</p>
                            )}
                            <div className="grid grid-cols-2 gap-4 text-sm">
                              <div>
                                <span className="font-medium">分类：</span>
                                <Badge variant="secondary">{collection.category.name}</Badge>
                              </div>
                              <div>
                                <span className="font-medium">文件大小：</span>
                                {formatFileSize(collection.file.file_size)}
                              </div>
                              <div>
                                <span className="font-medium">文件类型：</span>
                                {collection.file.mime_type}
                              </div>
                              <div>
                                <span className="font-medium">收藏时间：</span>
                                {formatDate(collection.created_at)}
                              </div>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(collection.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </CardContent>
                </>
              ) : (
                // 列表视图
                <CardContent className="p-4">
                  <div className="flex items-center space-x-4">
                    <Checkbox
                      checked={selectedItems.has(collection.id)}
                      onCheckedChange={(checked) => handleSelectItem(collection.id, checked as boolean)}
                    />
                    
                    <div className="w-16 h-16 bg-gray-100 rounded-md flex items-center justify-center overflow-hidden">
                      {collection.file.mime_type.startsWith('image/') ? (
                        <img
                          src={collection.file.original_url}
                          alt={collection.title || collection.file.filename}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement
                            target.src = '/placeholder-image.png'
                          }}
                        />
                      ) : collection.file.mime_type.startsWith('video/') ? (
                        <video
                          src={collection.file.original_url}
                          className="w-full h-full object-cover"
                          muted
                        />
                      ) : (
                        <FileImage className="h-6 w-6 text-gray-400" />
                      )}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      {collection.file.mime_type.startsWith('image/') ? (
                        <div className="flex flex-col items-center justify-center h-full space-y-1">
                          <span className="text-xs text-gray-500">{formatFileSize(collection.file.file_size)}</span>
                          <span className="text-xs text-gray-500">{formatDate(collection.created_at)}</span>
                        </div>
                      ) : collection.file.mime_type.startsWith('video/') ? (
                        <div className="flex flex-col items-center justify-center h-full space-y-1">
                          <span className="text-xs text-gray-500">{collection.file.duration ? `${Math.floor(collection.file.duration / 60)}:${String(Math.floor(collection.file.duration % 60)).padStart(2, '0')}` : '未知时长'}</span>
                          <span className="text-xs text-gray-500">{formatDate(collection.created_at)}</span>
                        </div>
                      ) : (
                        <>
                          <h3 className="font-medium text-sm mb-1 truncate">
                            {collection.title || collection.file.filename}
                          </h3>
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <Badge variant="secondary" className="text-xs">
                              {collection.category.name}
                            </Badge>
                            <span>{formatFileSize(collection.file.file_size)}</span>
                            <span>{formatDate(collection.created_at)}</span>
                          </div>
                          {collection.description && (
                            <p className="text-xs text-gray-400 mt-1 truncate">
                              {collection.description}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                    
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownload(collection)}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-4xl">
                          <DialogHeader>
                            <DialogTitle>{collection.title || collection.file.filename}</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4">
                            {collection.file.mime_type.startsWith('image/') ? (
                              <img
                                src={collection.file.original_url}
                                alt={collection.title || collection.file.filename}
                                className="w-full max-h-96 object-contain rounded-md"
                              />
                            ) : collection.file.mime_type.startsWith('video/') ? (
                              <video
                                src={collection.file.original_url}
                                controls
                                className="w-full max-h-96 rounded-md"
                              />
                            ) : (
                              <div className="flex items-center justify-center w-full h-48 bg-gray-100 rounded-md">
                                <FileImage className="h-12 w-12 text-gray-400" />
                              </div>
                            )}
                            {collection.description && (
                              <p className="text-gray-600">{collection.description}</p>
                            )}
                            <div className="grid grid-cols-2 gap-4 text-sm">
                              <div>
                                <span className="font-medium">分类：</span>
                                <Badge variant="secondary">{collection.category.name}</Badge>
                              </div>
                              <div>
                                <span className="font-medium">文件大小：</span>
                                {formatFileSize(collection.file.file_size)}
                              </div>
                              <div>
                                <span className="font-medium">文件类型：</span>
                                {collection.file.mime_type}
                              </div>
                              <div>
                                <span className="font-medium">收藏时间：</span>
                                {formatDate(collection.created_at)}
                              </div>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(collection.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* 分页 */}
      {totalPages > 1 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-500">
                显示 {startIndex + 1}-{Math.min(startIndex + itemsPerPage, filteredCollections.length)} 项，
                共 {filteredCollections.length} 项
              </div>
              
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                
                <span className="text-sm">
                  {currentPage} / {totalPages}
                </span>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}