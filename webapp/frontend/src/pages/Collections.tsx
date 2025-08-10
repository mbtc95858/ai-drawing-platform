import { CollectionManager } from '@/components/CollectionManager'
import { FileImage } from 'lucide-react'

export function Collections() {
  return (
    <div className="container mx-auto px-4 py-8">
      {/* 页面标题 */}
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-2">
          <FileImage className="h-8 w-8 text-blue-500" />
          <h1 className="text-3xl font-bold text-gray-900">我的收藏</h1>
        </div>
        <p className="text-gray-600">
          管理您收藏的图片和文件，支持分类筛选、搜索和批量操作。
        </p>
      </div>
      
      {/* 收藏管理组件 */}
      <CollectionManager />
    </div>
  )
}

export default Collections