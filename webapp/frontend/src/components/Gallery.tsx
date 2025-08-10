import { useState } from 'react'
import { Card, CardContent } from './ui/card'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { Badge } from './ui/badge'
import { useAppStore } from '@/store/useAppStore'
import { Download, Eye, Trash2, Image as ImageIcon, Calendar, Clock } from 'lucide-react'
import { formatDate, downloadBlob } from '@/lib/utils'
import CollectButton from './CollectButton'

export function Gallery() {
  const { generatedImages, removeGeneratedImage } = useAppStore()
  const [selectedImage, setSelectedImage] = useState<string | null>(null)

  const handleDownload = async (imageUrl: string, filename: string) => {
    try {
      const response = await fetch(imageUrl)
      const blob = await response.blob()
      downloadBlob(blob, filename)
    } catch (error) {
      console.error('Download failed:', error)
    }
  }

  const handleDelete = (imageId: string) => {
    if (confirm('确定要删除这张图片吗？')) {
      removeGeneratedImage(imageId)
    }
  }

  if (generatedImages.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="text-center text-muted-foreground">
            <ImageIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg mb-2">暂无生成的图片</p>
            <p className="text-sm">开始生成您的第一张AI图片吧！</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Gallery Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {generatedImages.map((image) => (
          <Card key={image.id} className="overflow-hidden hover:shadow-lg transition-shadow">
            <div className="relative aspect-square">
              <img
                src={image.url}
                alt={`生成的图片 ${image.id}`}
                className="w-full h-full object-cover cursor-pointer"
                onClick={() => setSelectedImage(image.url)}
              />
              <div className="absolute inset-0 bg-black/0 hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 hover:opacity-100">
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => setSelectedImage(image.url)}
                >
                  <Eye className="h-4 w-4" />
                </Button>
              </div>
            </div>
            
            <CardContent className="p-4">
              <div className="space-y-3">
                {/* Image Info */}
                <div className="space-y-2">
                  {image.parameters?.prompt && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {image.parameters?.prompt || '无描述'}
                    </p>
                  )}
                  
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    <span>{formatDate(new Date(image.created_at))}</span>
                  </div>
                  
                  {image.workflow_id && (
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                          {image.workflow_id}
                        </Badge>
                      {image.backend_id && (
                        <Badge variant="secondary" className="text-xs">
                          {image.backend_id}
                        </Badge>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownload(image.url, `ai-image-${image.id}.png`)}
                    className="flex-1"
                  >
                    <Download className="h-3 w-3 mr-1" />
                    下载
                  </Button>
                  
                  <CollectButton
                    imageUrl={image.url}
                    title={`AI图片-${image.id}`}
                    description={`工作流: ${image.workflow_id || '未知'}, 生成时间: ${formatDate(new Date(image.created_at))}`}
                    variant="outline"
                    size="sm"
                  />
                  
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm">
                        <Eye className="h-3 w-3 mr-1" />
                        预览
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-4xl">
                      <DialogHeader>
                        <DialogTitle>图片预览</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <img
                          src={image.url}
                          alt={`生成的图片 ${image.id}`}
                          className="w-full h-auto max-h-[70vh] object-contain rounded-lg"
                        />
                        <div className="space-y-2">
                          <h4 className="font-medium">图片信息:</h4>
                          <div className="text-sm text-muted-foreground bg-muted p-3 rounded">
                            <p>工作流: {image.workflow_id}</p>
                            <p>生成时间: {formatDate(new Date(image.created_at))}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              <span>{formatDate(new Date(image.created_at))}</span>
                            </div>
                            {image.workflow_id && (
                              <Badge variant="outline">{image.workflow_id}</Badge>
                            )}
                            {image.backend_id && (
                              <Badge variant="secondary">{image.backend_id}</Badge>
                            )}
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownload(image.url, `ai-image-${image.id}.png`)}
                          >
                            <Download className="h-3 w-3 mr-1" />
                            下载
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(image.id)}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Image Modal */}
      {selectedImage && (
        <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
          <DialogContent className="max-w-6xl">
            <DialogHeader>
              <DialogTitle>图片预览</DialogTitle>
            </DialogHeader>
            <div className="flex items-center justify-center">
              <img
                src={selectedImage}
                alt="预览图片"
                className="max-w-full max-h-[80vh] object-contain rounded-lg"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Gallery Stats */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1">
                <ImageIcon className="h-4 w-4" />
                <span>共 {generatedImages.length} 张图片</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                <span>最近生成: {generatedImages.length > 0 ? formatDate(new Date(Math.max(...generatedImages.map(img => new Date(img.created_at).getTime())))) : '无'}</span>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm('确定要清空所有图片吗？此操作不可恢复。')) {
                  generatedImages.forEach(img => removeGeneratedImage(img.id))
                }
              }}
              disabled={generatedImages.length === 0}
            >
              <Trash2 className="h-3 w-3 mr-1" />
              清空画廊
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}