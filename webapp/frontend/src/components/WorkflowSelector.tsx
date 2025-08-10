import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { useAppStore } from '@/store/useAppStore'
import { Workflow } from '../types/workflow'
import { Zap, FileText } from 'lucide-react'

export function WorkflowSelector() {
  const { workflows, selectedWorkflow, selectWorkflow } = useAppStore()

  const comfyWorkflows = workflows.filter(w => w.category === 'comfyui')
  const difyWorkflows = workflows.filter(w => w.category === 'dify')

  const handleSelectWorkflow = (workflow: Workflow) => {
    selectWorkflow(workflow.id === selectedWorkflow?.id ? null : workflow)
  }

  const WorkflowCard = ({ workflow }: { workflow: Workflow }) => (
    <Card 
      className={`cursor-pointer transition-all hover:shadow-md ${
        selectedWorkflow?.id === workflow.id 
          ? 'ring-2 ring-primary bg-primary/5' 
          : 'hover:bg-accent/50'
      }`}
      onClick={() => handleSelectWorkflow(workflow)}
    >
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{workflow.name}</CardTitle>
          <Badge variant={workflow.category === 'comfyui' ? 'default' : 'secondary'}>
            {workflow.category === 'comfyui' ? 'ComfyUI' : 'Dify'}
          </Badge>
        </div>
        <CardDescription className="text-sm">
          {workflow.description}
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex items-center text-xs text-muted-foreground">
          <FileText className="h-3 w-3 mr-1" />
          {workflow.fields.length} 个参数
        </div>
      </CardContent>
    </Card>
  )

  if (workflows.length === 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="text-center text-muted-foreground">
            <Zap className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>暂无可用工作流</p>
            <p className="text-xs mt-1">请检查后端配置</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* ComfyUI Workflows */}
      {comfyWorkflows.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">ComfyUI 工作流</h3>
            <Badge variant="outline" className="text-xs">
              {comfyWorkflows.length}
            </Badge>
          </div>
          <div className="space-y-2">
            {comfyWorkflows.map((workflow) => (
              <WorkflowCard key={workflow.id} workflow={workflow} />
            ))}
          </div>
        </div>
      )}

      {/* Dify Workflows */}
      {difyWorkflows.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">Dify 工作流</h3>
            <Badge variant="outline" className="text-xs">
              {difyWorkflows.length}
            </Badge>
          </div>
          <div className="space-y-2">
            {difyWorkflows.map((workflow) => (
              <WorkflowCard key={workflow.id} workflow={workflow} />
            ))}
          </div>
        </div>
      )}

      {/* Selected Workflow Info */}
      {selectedWorkflow && (
        <Card className="bg-primary/5 border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-primary">已选择工作流</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium">{selectedWorkflow.name}</span>
                <Badge variant={selectedWorkflow.category === 'comfyui' ? 'default' : 'secondary'}>
                  {selectedWorkflow.category === 'comfyui' ? 'ComfyUI' : 'Dify'}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {selectedWorkflow.description}
              </p>
              <div className="flex items-center text-xs text-muted-foreground">
                <FileText className="h-3 w-3 mr-1" />
                需要配置 {selectedWorkflow.fields.length} 个参数
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}