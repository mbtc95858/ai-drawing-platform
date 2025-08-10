import { useState, useRef, useEffect } from 'react'
import { Stage, Layer, Image as KonvaImage, Line } from 'react-konva'
import { Button } from './ui/button'
// import { Input } from './ui/input'
import { Label } from './ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { Slider } from './ui/slider'
import { Download, Eraser, ZoomIn, ZoomOut, RotateCcw, RotateCw } from 'lucide-react'
import Konva from 'konva'
import '../styles/mobile-optimization.css'

interface MaskEditorProps {
  imageFile: File
  isOpen: boolean
  onClose: () => void
  onSave: (maskedImageFile: File) => void
}

// interface Point {
//   x: number
//   y: number
// }

interface DrawingLine {
  points: number[]
  brushSize: number
  mode: 'draw' | 'erase'
}

export function MaskEditor({ imageFile, isOpen, onClose, onSave }: MaskEditorProps) {
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [lines, setLines] = useState<DrawingLine[]>([])
  const [, setIsDrawing] = useState(false)
  const [brushSize, setBrushSize] = useState(40)
  const [mode, setMode] = useState<'erase'>('erase')
  const [scale, setScale] = useState(1)
  const [stagePos, setStagePos] = useState({ x: 0, y: 0 })
  const [stageDimensions, setStageDimensions] = useState({ width: 1000, height: 700 })
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 })
  const [lastTouchDistance, setLastTouchDistance] = useState(0)
  const [isPinching, setIsPinching] = useState<false | 'image' | 'canvas'>(false)
  
  const stageRef = useRef<Konva.Stage>(null)
  const isDrawingRef = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // 加载图片
  useEffect(() => {
    if (!imageFile) return

    const img = new window.Image()
    img.onload = () => {
      setImage(img)
      setImageDimensions({ width: img.width, height: img.height })
      
      // 计算合适的缩放比例和舞台尺寸 - 移动端优化
      const isMobile = window.innerWidth <= 768
      
      if (isMobile) {
        // 移动端：使用更灵活的尺寸计算
        const viewportWidth = window.innerWidth * 0.95
        const viewportHeight = window.innerHeight * 0.55 // 减少高度为按钮留出更多空间
        
        const scaleX = viewportWidth / img.width
        const scaleY = viewportHeight / img.height
        const initialScale = Math.min(scaleX, scaleY, 1)
        
        const scaledWidth = img.width * initialScale
        const scaledHeight = img.height * initialScale
        
        setScale(initialScale)
        setStageDimensions({
          width: viewportWidth,
          height: viewportHeight
        })
        
        // 居中图片
        setStagePos({
          x: (viewportWidth - scaledWidth) / 2,
          y: (viewportHeight - scaledHeight) / 2
        })
      } else {
        // 桌面端：保持原有逻辑
        const maxHeight = 700
        const maxWidth = 1000
        
        const scaleY = maxHeight / img.height
        const scaleX = maxWidth / img.width
        const initialScale = Math.min(scaleY, scaleX, 1)
        
        const scaledWidth = img.width * initialScale
        const scaledHeight = img.height * initialScale
        
        setScale(initialScale)
        setStageDimensions({
          width: Math.max(scaledWidth, 400),
          height: Math.max(scaledHeight, 300)
        })
        
        // 居中图片
        const stageWidth = Math.max(scaledWidth, 400)
        const stageHeight = Math.max(scaledHeight, 300)
        
        setStagePos({
          x: (stageWidth - scaledWidth) / 2,
          y: (stageHeight - scaledHeight) / 2
        })
      }
    }
    img.src = URL.createObjectURL(imageFile)

    return () => {
      URL.revokeObjectURL(img.src)
    }
  }, [imageFile])

  // 计算两点间距离（用于双指缩放）
  const getDistance = (touch1: Touch, touch2: Touch) => {
    return Math.sqrt(
      Math.pow(touch2.clientX - touch1.clientX, 2) + 
      Math.pow(touch2.clientY - touch1.clientY, 2)
    )
  }

  // 动态计算画布尺寸 - 根据图片缩放自动调整
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current && image) {
        const container = containerRef.current
        const isMobile = window.innerWidth <= 768
        
        // 计算缩放后的图片尺寸
        const scaledWidth = imageDimensions.width * scale
        const scaledHeight = imageDimensions.height * scale
        
        if (isMobile) {
          const viewportWidth = window.innerWidth * 0.95
          const viewportHeight = window.innerHeight * 0.55
          
          // 动态调整画布尺寸，确保能容纳缩放后的图片，同时保留一定边距
          const minCanvasWidth = Math.max(scaledWidth + 100, viewportWidth * 0.8)
          const minCanvasHeight = Math.max(scaledHeight + 100, viewportHeight * 0.8)
          
          const newWidth = Math.min(minCanvasWidth, viewportWidth * 1.5)
          const newHeight = Math.min(minCanvasHeight, viewportHeight * 1.5)
          
          setStageDimensions(prev => {
            if (prev.width !== newWidth || prev.height !== newHeight) {
              return { width: newWidth, height: newHeight }
            }
            return prev
          })
          
          // 重新计算图像位置以保持居中
          setStagePos({
            x: (newWidth - scaledWidth) / 2,
            y: (newHeight - scaledHeight) / 2
          })
        } else {
          const containerWidth = container.clientWidth - 40
          const containerHeight = container.clientHeight - 40
          
          // 桌面端也支持动态调整
          const minCanvasWidth = Math.max(scaledWidth + 200, 600)
          const minCanvasHeight = Math.max(scaledHeight + 200, 400)
          
          const newWidth = Math.min(minCanvasWidth, containerWidth * 1.2)
          const newHeight = Math.min(minCanvasHeight, containerHeight * 1.2)
          
          setStageDimensions(prev => {
            if (prev.width !== newWidth || prev.height !== newHeight) {
              return { width: newWidth, height: newHeight }
            }
            return prev
          })
          
          // 重新计算图像位置以保持居中
          setStagePos({
            x: (newWidth - scaledWidth) / 2,
            y: (newHeight - scaledHeight) / 2
          })
        }
      }
    }
    
    updateDimensions()
    window.addEventListener('resize', updateDimensions)
    return () => window.removeEventListener('resize', updateDimensions)
  }, [isOpen, image, scale, imageDimensions])

  const handleMouseDown = (_e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!stageRef.current) return
    
    isDrawingRef.current = true
    setIsDrawing(true)
    
    const pos = stageRef.current.getPointerPosition()
    if (!pos) return
    
    // 转换为图片坐标
    const imageX = (pos.x - stagePos.x) / scale
    const imageY = (pos.y - stagePos.y) / scale
    
    setLines([...lines, { points: [imageX, imageY], brushSize, mode }])
  }

  const handleMouseMove = (_e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isDrawingRef.current || !stageRef.current) return
    
    const stage = stageRef.current
    const point = stage.getPointerPosition()
    if (!point) return
    
    // 转换为图片坐标
    const imageX = (point.x - stagePos.x) / scale
    const imageY = (point.y - stagePos.y) / scale
    
    const lastLine = lines[lines.length - 1]
    if (lastLine) {
      lastLine.points = lastLine.points.concat([imageX, imageY])
      setLines([...lines.slice(0, -1), lastLine])
    }
  }

  const handleMouseUp = () => {
    isDrawingRef.current = false
    setIsDrawing(false)
  }

  // 检测触摸点是否在图片上
  const isTouchOnImage = (touch: Touch) => {
    if (!stageRef.current) return false
    
    const rect = stageRef.current.container().getBoundingClientRect()
    const pos = {
      x: touch.clientX - rect.left,
      y: touch.clientY - rect.top
    }
    
    // 计算缩放后的图片边界
    const scaledWidth = imageDimensions.width * scale
    const scaledHeight = imageDimensions.height * scale
    const imageLeft = stagePos.x
    const imageTop = stagePos.y
    const imageRight = imageLeft + scaledWidth
    const imageBottom = imageTop + scaledHeight
    
    return pos.x >= imageLeft && pos.x <= imageRight && pos.y >= imageTop && pos.y <= imageBottom
  }

  // 触摸事件处理
  const handleTouchStart = (e: Konva.KonvaEventObject<TouchEvent>) => {
    e.evt.preventDefault()
    if (!stageRef.current) return
    
    const touches = e.evt.touches
    
    if (touches.length === 2) {
      // 双指缩放开始 - 立即阻止绘制
      isDrawingRef.current = false
      setIsDrawing(false)
      
      const distance = getDistance(touches[0], touches[1])
      setLastTouchDistance(distance)
      
      // 检测双指中心点是否在图片上
      const centerX = (touches[0].clientX + touches[1].clientX) / 2
      const centerY = (touches[0].clientY + touches[1].clientY) / 2
      const centerTouch = { clientX: centerX, clientY: centerY } as Touch
      
      // 存储缩放目标类型
      const isOnImage = isTouchOnImage(centerTouch)
      setIsPinching(isOnImage ? 'image' : 'canvas')
      
      return
    }
    
    if (touches.length === 1 && !isPinching && !isDrawingRef.current) {
      // 单指绘制 - 确保只有一个手指且不在缩放状态
      isDrawingRef.current = true
      setIsDrawing(true)
      
      const touch = touches[0]
      const rect = stageRef.current.container().getBoundingClientRect()
      const pos = {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top
      }
      
      const imageX = (pos.x - stagePos.x) / scale
      const imageY = (pos.y - stagePos.y) / scale
      
      setLines([...lines, { points: [imageX, imageY], brushSize, mode }])
    }
  }

  const handleTouchMove = (e: Konva.KonvaEventObject<TouchEvent>) => {
    e.evt.preventDefault()
    if (!stageRef.current) return
    
    const touches = e.evt.touches
    
    if (touches.length === 2 && isPinching) {
      // 双指缩放
      const distance = getDistance(touches[0], touches[1])
      if (lastTouchDistance > 0) {
        const scaleChange = distance / lastTouchDistance
        
        if (isPinching === 'image') {
          // 缩放图片
          const newScale = Math.min(Math.max(scale * scaleChange, 0.1), 5)
          setScale(newScale)
        } else if (isPinching === 'canvas') {
          // 缩放编辑区域（画布）
          const currentWidth = stageDimensions.width
          const currentHeight = stageDimensions.height
          const newWidth = Math.min(Math.max(currentWidth * scaleChange, 300), window.innerWidth * 2)
          const newHeight = Math.min(Math.max(currentHeight * scaleChange, 200), window.innerHeight * 2)
          
          setStageDimensions({
            width: newWidth,
            height: newHeight
          })
          
          // 重新计算图像位置以保持居中
          const scaledWidth = imageDimensions.width * scale
          const scaledHeight = imageDimensions.height * scale
          setStagePos({
            x: (newWidth - scaledWidth) / 2,
            y: (newHeight - scaledHeight) / 2
          })
        }
      }
      setLastTouchDistance(distance)
      return
    }
    
    // 多指触摸时立即停止绘制
    if (touches.length > 1) {
      isDrawingRef.current = false
      setIsDrawing(false)
      return
    }
    
    if (touches.length === 1 && isDrawingRef.current && !isPinching) {
      // 单指绘制 - 严格确保只有一个手指且不在缩放状态
      const touch = touches[0]
      const rect = stageRef.current.container().getBoundingClientRect()
      const pos = {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top
      }
      
      const imageX = (pos.x - stagePos.x) / scale
      const imageY = (pos.y - stagePos.y) / scale
      
      const lastLine = lines[lines.length - 1]
      if (lastLine) {
        lastLine.points = lastLine.points.concat([imageX, imageY])
        setLines([...lines.slice(0, -1), lastLine])
      }
    }
  }

  const handleTouchEnd = (e: Konva.KonvaEventObject<TouchEvent>) => {
    e.evt.preventDefault()
    
    if (e.evt.touches.length === 0) {
      // 所有手指离开
      setIsPinching(false)
      setLastTouchDistance(0)
      isDrawingRef.current = false
      setIsDrawing(false)
    } else if (e.evt.touches.length === 1 && isPinching) {
      // 从双指变为单指，重置缩放状态并停止绘制
      setIsPinching(false)
      setLastTouchDistance(0)
      isDrawingRef.current = false
      setIsDrawing(false)
    } else if (e.evt.touches.length > 1) {
      // 多指触摸时确保停止绘制
      isDrawingRef.current = false
      setIsDrawing(false)
    }
  }

  const handleZoomIn = () => {
    setScale(prev => Math.min(prev * 1.2, 5))
  }

  const handleZoomOut = () => {
    setScale(prev => Math.max(prev / 1.2, 0.1))
  }

  const handleUndo = () => {
    setLines(prev => prev.slice(0, -1))
  }

  const handleClear = () => {
    setLines([])
  }

  const handleInvert = () => {
    // 反选功能：将所有绘制模式切换
    setLines(prev => prev.map(line => ({
      ...line,
      mode: line.mode === 'draw' ? 'erase' : 'draw'
    })))
  }

  const handleSave = async () => {
    if (!image || !stageRef.current) return

    try {
      // 创建蒙版canvas
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      canvas.width = image.width
      canvas.height = image.height

      // 先绘制原图作为背景
      ctx.drawImage(image, 0, 0)

      // 绘制遮罩区域（使用destination-out创建透明区域）
      lines.forEach(line => {
        if (line.points.length < 4) return

        ctx.lineWidth = line.brushSize * 2
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'

        // 重绘模式：创建透明区域（ComfyUI识别的遮罩区域）
        ctx.globalCompositeOperation = 'destination-out'
        ctx.strokeStyle = 'rgba(0, 0, 0, 1)'

        ctx.beginPath()
        ctx.moveTo(line.points[0], line.points[1])
        
        for (let i = 2; i < line.points.length; i += 2) {
          ctx.lineTo(line.points[i], line.points[i + 1])
        }
        
        ctx.stroke()
      })

      // 转换为PNG格式的Blob（保留透明度）
      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], `mask_${imageFile.name.replace(/\.[^/.]+$/, '.png')}`, {
            type: 'image/png'
          })
          onSave(file)
        }
      }, 'image/png')

    } catch (error) {
      console.error('保存蒙版图片失败:', error)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-full max-w-6xl md:max-w-6xl max-h-[90vh] overflow-hidden mask-editor-dialog">
        <DialogHeader className="mask-editor-header">
          <DialogTitle>蒙版编辑器</DialogTitle>
        </DialogHeader>
        
        <div className="flex flex-col space-y-4 mask-editor-content">
          {/* 工具栏 */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between p-2 md:p-4 bg-muted rounded-lg space-y-2 md:space-y-0 mask-editor-toolbar">
            <div className="flex flex-wrap items-center gap-2 md:space-x-4 mask-editor-toolbar-row">
              {/* 重绘模式 */}
              <div className="flex items-center space-x-2">
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => setMode('erase')}
                  className="touch-target"
                >
                  <Eraser className="h-4 w-4 mr-1" />
                  重绘
                </Button>
              </div>

              {/* 笔刷大小 */}
              <div className="flex items-center space-x-2 min-w-0 brush-size-control">
                <Label htmlFor="brush-size" className="text-sm whitespace-nowrap">笔刷:</Label>
                <div className="flex-1 min-w-[80px] max-w-[120px]">
                  <Slider
                  id="brush-size"
                  min={20}
                  max={100}
                  step={5}
                  value={[brushSize]}
                  onValueChange={(value) => setBrushSize(value[0])}
                />
                </div>
                <span className="text-sm w-8 text-center">{brushSize}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:space-x-2 mask-editor-toolbar-row">
              {/* 缩放控制 */}
              <div className="zoom-control">
                <Button variant="outline" size="sm" onClick={handleZoomOut} className="touch-target">
                  <ZoomOut className="h-4 w-4" />
                </Button>
                <span className="text-sm w-16 text-center">{Math.round(scale * 100)}%</span>
                <Button variant="outline" size="sm" onClick={handleZoomIn} className="touch-target">
                  <ZoomIn className="h-4 w-4" />
                </Button>
              </div>

              {/* 操作按钮 */}
              <Button variant="outline" size="sm" onClick={handleUndo} disabled={lines.length === 0} className="touch-target">
                <RotateCcw className="h-4 w-4 mr-1" />
                撤销
              </Button>
              <Button variant="outline" size="sm" onClick={handleInvert} disabled={lines.length === 0} className="touch-target">
                <RotateCw className="h-4 w-4 mr-1" />
                反选
              </Button>
              <Button variant="outline" size="sm" onClick={handleClear} disabled={lines.length === 0} className="touch-target">
                清除
              </Button>
              
              {/* 保存和取消按钮 */}
              <div className="flex items-center gap-2 mask-editor-actions">
                <Button variant="outline" size="sm" onClick={onClose} className="touch-target">
                  取消
                </Button>
                <Button size="sm" onClick={handleSave} disabled={!image} className="touch-target">
                  <Download className="h-4 w-4 mr-1" />
                  保存
                </Button>
              </div>
            </div>
          </div>

          {/* 画布区域 */}
          <div 
            ref={containerRef}
            className="flex justify-center items-start rounded-lg mask-editor-canvas-container"
            style={{ minHeight: '60vh', padding: '1rem', background: 'transparent' }}
          >
            {image && (
              <div className="mask-editor-stage">
                <Stage
                  ref={stageRef}
                  width={stageDimensions.width}
                  height={stageDimensions.height}
                  onMouseDown={handleMouseDown}
                  onMousemove={handleMouseMove}
                  onMouseup={handleMouseUp}
                  onTouchStart={handleTouchStart}
                  onTouchMove={handleTouchMove}
                  onTouchEnd={handleTouchEnd}
                  className="border border-gray-300 mask-editor-canvas pinch-zoom-canvas"
                  style={{ background: 'transparent' }}
                >
                <Layer>
                  {/* 背景图片 */}
                  <KonvaImage
                    image={image}
                    x={stagePos.x}
                    y={stagePos.y}
                    scaleX={scale}
                    scaleY={scale}
                  />
                  
                  {/* 绘制的线条 */}
                  {lines.map((line, i) => (
                    <Line
                      key={i}
                      points={line.points.map((point, index) => {
                        if (index % 2 === 0) {
                          // x坐标
                          return point * scale + stagePos.x
                        } else {
                          // y坐标
                          return point * scale + stagePos.y
                        }
                      })}
                      stroke='rgba(255, 0, 0, 0.8)'
                      strokeWidth={line.brushSize * scale * 2}
                      tension={0.5}
                      lineCap="round"
                      lineJoin="round"
                      globalCompositeOperation='destination-out'
                    />
                  ))}
                </Layer>
              </Stage>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}