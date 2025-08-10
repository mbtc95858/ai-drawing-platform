import { useState, useEffect } from 'react'
import { Upload, X, Image as ImageIcon, Edit, Heart } from 'lucide-react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Card, CardContent } from './ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { MaskEditor } from './MaskEditor'
import { CollectionFileSelector } from './CollectionFileSelector'

import { WorkflowField, Workflow } from '../types/workflow'

interface DynamicInputPanelProps {
  workflow: Workflow
  values: Record<string, any>
  onChange: (values: Record<string, any>) => void
}

export function DynamicInputPanel({ workflow, values, onChange }: DynamicInputPanelProps) {
  const [uploadedFiles, setUploadedFiles] = useState<Record<string, File[]>>({})
  const [previewUrls, setPreviewUrls] = useState<Record<string, string[]>>({})
  const [maskEditorOpen, setMaskEditorOpen] = useState(false)
  const [editingImage, setEditingImage] = useState<{ file: File; fieldKey: string; index: number } | null>(null)
  const [collectionSelectorOpen, setCollectionSelectorOpen] = useState(false)
  const [currentFileField, setCurrentFileField] = useState<WorkflowField | null>(null)

  useEffect(() => {
    // 清理预览URL
    return () => {
      Object.values(previewUrls).flat().forEach(url => {
        URL.revokeObjectURL(url)
      })
    }
  }, [])

  const handleInputChange = (key: string, value: any) => {
    onChange({
      ...values,
      [key]: value
    })
  }

  const handleFileUpload = (key: string, files: FileList | null) => {
    if (!files) return

    const fileArray = Array.from(files)
    setUploadedFiles(prev => ({
      ...prev,
      [key]: fileArray
    }))

    // 创建预览URL（支持图片和视频）
    const urls = fileArray
      .filter(file => file.type.startsWith('image/') || file.type.startsWith('video/'))
      .map(file => URL.createObjectURL(file))
    setPreviewUrls(prev => {
      // 清理旧的URL
      if (prev[key]) {
        prev[key].forEach(url => URL.revokeObjectURL(url))
      }
      return {
        ...prev,
        [key]: urls
      }
    })

    // 更新输入值
    handleInputChange(key, fileArray)
  }

  const handleCollectionFileSelect = (files: File[]) => {
    if (!currentFileField) return

    const key = currentFileField.key
    setUploadedFiles(prev => ({
      ...prev,
      [key]: files
    }))

    // 创建预览URL
    const urls = files
      .filter(file => file.type.startsWith('image/') || file.type.startsWith('video/'))
      .map(file => URL.createObjectURL(file))
    setPreviewUrls(prev => {
      // 清理旧的URL
      if (prev[key]) {
        prev[key].forEach(url => url && URL.revokeObjectURL(url))
      }
      return {
        ...prev,
        [key]: urls
      }
    })

    // 更新输入值
    handleInputChange(key, files)
    setCollectionSelectorOpen(false)
    setCurrentFileField(null)
  }

  const openCollectionSelector = (field: WorkflowField) => {
    setCurrentFileField(field)
    setCollectionSelectorOpen(true)
  }

  const removeFile = (key: string, index: number) => {
    const currentFiles = uploadedFiles[key] || []
    const currentUrls = previewUrls[key] || []
    
    // 清理URL
    if (currentUrls[index]) {
      URL.revokeObjectURL(currentUrls[index])
    }
    
    const newFiles = currentFiles.filter((_, i) => i !== index)
    const newUrls = currentUrls.filter((_, i) => i !== index)
    
    setUploadedFiles(prev => ({
      ...prev,
      [key]: newFiles
    }))
    
    setPreviewUrls(prev => ({
      ...prev,
      [key]: newUrls
    }))
    
    handleInputChange(key, newFiles)
  }

  const handleEditMask = (file: File, fieldKey: string, index: number) => {
    setEditingImage({ file, fieldKey, index })
    setMaskEditorOpen(true)
  }

  const handleMaskSave = (maskedFile: File) => {
    if (!editingImage) return

    const { fieldKey, index } = editingImage
    
    // 查找对应的mask字段
    const maskField = workflow.fields.find(field => 
      field.type === 'mask' && field.depends_on === fieldKey
    )
    
    if (maskField) {
      // 将蒙版图片分配给mask字段
      const maskFiles = [maskedFile]
      const maskUrl = URL.createObjectURL(maskedFile)
      
      setUploadedFiles(prev => ({
        ...prev,
        [maskField.key]: maskFiles
      }))
      
      setPreviewUrls(prev => {
        // 清理旧的mask URL
        if (prev[maskField.key]) {
          prev[maskField.key].forEach(url => url && URL.revokeObjectURL(url))
        }
        return {
          ...prev,
          [maskField.key]: [maskUrl]
        }
      })
      
      handleInputChange(maskField.key, maskFiles)
    } else {
      // 如果没有找到对应的mask字段，则替换原图（保持原有逻辑）
      const currentFiles = uploadedFiles[fieldKey] || []
      const currentUrls = previewUrls[fieldKey] || []

      // 清理旧的URL
      if (currentUrls[index]) {
        URL.revokeObjectURL(currentUrls[index])
      }

      // 创建新的预览URL
      const newUrl = URL.createObjectURL(maskedFile)
      
      // 更新文件和URL
      const newFiles = [...currentFiles]
      const newUrls = [...currentUrls]
      newFiles[index] = maskedFile
      newUrls[index] = newUrl

      setUploadedFiles(prev => ({
        ...prev,
        [fieldKey]: newFiles
      }))

      setPreviewUrls(prev => ({
        ...prev,
        [fieldKey]: newUrls
      }))

      handleInputChange(fieldKey, newFiles)
    }
    
    setMaskEditorOpen(false)
    setEditingImage(null)
  }

  const handleMaskCancel = () => {
    setMaskEditorOpen(false)
    setEditingImage(null)
  }

  const renderField = (field: WorkflowField) => {
    const value = values[field.key] || field.default || ''
    
    switch (field.type) {
      case 'text':
        return (
          <Input
            value={value}
            onChange={(e) => handleInputChange(field.key, e.target.value)}
            placeholder={field.placeholder || `输入${field.label || field.key}`}
          />
        )
      
      case 'textarea':
        return (
          <Textarea
            value={value}
            onChange={(e) => handleInputChange(field.key, e.target.value)}
            placeholder={field.placeholder || `输入${field.label || field.key}`}
            rows={4}
          />
        )
      
      case 'number':
        return (
          <Input
            type="number"
            value={value}
            onChange={(e) => handleInputChange(field.key, parseFloat(e.target.value) || 0)}
            placeholder={field.placeholder || `输入${field.label || field.key}`}
            min={field.min}
            max={field.max}
            step={field.step || 1}
          />
        )
      
      case 'select':
        return (
          <Select value={value} onValueChange={(val) => handleInputChange(field.key, val)}>
            <SelectTrigger>
              <SelectValue placeholder={`选择${field.label || field.key}`} />
            </SelectTrigger>
            <SelectContent>
              {field.options?.map((option) => (
                <SelectItem key={typeof option === 'string' ? option : option.value} value={typeof option === 'string' ? option : option.value}>
                  {typeof option === 'string' ? option : option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      
      case 'file':
        const files = uploadedFiles[field.key] || []
        const urls = previewUrls[field.key] || []
        
        return (
          <div className="space-y-3">
            <Tabs defaultValue="local" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="local">
                  <Upload className="h-4 w-4 mr-2" />
                  本地上传
                </TabsTrigger>
                <TabsTrigger value="collection">
                  <Heart className="h-4 w-4 mr-2" />
                  收藏夹选择
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="local" className="space-y-3">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const input = document.createElement('input')
                      input.type = 'file'
                      // 支持图片和视频文件
                      const defaultAccept = 'image/*,video/*'
                      input.accept = field.accept?.join(',') || defaultAccept
                      input.multiple = field.multiple || false
                      input.onchange = (e) => {
                        const target = e.target as HTMLInputElement
                        handleFileUpload(field.key, target.files)
                      }
                      input.click()
                    }}
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    选择文件
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    {field.accept ? `支持: ${field.accept.join(', ')}` : '支持图片和视频文件'}
                  </span>
                </div>
              </TabsContent>
              
              <TabsContent value="collection" className="space-y-3">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openCollectionSelector(field)}
                  >
                    <Heart className="h-4 w-4 mr-2" />
                    从收藏夹选择
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    从收藏的文件中选择，支持按分类筛选
                  </span>
                </div>
              </TabsContent>
            </Tabs>
            
            {files.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {files.map((file, index) => (
                  <div key={index} className="relative group">
                    <div className="aspect-[3/4] rounded-lg border bg-gray-100 overflow-hidden flex items-center justify-center">
                      {urls[index] && file.type.startsWith('image/') ? (
                        <img
                          src={urls[index]}
                          alt={file.name}
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : urls[index] && file.type.startsWith('video/') ? (
                        <video
                          src={urls[index]}
                          className="max-w-full max-h-full object-contain"
                          controls
                          muted
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ImageIcon className="h-8 w-8 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                    
                    {/* 编辑蒙版按钮 - 仅对图片显示 */}
                    {file.type.startsWith('image/') && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className="absolute top-2 left-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => handleEditMask(file, field.key, index)}
                        title="编辑蒙版"
                      >
                        <Edit className="h-3 w-3" />
                      </Button>
                    )}
                    
                    {/* 删除按钮 */}
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute -top-2 -right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => removeFile(field.key, index)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                    <p className="text-xs text-center mt-1 truncate">{file.name}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      
      case 'mask':
        const maskFiles = uploadedFiles[field.key] || []
        const maskUrls = previewUrls[field.key] || []
        
        return (
          <div className="space-y-3">
            {maskFiles.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {maskFiles.map((file, index) => (
                  <div key={index} className="relative group">
                    <div className="aspect-square rounded-lg border bg-muted overflow-hidden">
                      {maskUrls[index] && file.type.startsWith('image/') ? (
                        <img
                          src={maskUrls[index]}
                          alt={`蒙版 ${file.name}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ImageIcon className="h-8 w-8 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                    
                    {/* 删除按钮 */}
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute -top-2 -right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => removeFile(field.key, index)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                    <p className="text-xs text-center mt-1 truncate">{file.name}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg">
                <ImageIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p className="text-sm">蒙版将通过编辑参考图片自动生成</p>
                {field.depends_on && (
                  <p className="text-xs mt-1">请先上传 {field.depends_on} 字段的图片并编辑蒙版</p>
                )}
              </div>
            )}
          </div>
        )
      
      default:
        return (
          <Input
            value={value}
            onChange={(e) => handleInputChange(field.key, e.target.value)}
            placeholder={field.placeholder || `输入${field.label || field.key}`}
          />
        )
    }
  }

  return (
    <>
      <Card>
        <CardContent className="space-y-4 pt-6">
          {workflow.fields.map((field) => (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={field.key}>
                {field.label || field.key}
                {field.required && <span className="text-destructive ml-1">*</span>}
              </Label>
              {field.description && (
                <p className="text-sm text-muted-foreground">{field.description}</p>
              )}
              {renderField(field)}
            </div>
          ))}
        </CardContent>
      </Card>
      
      {/* 蒙版编辑器 */}
      {editingImage && (
        <MaskEditor
          imageFile={editingImage.file}
          isOpen={maskEditorOpen}
          onClose={handleMaskCancel}
          onSave={handleMaskSave}
        />
      )}
      
      {/* 收藏文件选择器 */}
      <CollectionFileSelector
        isOpen={collectionSelectorOpen}
        onClose={() => {
          setCollectionSelectorOpen(false)
          setCurrentFileField(null)
        }}
        onSelect={handleCollectionFileSelect}
        multiple={currentFileField?.multiple || false}
        accept={currentFileField?.accept || ['image/*', 'video/*']}
      />
    </>
  )
}