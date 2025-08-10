import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight, Download, Settings, Zap, AlertCircle, CheckCircle } from 'lucide-react'
import { Button } from './ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Textarea } from './ui/textarea'
import { Badge } from './ui/badge'
import { useToast } from './ui/use-toast'
import { getApiUrl } from '../config/api'

interface EditableField {
  fieldName: string
  fieldType: string
  currentValue: any
  options?: string[]
}

interface ConnectedField {
  fieldName: string
  connectedTo: string
  outputIndex: number
}

interface WorkflowNode {
  nodeId: string
  nodeType: string
  title: string
  editableFields: EditableField[]
  connectedFields: ConnectedField[]
  totalFields: number
}

interface StepByStepEditorProps {
  workflowId: string
  apiKey: string
  baseUrl: string
  onSave?: (modifiedWorkflow: any) => void
}

export function StepByStepEditor({ workflowId, apiKey, baseUrl, onSave }: StepByStepEditorProps) {
  const [nodes, setNodes] = useState<WorkflowNode[]>([])
  const [currentStep, setCurrentStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [originalWorkflow, setOriginalWorkflow] = useState<any>(null)
  const [modifiedValues, setModifiedValues] = useState<Record<string, Record<string, any>>>({})
  const [fetchError, setFetchError] = useState<string | null>(null)
  
  const { toast } = useToast()

  useEffect(() => {
    if (workflowId && apiKey && baseUrl) {
      fetchWorkflowData()
    }
  }, [workflowId, apiKey, baseUrl])

  const fetchWorkflowData = async () => {
    setLoading(true)
    setFetchError(null)
    
    try {
      // 获取工作流JSON
      const fetchResponse = await fetch(getApiUrl('/v1/workflows/fetch-json'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          workflow_id: workflowId,
          api_key: apiKey,
          base_url: baseUrl
        })
      })

      if (!fetchResponse.ok) {
        const errorData = await fetchResponse.json()
        throw new Error(errorData.error || `获取工作流失败: ${fetchResponse.status}`)
      }

      const workflowData = await fetchResponse.json()
      setOriginalWorkflow(workflowData)

      // 解析工作流节点
      const parseResponse = await fetch(getApiUrl('/v1/workflows/parse-nodes'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(workflowData)
      })

      if (!parseResponse.ok) {
        const errorData = await parseResponse.json()
        throw new Error(errorData.error || `解析工作流失败: ${parseResponse.status}`)
      }

      const parseResult = await parseResponse.json()
      
      if (parseResult.success && parseResult.nodes) {
        setNodes(parseResult.nodes)
        
        // 初始化修改值
        const initialValues: Record<string, Record<string, any>> = {}
        parseResult.nodes.forEach((node: WorkflowNode) => {
          initialValues[node.nodeId] = {}
          node.editableFields.forEach(field => {
            initialValues[node.nodeId][field.fieldName] = field.currentValue
          })
        })
        setModifiedValues(initialValues)
        
        toast({
          title: "工作流加载成功",
          description: `成功解析 ${parseResult.nodes.length} 个节点`
        })
      } else {
        throw new Error(parseResult.error || '解析工作流节点失败')
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误'
      setFetchError(errorMessage)
      toast({
        title: "加载失败",
        description: errorMessage,
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  const handleFieldChange = (nodeId: string, fieldName: string, value: any) => {
    setModifiedValues(prev => ({
      ...prev,
      [nodeId]: {
        ...prev[nodeId],
        [fieldName]: value
      }
    }))
  }

  const renderFieldInput = (node: WorkflowNode, field: EditableField) => {
    const value = modifiedValues[node.nodeId]?.[field.fieldName] ?? field.currentValue
    
    switch (field.fieldType) {
      case 'number':
        return (
          <Input
            type="number"
            value={value || ''}
            onChange={(e) => handleFieldChange(node.nodeId, field.fieldName, parseFloat(e.target.value) || 0)}
            className="w-full"
          />
        )
      
      case 'text':
        return (
          <Input
            type="text"
            value={value || ''}
            onChange={(e) => handleFieldChange(node.nodeId, field.fieldName, e.target.value)}
            className="w-full"
          />
        )
      
      case 'boolean':
        return (
          <Select 
            value={value ? 'true' : 'false'} 
            onValueChange={(val) => handleFieldChange(node.nodeId, field.fieldName, val === 'true')}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="true">是</SelectItem>
              <SelectItem value="false">否</SelectItem>
            </SelectContent>
          </Select>
        )
      
      case 'select':
        return (
          <Select 
            value={value || ''} 
            onValueChange={(val) => handleFieldChange(node.nodeId, field.fieldName, val)}
          >
            <SelectTrigger>
              <SelectValue placeholder="请选择" />
            </SelectTrigger>
            <SelectContent>
              {field.options?.map(option => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      
      default:
        return (
          <Textarea
            value={value || ''}
            onChange={(e) => handleFieldChange(node.nodeId, field.fieldName, e.target.value)}
            className="w-full"
            rows={3}
          />
        )
    }
  }

  const generateModifiedWorkflow = () => {
    if (!originalWorkflow) return null
    
    // 深拷贝原始工作流
    const modified = JSON.parse(JSON.stringify(originalWorkflow))
    
    // 应用修改
    Object.entries(modifiedValues).forEach(([nodeId, nodeChanges]) => {
      if (modified[nodeId] && modified[nodeId].inputs) {
        Object.entries(nodeChanges).forEach(([fieldName, value]) => {
          if (modified[nodeId].inputs[fieldName] !== undefined) {
            modified[nodeId].inputs[fieldName] = value
          }
        })
      }
    })
    
    return modified
  }

  const handleSave = () => {
    const modifiedWorkflow = generateModifiedWorkflow()
    if (modifiedWorkflow && onSave) {
      onSave(modifiedWorkflow)
      toast({
        title: "保存成功",
        description: "工作流修改已保存"
      })
    }
  }

  const handleExport = () => {
    const modifiedWorkflow = generateModifiedWorkflow()
    if (modifiedWorkflow) {
      const blob = new Blob([JSON.stringify(modifiedWorkflow, null, 2)], {
        type: 'application/json'
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `workflow_${workflowId}_modified.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      
      toast({
        title: "导出成功",
        description: "修改后的工作流已下载"
      })
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center">
            <Zap className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground">正在加载工作流数据...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (fetchError) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center">
            <AlertCircle className="h-8 w-8 mx-auto mb-4 text-destructive" />
            <p className="text-destructive font-medium mb-2">加载失败</p>
            <p className="text-muted-foreground text-sm mb-4">{fetchError}</p>
            <Button onClick={fetchWorkflowData} variant="outline">
              重试
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (nodes.length === 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center">
            <Settings className="h-8 w-8 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">未找到可编辑的节点</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const currentNode = nodes[currentStep]
  const hasEditableFields = currentNode?.editableFields.length > 0

  return (
    <div className="space-y-6">
      {/* 步骤导航 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                分步骤编辑工作流
              </CardTitle>
              <CardDescription>
                步骤 {currentStep + 1} / {nodes.length} - 编辑节点参数
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSave} variant="outline" size="sm">
                <CheckCircle className="h-4 w-4 mr-2" />
                保存修改
              </Button>
              <Button onClick={handleExport} variant="outline" size="sm">
                <Download className="h-4 w-4 mr-2" />
                导出JSON
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
              disabled={currentStep === 0}
            >
              <ChevronLeft className="h-4 w-4 mr-2" />
              上一步
            </Button>
            
            <div className="flex items-center gap-2">
              {nodes.map((_, index) => (
                <div
                  key={index}
                  className={`w-3 h-3 rounded-full ${
                    index === currentStep
                      ? 'bg-primary'
                      : index < currentStep
                      ? 'bg-green-500'
                      : 'bg-muted'
                  }`}
                />
              ))}
            </div>
            
            <Button
              variant="outline"
              onClick={() => setCurrentStep(Math.min(nodes.length - 1, currentStep + 1))}
              disabled={currentStep === nodes.length - 1}
            >
              下一步
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 当前节点编辑 */}
      {currentNode && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  节点 {currentNode.nodeId}: {currentNode.title}
                  <Badge variant="secondary">{currentNode.nodeType}</Badge>
                </CardTitle>
                <CardDescription>
                  {hasEditableFields 
                    ? `${currentNode.editableFields.length} 个可编辑字段`
                    : '此节点没有可编辑的字段'
                  }
                  {currentNode.connectedFields.length > 0 && 
                    `, ${currentNode.connectedFields.length} 个连接字段`
                  }
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {hasEditableFields ? (
              currentNode.editableFields.map((field, index) => (
                <div key={index} className="space-y-2">
                  <Label htmlFor={`${currentNode.nodeId}-${field.fieldName}`}>
                    {field.fieldName}
                    <Badge variant="outline" className="ml-2 text-xs">
                      {field.fieldType}
                    </Badge>
                  </Label>
                  {renderFieldInput(currentNode, field)}
                  {field.currentValue !== undefined && (
                    <p className="text-xs text-muted-foreground">
                      原始值: {String(field.currentValue)}
                    </p>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Settings className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>此节点没有可编辑的参数</p>
              </div>
            )}
            
            {/* 显示连接字段信息 */}
            {currentNode.connectedFields.length > 0 && (
              <div className="mt-6 pt-4 border-t">
                <h4 className="text-sm font-medium mb-2">连接字段 (只读)</h4>
                <div className="space-y-2">
                  {currentNode.connectedFields.map((field, index) => (
                    <div key={index} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{field.fieldName}</span>
                      <Badge variant="outline">
                        连接到节点 {field.connectedTo}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}