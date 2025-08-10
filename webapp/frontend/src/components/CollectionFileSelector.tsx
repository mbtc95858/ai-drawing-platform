import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader } from './ui/card'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Badge } from './ui/badge'
import { Checkbox } from './ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { Search, Image as ImageIcon, Video, FileImage, Grid3X3, Grid2X2, LayoutGrid } from 'lucide-react'
import { useCollectionStore } from '../store/useCollectionStore'
import { formatFileSize, formatDate } from '../lib/utils'

interface CollectionFile {
  id: number
  title?: string
  description?: string
  user_id: number
  category_id: number
  file_id: number
  created_at: string
  updated_at: string
  category: {
    id: number
    name: string
    description?: string
    collection_count: number
  }
  file: {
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
}

interface CollectionFileSelectorProps {
  isOpen: boolean
  onClose: () => void
  onSelect: (files: File[]) => void
  multiple?: boolean
  accept?: string[]
}

export function CollectionFileSelector({ 
  isOpen, 
  onClose, 
  onSelect, 
  multiple = false,
  accept = ['image/*', 'video/*']
}: CollectionFileSelectorProps) {
  const { 
    collections, 
    categories, 
    loading, 
    error,
    loadCollections, 
    loadCategories 
  } = useCollectionStore()
  
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<Set<number>>(new Set())
  const [previewFile] = useState<CollectionFile | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [viewSize, setViewSize] = useState<'small' | 'medium' | 'large'>('medium')
  const [fileTypeFilter, setFileTypeFilter] = useState<'all' | 'image' | 'video'>('all')

  // 加载数据
  useEffect(() => {
    if (isOpen) {
      loadCategories()
      loadCollections(selectedCategoryId || undefined)
    }
  }, [isOpen, selectedCategoryId, loadCategories, loadCollections])

  // 过滤文件
  const filteredCollections = collections.filter(collection => {
    // 文件类型过滤
    const isAcceptedType = accept.some(acceptType => {
      if (acceptType === 'image/*') {
        return collection.file.mime_type.startsWith('image/')
      }
      if (acceptType === 'video/*') {
        return collection.file.mime_type.startsWith('video/')
      }
      return collection.file.mime_type === acceptType
    })
    
    if (!isAcceptedType) return false
    
    // 文件类型筛选
    if (fileTypeFilter !== 'all') {
      if (fileTypeFilter === 'image' && !collection.file.mime_type.startsWith('image/')) {
        return false
      }
      if (fileTypeFilter === 'video' && !collection.file.mime_type.startsWith('video/')) {
        return false
      }
    }
    
    // 搜索过滤
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      return (
        collection.file.filename.toLowerCase().includes(query) ||
        collection.title?.toLowerCase().includes(query) ||
        collection.description?.toLowerCase().includes(query)
      )
    }
    
    return true
  })

  // 处理分类选择
  const handleCategoryChange = (categoryId: string) => {
    const id = categoryId === 'all' ? null : parseInt(categoryId)
    setSelectedCategoryId(id)
  }

  // 处理文件选择
  const handleFileSelect = (collectionId: number) => {
    if (multiple) {
      const newSelected = new Set(selectedFiles)
      if (newSelected.has(collectionId)) {
        newSelected.delete(collectionId)
      } else {
        newSelected.add(collectionId)
      }
      setSelectedFiles(newSelected)
    } else {
      setSelectedFiles(new Set([collectionId]))
    }
  }

  // 确认选择
  const handleConfirm = async () => {
    const selectedCollections = collections.filter(c => selectedFiles.has(c.id))
    
    try {
      // 将收藏的文件转换为File对象
      const files = await Promise.all(
        selectedCollections.map(async (collection) => {
          // 从本地路径或URL获取文件
          const response = await fetch(collection.file.local_path || collection.file.original_url)
          const blob = await response.blob()
          
          // 创建File对象
          return new File([blob], collection.file.filename, {
            type: collection.file.mime_type
          })
        })
      )
      
      onSelect(files)
      onClose()
    } catch (error) {
      console.error('获取收藏文件失败:', error)
    }
  }

  // 预览文件
  // const handlePreview = (collection: CollectionFile) => {
  //   setPreviewFile(collection)
  //   setPreviewOpen(true)
  // }

  // 获取文件图标
  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) {
      return <ImageIcon className="h-4 w-4" />
    }
    if (mimeType.startsWith('video/')) {
      return <Video className="h-4 w-4" />
    }
    return <FileImage className="h-4 w-4" />
  }

  // 格式化视频时长
  const formatDuration = (duration?: number) => {
    if (!duration) return '未知时长'
    const minutes = Math.floor(duration / 60)
    const seconds = Math.floor(duration % 60)
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
  }

  // 获取网格列数
  const getGridCols = () => {
    switch (viewSize) {
      case 'small': return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
      case 'medium': return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      case 'large': return 'grid-cols-1 sm:grid-cols-2'
      default: return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
    }
  }

  // 获取卡片高度 - 统一使用3:4比例
  const getCardHeight = () => {
    return 'aspect-[3/4]'
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>从收藏夹选择文件</DialogTitle>
          </DialogHeader>
          
          <div className="flex-1 overflow-hidden flex flex-col space-y-4">
            {/* 筛选和搜索 */}
            <div className="space-y-4">
              <div className="flex gap-4">
                <div className="flex-1">
                  <Label htmlFor="search">搜索文件</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="search"
                      placeholder="搜索文件名、标题或描述..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                
                <div className="w-48">
                  <Label htmlFor="category">分类筛选</Label>
                  <Select value={selectedCategoryId?.toString() || 'all'} onValueChange={handleCategoryChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="选择分类" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部分类</SelectItem>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id.toString()}>
                          {category.name} ({category.collection_count})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              {/* 文件类型筛选和展示尺寸 */}
              <div className="flex gap-4 items-end">
                <div className="w-40">
                  <Label htmlFor="fileType">文件类型</Label>
                  <Select value={fileTypeFilter} onValueChange={(value: 'all' | 'image' | 'video') => setFileTypeFilter(value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部类型</SelectItem>
                      <SelectItem value="image">图片</SelectItem>
                      <SelectItem value="video">视频</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label>展示尺寸</Label>
                  <div className="flex gap-1 mt-1">
                    <Button
                      variant={viewSize === 'small' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setViewSize('small')}
                    >
                      <Grid3X3 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant={viewSize === 'medium' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setViewSize('medium')}
                    >
                      <Grid2X2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant={viewSize === 'large' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setViewSize('large')}
                    >
                      <LayoutGrid className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* 文件列表 */}
            <div className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                    <p className="text-sm text-muted-foreground">加载中...</p>
                  </div>
                </div>
              ) : error ? (
                <div className="text-center py-8">
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              ) : filteredCollections.length === 0 ? (
                <div className="text-center py-8">
                  <FileImage className="h-12 w-12 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">没有找到符合条件的文件</p>
                </div>
              ) : (
                <div className={`grid ${getGridCols()} gap-4`}>
                  {filteredCollections.map((collection) => (
                    <Card 
                      key={collection.id} 
                      className={`cursor-pointer transition-all hover:shadow-md ${getCardHeight()} flex flex-col ${
                        selectedFiles.has(collection.id) ? 'ring-2 ring-primary' : ''
                      } ${
                        collection.file.mime_type.startsWith('image/') || collection.file.mime_type.startsWith('video/') ? 'overflow-hidden p-0' : ''
                      }`}
                      onClick={() => handleFileSelect(collection.id)}
                    >
                      {multiple && !collection.file.mime_type.startsWith('image/') && !collection.file.mime_type.startsWith('video/') && (
                        <CardHeader className="pb-1">
                          <div className="flex items-center">
                            <Checkbox 
                              checked={selectedFiles.has(collection.id)}
                              onChange={() => handleFileSelect(collection.id)}
                            />
                          </div>
                        </CardHeader>
                      )}
                      
                      {!collection.file.mime_type.startsWith('image/') && !collection.file.mime_type.startsWith('video/') && (
                        <CardHeader className="pb-1">
                          <div className="flex items-center space-x-2">
                            {getFileIcon(collection.file.mime_type)}
                          </div>
                        </CardHeader>
                      )}
                      
                      <CardContent className="p-0 flex flex-col h-full">
                        {/* 文件预览 */}
                        {collection.file.mime_type.startsWith('image/') && (
                          <>
                            <div className="overflow-hidden bg-gray-100 flex-1 flex items-center justify-center relative">
                              {multiple && (
                                <div className="absolute top-2 left-2 z-10">
                                  <Checkbox 
                                    checked={selectedFiles.has(collection.id)}
                                    onChange={() => handleFileSelect(collection.id)}
                                  />
                                </div>
                              )}
                              <img
                                src={collection.file.local_path || collection.file.original_url}
                                alt={collection.file.filename}
                                className="max-w-full max-h-full object-contain"
                                loading="lazy"
                              />
                            </div>
                            {/* 图片信息 - 小模式时隐藏 */}
                            {viewSize !== 'small' && (
                              <div className="flex justify-between items-center text-xs text-muted-foreground px-1">
                                <span className="font-medium">{formatFileSize(collection.file.file_size)}</span>
                                <span>{formatDate(collection.created_at)}</span>
                              </div>
                            )}
                          </>
                        )}
                        
                        {collection.file.mime_type.startsWith('video/') && (
                          <>
                            <div className="overflow-hidden bg-gray-100 flex-1 flex items-center justify-center relative">
                              {multiple && (
                                <div className="absolute top-2 left-2 z-10">
                                  <Checkbox 
                                    checked={selectedFiles.has(collection.id)}
                                    onChange={() => handleFileSelect(collection.id)}
                                  />
                                </div>
                              )}
                              <video
                                src={collection.file.local_path || collection.file.original_url}
                                className="max-w-full max-h-full object-contain"
                                muted
                              />
                            </div>
                            {/* 视频信息 - 小模式时隐藏 */}
                            {viewSize !== 'small' && (
                              <div className="flex justify-between items-center text-xs text-muted-foreground px-1">
                                <span className="font-medium">{formatDuration(collection.file.duration)}</span>
                                <span>{formatDate(collection.created_at)}</span>
                              </div>
                            )}
                          </>
                        )}
                        
                        {/* 其他文件类型显示 */}
                        {!collection.file.mime_type.startsWith('image/') && !collection.file.mime_type.startsWith('video/') && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>{formatFileSize(collection.file.file_size)}</span>
                              <Badge variant="outline" className="text-xs">
                                {collection.category.name}
                              </Badge>
                            </div>
                            
                            {collection.description && (
                              <p className="text-xs text-muted-foreground line-clamp-2">
                                {collection.description}
                              </p>
                            )}
                            
                            <p className="text-xs text-muted-foreground">
                              {formatDate(collection.created_at)}
                            </p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {/* 底部操作栏 */}
            <div className="flex items-center justify-between pt-4 border-t">
              <div className="text-sm text-muted-foreground">
                {selectedFiles.size > 0 && (
                  <span>已选择 {selectedFiles.size} 个文件</span>
                )}
              </div>
              
              <div className="flex gap-2">
                <Button variant="outline" onClick={onClose}>
                  取消
                </Button>
                <Button 
                  onClick={handleConfirm}
                  disabled={selectedFiles.size === 0}
                >
                  确认选择
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 文件预览对话框 */}
      {previewFile && (
        <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>{previewFile.title || previewFile.file.filename}</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              {/* 文件预览 */}
              <div className="flex justify-center">
                {previewFile.file.mime_type.startsWith('image/') ? (
                  <img
                    src={previewFile.file.local_path || previewFile.file.original_url}
                    alt={previewFile.file.filename}
                    className="max-w-full max-h-96 object-contain rounded-lg"
                  />
                ) : previewFile.file.mime_type.startsWith('video/') ? (
                  <video
                    src={previewFile.file.local_path || previewFile.file.original_url}
                    controls
                    className="max-w-full max-h-96 rounded-lg"
                  />
                ) : (
                  <div className="flex items-center justify-center w-full h-48 bg-muted rounded-lg">
                    <FileImage className="h-12 w-12 text-muted-foreground" />
                  </div>
                )}
              </div>
              
              {/* 文件信息 */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium">文件名：</span>
                  {previewFile.file.filename}
                </div>
                <div>
                  <span className="font-medium">文件大小：</span>
                  {formatFileSize(previewFile.file.file_size)}
                </div>
                <div>
                  <span className="font-medium">文件类型：</span>
                  {previewFile.file.mime_type}
                </div>
                <div>
                  <span className="font-medium">分类：</span>
                  <Badge variant="secondary">{previewFile.category.name}</Badge>
                </div>
                <div className="col-span-2">
                  <span className="font-medium">收藏时间：</span>
                  {formatDate(previewFile.created_at)}
                </div>
                {previewFile.description && (
                  <div className="col-span-2">
                    <span className="font-medium">描述：</span>
                    <p className="mt-1">{previewFile.description}</p>
                  </div>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}

export default CollectionFileSelector