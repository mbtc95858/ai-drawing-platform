import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { Download, Eye, Trash2, Image as ImageIcon, Calendar } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog'

interface GeneratedImage {
  id: string
  url: string
  createdAt: number
  workflow?: string
  filename?: string
}

interface ImageGalleryProps {
  images: GeneratedImage[]
  onDeleteImage?: (id: string) => void
}

export function ImageGallery({ images, onDeleteImage }: ImageGalleryProps) {
  const [, setSelectedImage] = useState<string | null>(null)

  const handleDownload = (imageUrl: string, filename: string) => {
    const link = document.createElement('a')
    link.href = imageUrl
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString()
  }

  if (images.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">暂无生成的图片</h3>
          <p className="text-muted-foreground text-center">
            开始生成图片后，结果将显示在这里
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ImageIcon className="h-5 w-5" />
          图片画廊
          <Badge variant="secondary">{images.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {images.map((image) => (
            <div key={image.id} className="group relative">
              <div className="aspect-square overflow-hidden rounded-lg border bg-muted">
                <img
                  src={image.url}
                  alt={`Generated image ${image.id}`}
                  className="w-full h-full object-cover transition-transform group-hover:scale-105"
                />
              </div>
              
              {/* Image Info */}
              <div className="mt-2 space-y-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Calendar className="h-3 w-3" />
                  {formatDate(image.createdAt)}
                </div>
                {image.workflow && (
                  <div className="text-xs text-muted-foreground">
                    {image.workflow}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-2 flex gap-1">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => setSelectedImage(image.url)}
                    >
                      <Eye className="h-3 w-3 mr-1" />
                      预览
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-4xl">
                    <DialogHeader>
                      <DialogTitle>图片预览</DialogTitle>
                      <DialogDescription>
                        生成时间: {formatDate(image.createdAt)}
                      </DialogDescription>
                    </DialogHeader>
                    <div className="flex justify-center">
                      <img
                        src={image.url}
                        alt="Preview"
                        className="max-w-full max-h-[70vh] object-contain rounded-lg"
                      />
                    </div>
                  </DialogContent>
                </Dialog>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownload(image.url, image.filename || `generated-${image.id}.png`)}
                  className="shrink-0"
                >
                  <Download className="h-3 w-3" />
                </Button>

                {onDeleteImage && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onDeleteImage(image.id)}
                    className="text-red-600 hover:text-red-700 shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}