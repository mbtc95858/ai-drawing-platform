import { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { Input } from './ui/input'
import { Label } from './ui/label'
// import { Textarea } from './ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Heart, HeartHandshake, Loader2 } from 'lucide-react'
import { useToast } from './ui/use-toast'
import { useCollectionStore } from '@/store/useCollectionStore'

interface CollectButtonProps {
  imageUrl: string
  title?: string
  description?: string
  variant?: 'default' | 'outline' | 'ghost'
  size?: 'default' | 'sm' | 'lg' | 'icon'
  className?: string
}

function CollectButton({ 
  imageUrl, 
  title = '', 
  description = '', 
  variant = 'outline',
  size = 'sm',
  className = ''
}: CollectButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isCollecting, setIsCollecting] = useState(false)
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('')
  const [newCategoryName, setNewCategoryName] = useState('')
  const [isCreatingCategory, setIsCreatingCategory] = useState(false)
  
  const { toast } = useToast()
  const { categories, collectItem, loadCategories, createCategory } = useCollectionStore()

  // 加载分类列表
  useEffect(() => {
    if (isOpen && categories.length === 0) {
      loadCategories()
    }
  }, [isOpen, categories.length, loadCategories])

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) {
      toast({
        title: '错误',
        description: '分类名称不能为空',
        variant: 'destructive'
      })
      return
    }

    setIsCreatingCategory(true)
    try {
      const result = await createCategory({
        name: newCategoryName.trim(),
        description: `自定义分类: ${newCategoryName.trim()}`
      })

      if (result && result.id) {
        setSelectedCategoryId(result.id.toString())
        setNewCategoryName('')
        toast({
          title: '创建成功',
          description: `分类"${newCategoryName.trim()}"已创建`,
        })
        // 重新加载分类列表
        loadCategories()
      } else {
        toast({
          title: '创建失败',
          description: '创建分类失败',
          variant: 'destructive'
        })
      }
    } catch (error) {
      console.error('创建分类失败:', error)
      toast({
        title: '创建失败',
        description: '网络错误，请稍后重试',
        variant: 'destructive'
      })
    } finally {
      setIsCreatingCategory(false)
    }
  }

  const handleCollect = async () => {
    if (!imageUrl) {
      toast({
        title: '错误',
        description: '图片URL不能为空',
        variant: 'destructive'
      })
      return
    }

    setIsCollecting(true)
    
    try {
      const result = await collectItem({
        url: imageUrl,
        title: title || undefined,
        description: description || undefined,
        category_id: selectedCategoryId ? parseInt(selectedCategoryId) : undefined
      })

      if (result.success) {
        toast({
          title: '收藏成功',
          description: result.message || '图片已添加到收藏夹',
        })
        setIsOpen(false)
        // 重置表单
        setSelectedCategoryId('')
        setNewCategoryName('')
      } else {
        toast({
          title: '收藏失败',
          description: result.error || '未知错误',
          variant: 'destructive'
        })
      }
    } catch (error) {
      console.error('收藏失败:', error)
      toast({
        title: '收藏失败',
        description: '网络错误，请稍后重试',
        variant: 'destructive'
      })
    } finally {
      setIsCollecting(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button 
          variant={variant} 
          size={size} 
          className={className}
          onClick={() => setIsOpen(true)}
        >
          <Heart className="h-3 w-3 mr-1" />
          收藏
        </Button>
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HeartHandshake className="h-5 w-5" />
            选择收藏分类
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* 图片预览 */}
          <div className="flex justify-center">
            <img 
              src={imageUrl} 
              alt="预览" 
              className="max-w-full max-h-32 object-contain rounded border"
            />
          </div>
          
          {/* 分类选择 */}
          <div className="space-y-2">
            <Label htmlFor="collect-category">分类</Label>
            <Select value={selectedCategoryId} onValueChange={setSelectedCategoryId}>
              <SelectTrigger>
                <SelectValue placeholder="选择分类（默认为默认分类）" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id.toString()}>
                    <div className="flex items-center gap-2">
                      {category.color && (
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: category.color }}
                        />
                      )}
                      <span>{category.name}</span>
                      <span className="text-xs text-muted-foreground">({category.collection_count})</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {/* 新建分类 */}
          <div className="space-y-2">
            <Label htmlFor="new-category">或新建分类</Label>
            <div className="flex gap-2">
              <Input
                id="new-category"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="输入新分类名称"
                disabled={isCreatingCategory}
              />
              <Button 
                variant="outline" 
                onClick={handleCreateCategory}
                disabled={isCreatingCategory || !newCategoryName.trim()}
                size="sm"
              >
                {isCreatingCategory && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                {isCreatingCategory ? '创建中...' : '创建'}
              </Button>
            </div>
          </div>
          
          {/* 操作按钮 */}
          <div className="flex justify-end gap-2 pt-4">
            <Button 
              variant="outline" 
              onClick={() => setIsOpen(false)}
              disabled={isCollecting}
            >
              取消
            </Button>
            <Button 
              onClick={handleCollect}
              disabled={isCollecting}
            >
              {isCollecting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {isCollecting ? '收藏中...' : '确认收藏'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default CollectButton