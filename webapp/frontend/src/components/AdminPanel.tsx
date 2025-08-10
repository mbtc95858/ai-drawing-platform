import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Badge } from './ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Trash2, Plus, Save, ArrowLeft, Copy, Settings, Database, Download } from 'lucide-react';
import { toast } from './ui/use-toast';
import { getApiUrl } from '../config/api';

interface WorkflowField {
  name: string;
  type: string;
  label: string;
  required: boolean;
  default_value?: any;
  options?: string[];
  description?: string;
  node_id?: string;
  field_name?: string;
}

interface Workflow {
  id: string;
  name: string;
  description?: string;
  fields: WorkflowField[];
  workflow_id?: string;
  api_key?: string;
  base_url?: string;
  output_node_id?: string;
  output_field_name?: string;
  created_at?: string;
  updated_at?: string;
}

interface AdminPanelProps {
  onWorkflowsChange: () => void;
  onBack: () => void;
}

const AdminPanel: React.FC<AdminPanelProps> = ({ onWorkflowsChange, onBack }) => {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showCopyDialog, setShowCopyDialog] = useState(false);
  
  // Step-based editing states
  const [currentStep, setCurrentStep] = useState(1); // 1: Basic Info & API Config, 2: Field Configuration
  const [workflowNodes, setWorkflowNodes] = useState<any[]>([]);
  const [fetchingWorkflowJson, setFetchingWorkflowJson] = useState(false);

  // Form state for workflow editing
  const [workflowForm, setWorkflowForm] = useState<Partial<Workflow>>({
    name: '',
    description: '',
    workflow_id: '',
    api_key: '',
    base_url: 'https://api.runninghub.cn',
    output_node_id: '',
    output_field_name: 'images',
    fields: []
  });

  // Load workflows on component mount
  useEffect(() => {
    loadWorkflows();
  }, []);

  const loadWorkflows = async () => {
    try {
      const response = await fetch(getApiUrl('/v1/workflows'));
      if (response.ok) {
        const data = await response.json();
        setWorkflows(data.workflows || []);
      }
    } catch (error) {
      console.error('Failed to load workflows:', error);
      toast({
        title: "错误",
        description: "加载工作流失败",
        variant: "destructive"
      });
    }
  };

  const handleCreateWorkflow = () => {
    setIsCreating(true);
    setIsEditing(true);
    setSelectedWorkflow(null);
    setCurrentStep(1);
    setWorkflowNodes([]);
    setWorkflowForm({
      name: '',
      description: '',
      workflow_id: '',
      api_key: '',
      base_url: 'https://api.runninghub.cn',
      output_node_id: '',
      output_field_name: 'images',
      fields: []
    });
  };

  // Fetch workflow JSON from RunningHub API
  const fetchWorkflowJson = async () => {
    if (!workflowForm.workflow_id || !workflowForm.api_key) {
      toast({
        title: "错误",
        description: "请先填写工作流ID和API密钥",
        variant: "destructive"
      });
      return;
    }

    setFetchingWorkflowJson(true);
    try {
      const response = await fetch(getApiUrl('/v1/workflows/fetch-json'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          workflow_id: workflowForm.workflow_id,
          api_key: workflowForm.api_key,
          base_url: workflowForm.base_url || 'https://api.runninghub.cn'
        })
      });

      const result = await response.json();
      console.log('[DEBUG] fetch-json 返回结果:', result);
      console.log('[DEBUG] workflow_json 数据:', result.workflow_json);
      
      if (result.success && result.workflow_json) {
        // Parse the workflow JSON to extract nodes
        const parseResponse = await fetch(getApiUrl('/v1/workflows/parse-nodes'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(result.workflow_json)
        });
        
        const parseResult = await parseResponse.json();
        
        if (parseResult.success) {
          console.log('解析结果:', parseResult);
          console.log('节点数据:', parseResult.nodes);
          setWorkflowNodes(parseResult.nodes);
          toast({
            title: "成功",
            description: `成功获取工作流JSON，解析到 ${parseResult.total_nodes} 个节点`
          });
        } else {
          toast({
            title: "警告",
            description: "获取到工作流JSON但解析节点失败，您仍可以手动配置字段",
            variant: "destructive"
          });
        }
      } else {
        toast({
          title: "错误",
          description: result.error || "获取工作流JSON失败",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Error fetching workflow JSON:', error);
      toast({
        title: "错误",
        description: "获取工作流JSON时发生网络错误",
        variant: "destructive"
      });
    } finally {
      setFetchingWorkflowJson(false);
    }
  };

  // Move to next step
  const handleNextStep = () => {
    if (currentStep === 1) {
      if (!workflowForm.name || !workflowForm.workflow_id || !workflowForm.api_key) {
        toast({
          title: "错误",
          description: "请填写所有必填字段后再继续",
          variant: "destructive"
        });
        return;
      }
      
      // Auto-fetch workflow JSON when moving to step 2
      if (workflowNodes.length === 0) {
        fetchWorkflowJson();
      }
      
      setCurrentStep(2);
    }
  };

  // Move to previous step
  const handlePreviousStep = () => {
    if (currentStep === 2) {
      setCurrentStep(1);
    }
  };

  const handleSelectWorkflow = (workflow: Workflow) => {
    // 如果当前正在编辑且选择了不同的工作流，询问用户是否要放弃更改
    if (isEditing && selectedWorkflow && selectedWorkflow.id !== workflow.id) {
      const shouldSwitch = confirm('您有未保存的更改，确定要切换到其他工作流吗？');
      if (!shouldSwitch) {
        return;
      }
    }
    
    setSelectedWorkflow(workflow);
    setIsEditing(false);
    setIsCreating(false);
    setWorkflowForm({ ...workflow });
  };

  const handleEditWorkflow = async (workflow: Workflow) => {
    // 如果当前正在编辑且选择了不同的工作流，询问用户是否要放弃更改
    if (isEditing && selectedWorkflow && selectedWorkflow.id !== workflow.id) {
      const shouldSwitch = confirm('您有未保存的更改，确定要切换到其他工作流吗？');
      if (!shouldSwitch) {
        return;
      }
    }
    
    setSelectedWorkflow(workflow);
    setIsEditing(true);
    setIsCreating(false);
    setCurrentStep(1);
    setWorkflowNodes([]);
    setWorkflowForm({ ...workflow });
    
    // 如果工作流有完整的API配置，自动获取节点信息
    if (workflow.workflow_id && workflow.api_key) {
      try {
        setFetchingWorkflowJson(true);
        const response = await fetch(getApiUrl('/v1/workflows/fetch-json'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            workflow_id: workflow.workflow_id,
            api_key: workflow.api_key,
            base_url: workflow.base_url || 'https://api.runninghub.cn'
          })
        });

        const result = await response.json();
        console.log('[DEBUG] 编辑工作流-fetch-json 返回结果:', result);
        console.log('[DEBUG] 编辑工作流-workflow_json 数据:', result.workflow_json);
        
        if (result.success && result.workflow_json) {
          // Parse the workflow JSON to extract nodes
          const parseResponse = await fetch(getApiUrl('/v1/workflows/parse-nodes'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(result.workflow_json)
          });
          
          const parseResult = await parseResponse.json();
          
          if (parseResult.success) {
            console.log('编辑工作流-解析结果:', parseResult);
            console.log('编辑工作流-节点数据:', parseResult.nodes);
            setWorkflowNodes(parseResult.nodes);
            toast({
              title: "成功",
              description: `已自动加载工作流节点信息，解析到 ${parseResult.total_nodes} 个节点`
            });
          }
        }
      } catch (error) {
        console.error('Error auto-fetching workflow nodes:', error);
        // 不显示错误提示，因为这是自动操作
      } finally {
        setFetchingWorkflowJson(false);
      }
    }
  };

  const handleExportApiJson = async (workflow: Workflow) => {
    try {
      const response = await fetch(getApiUrl('/v1/workflows/fetch-json'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          workflow_id: workflow.workflow_id,
          api_key: workflow.api_key,
          base_url: workflow.base_url || 'https://api.runninghub.cn'
        }),
      });
      
      const result = await response.json();
      
      if (result.success) {
        const exportResponse = await fetch(getApiUrl('/v1/workflows/export-api-json'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(result.workflow_json),
        });
        
        const exportResult = await exportResponse.json();
        
        if (exportResult.success) {
          // 创建下载链接
          const blob = new Blob([exportResult.formatted_json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `api_workflow_${workflow.id}.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          
          toast({
            title: "导出成功",
            description: "API JSON文件已下载"
          });
        } else {
          toast({
            title: "导出失败",
            description: exportResult.error || "导出API JSON失败",
            variant: "destructive"
          });
        }
      } else {
        toast({
          title: "获取失败",
          description: result.error || "获取工作流JSON失败",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Error exporting API JSON:', error);
      toast({
        title: "导出错误",
        description: "导出API JSON时发生网络错误",
        variant: "destructive"
      });
    }
  };

  const handleUploadJson = async (file: File) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch(getApiUrl('/v1/workflows/upload-json'), {
        method: 'POST',
        body: formData,
      });
      
      const result = await response.json();
      
      if (result.success) {
        // 解析上传的工作流JSON
        const parseResponse = await fetch(getApiUrl('/v1/workflows/parse-nodes'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(result.workflow_json)
        });
        
        const parseResult = await parseResponse.json();
        
        if (parseResult.success) {
          setWorkflowNodes(parseResult.nodes);
          toast({
            title: "上传成功",
            description: `JSON文件上传成功，解析到 ${parseResult.total_nodes} 个节点`
          });
        } else {
          toast({
            title: "解析警告",
            description: "JSON文件上传成功但解析节点失败",
            variant: "destructive"
          });
        }
      } else {
        toast({
          title: "上传失败",
          description: result.error || "上传JSON文件失败",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Error uploading JSON:', error);
      toast({
        title: "上传错误",
        description: "上传JSON文件时发生网络错误",
        variant: "destructive"
      });
    }
  };

  const handleSaveWorkflow = async () => {
    if (!workflowForm.name || !workflowForm.workflow_id || !workflowForm.api_key) {
      toast({
        title: "错误",
        description: "请填写所有必填字段",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      const url = isCreating 
        ? getApiUrl('/v1/workflows')
        : getApiUrl(`/v1/workflows/${selectedWorkflow?.id}`);
      
      const method = isCreating ? 'POST' : 'PUT';
      
      const payload = {
        ...workflowForm,
        id: isCreating ? undefined : selectedWorkflow?.id
      };
      
      // 移除时间戳字段，让后端自动处理
      delete payload.created_at;
      delete payload.updated_at;

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        toast({
          title: "成功",
          description: isCreating ? "工作流创建成功" : "工作流更新成功"
        });
        setIsEditing(false);
        setIsCreating(false);
        setSelectedWorkflow(null);
        loadWorkflows();
        onWorkflowsChange(); // 通知父组件重新加载工作流列表
      } else {
        throw new Error('Failed to save workflow');
      }
    } catch (error) {
      console.error('Failed to save workflow:', error);
      toast({
        title: "错误",
        description: "保存工作流失败",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  // 简化的删除工作流函数
  const deleteWorkflow = async (workflowId: string) => {
    console.log('=== DELETE WORKFLOW START ===', workflowId);
    
    // 简单的确认对话框
    const confirmed = window.confirm('确定要删除这个工作流吗？');
    if (!confirmed) {
      console.log('=== DELETE CANCELLED ===');
      return;
    }
    
    console.log('=== DELETE CONFIRMED ===');
    
    try {
      console.log('=== SENDING DELETE REQUEST ===');
      const response = await fetch(getApiUrl(`/v1/workflows/${workflowId}`), {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      console.log('=== DELETE RESPONSE ===', response.status, response.ok);
      
      if (response.ok) {
        console.log('=== DELETE SUCCESS ===');
        // 显示成功消息
        toast({
          title: "删除成功",
          description: "工作流已成功删除"
        });
        
        // 重新加载工作流列表
        await loadWorkflows();
        onWorkflowsChange();
        
        // 如果删除的是当前选中的工作流，清除选中状态
        if (selectedWorkflow?.id === workflowId) {
          setSelectedWorkflow(null);
          setIsEditing(false);
          setIsCreating(false);
        }
      } else {
        console.log('=== DELETE FAILED ===', response.status);
        toast({
          title: "删除失败",
          description: `删除工作流失败 (状态码: ${response.status})`,
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('=== DELETE ERROR ===', error);
      toast({
        title: "删除错误",
        description: "删除工作流时发生网络错误",
        variant: "destructive"
      });
    }
  };

  const handleAddField = () => {
    const newField: WorkflowField = {
      name: '',
      type: 'text',
      label: '',
      required: true,
      node_id: '',
      field_name: ''
    };
    setWorkflowForm({
      ...workflowForm,
      fields: [...(workflowForm.fields || []), newField]
    });
  };

  const handleUpdateField = (index: number, field: Partial<WorkflowField>) => {
    const updatedFields = [...(workflowForm.fields || [])];
    updatedFields[index] = { ...updatedFields[index], ...field };
    setWorkflowForm({
      ...workflowForm,
      fields: updatedFields
    });
  };

  const handleRemoveField = (index: number) => {
    const updatedFields = [...(workflowForm.fields || [])];
    updatedFields.splice(index, 1);
    setWorkflowForm({
      ...workflowForm,
      fields: updatedFields
    });
  };

  const handleCopyWorkflow = async (workflow: Workflow) => {
    try {
      const copiedWorkflow = {
        ...workflow,
        name: `${workflow.name} (副本)`,
        id: undefined,
        created_at: undefined,
        updated_at: undefined
      };
      
      setIsCreating(true);
      setIsEditing(true);
      setSelectedWorkflow(null);
      setWorkflowForm(copiedWorkflow);
      
      toast({
        title: "成功",
        description: "工作流已复制，请修改名称后保存"
      });
    } catch (error) {
      console.error('Failed to copy workflow:', error);
      toast({
        title: "错误",
        description: "复制工作流失败",
        variant: "destructive"
      });
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setIsCreating(false);
    setSelectedWorkflow(null);
    setCurrentStep(1);
    setWorkflowNodes([]);
    setWorkflowForm({
      name: '',
      description: '',
      workflow_id: '',
      api_key: '',
      base_url: 'https://api.runninghub.cn',
      output_node_id: '',
      output_field_name: 'images',
      fields: []
    });
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            返回主页
          </Button>
          <h1 className="text-3xl font-bold">工作流管理</h1>
        </div>
        {!isEditing && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                创建工作流
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={handleCreateWorkflow}>
                <Plus className="w-4 h-4 mr-2" />
                创建新工作流
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setShowCopyDialog(true)}>
                <Copy className="w-4 h-4 mr-2" />
                复制已有工作流
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Workflow List */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>工作流列表</CardTitle>
              <CardDescription>管理您的AI绘画工作流</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {workflows.map((workflow) => (
                <div
                  key={workflow.id}
                  className={`p-3 border rounded-lg transition-colors ${
                    selectedWorkflow?.id === workflow.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div 
                      className="flex-1 cursor-pointer"
                      onClick={() => handleSelectWorkflow(workflow)}
                    >
                      <h3 className="font-medium">{workflow.name}</h3>
                      <p className="text-sm text-gray-500 truncate">
                        {workflow.description || '无描述'}
                      </p>
                      <div className="flex items-center space-x-2 mt-1">
                        <Badge variant="secondary" className="text-xs">
                          {workflow.fields?.length || 0} 个字段
                        </Badge>
                        {workflow.workflow_id && (
                          <Badge variant="outline" className="text-xs">
                            已配置
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditWorkflow(workflow)}
                      >
                        编辑
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopyWorkflow(workflow)}
                        title="复制工作流"
                      >
                        <Copy className="w-4 h-4" />
                      </Button>

                      <button
                        type="button"
                        className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-red-50 hover:text-red-600 h-9 w-9 p-0 cursor-pointer"
                        onClick={() => {
                          console.log('=== BUTTON CLICKED ===', workflow.id);
                          deleteWorkflow(workflow.id);
                        }}
                        title="删除工作流"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {workflows.length === 0 && (
                <p className="text-gray-500 text-center py-4">
                  暂无工作流，点击创建按钮开始
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Workflow Editor */}
        <div className="lg:col-span-2">
          {isEditing ? (
            <Card>
              <CardHeader>
                <CardTitle>
                  {isCreating ? '创建新工作流' : '编辑工作流'} - 步骤 {currentStep}/2
                </CardTitle>
                <CardDescription>
                  {currentStep === 1 ? '配置RunningHub工作流的基本信息和API设置' : '配置工作流的输入字段'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Step Navigation */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center space-x-4">
                    <div className={`flex items-center justify-center w-8 h-8 rounded-full ${
                      currentStep >= 1 ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-500'
                    }`}>
                      1
                    </div>
                    <div className={`h-0.5 w-16 ${
                      currentStep >= 2 ? 'bg-blue-500' : 'bg-gray-200'
                    }`}></div>
                    <div className={`flex items-center justify-center w-8 h-8 rounded-full ${
                      currentStep >= 2 ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-500'
                    }`}>
                      2
                    </div>
                  </div>
                  <div className="text-sm text-gray-500">
                    {currentStep === 1 ? '基本配置' : '字段配置'}
                  </div>
                </div>

                {currentStep === 1 && (
                <>
                {/* Basic Info */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">基本信息</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="name">工作流名称 *</Label>
                      <Input
                        id="name"
                        value={workflowForm.name || ''}
                        onChange={(e) => setWorkflowForm({ ...workflowForm, name: e.target.value })}
                        placeholder="输入工作流名称"
                      />
                    </div>
                    <div>
                      <Label htmlFor="workflow_id">RunningHub工作流ID *</Label>
                      <Input
                        id="workflow_id"
                        value={workflowForm.workflow_id || ''}
                        onChange={(e) => setWorkflowForm({ ...workflowForm, workflow_id: e.target.value })}
                        placeholder="输入RunningHub工作流ID"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="description">描述</Label>
                    <Textarea
                      id="description"
                      value={workflowForm.description || ''}
                      onChange={(e) => setWorkflowForm({ ...workflowForm, description: e.target.value })}
                      placeholder="输入工作流描述"
                      rows={3}
                    />
                  </div>
                </div>

                {/* API Configuration */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">API配置</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="api_key">API密钥 *</Label>
                      <Input
                        id="api_key"
                        type="password"
                        value={workflowForm.api_key || ''}
                        onChange={(e) => setWorkflowForm({ ...workflowForm, api_key: e.target.value })}
                        placeholder="输入RunningHub API密钥"
                      />
                    </div>
                    <div>
                      <Label htmlFor="base_url">API基础URL</Label>
                      <Input
                        id="base_url"
                        value={workflowForm.base_url || ''}
                        onChange={(e) => setWorkflowForm({ ...workflowForm, base_url: e.target.value })}
                        placeholder="https://api.runninghub.cn"
                      />
                    </div>
                  </div>
                  
                  {/* Fetch Workflow Nodes Button */}
                  <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg">
                    <div>
                      <h4 className="text-sm font-medium text-blue-800">获取工作流节点</h4>
                      <p className="text-xs text-blue-600 mt-1">
                        获取工作流JSON并解析节点信息，用于配置字段映射
                        {workflowNodes.length > 0 && (
                          <span className="ml-2 text-green-600">✓ 已解析到 {workflowNodes.length} 个节点</span>
                        )}
                      </p>
                    </div>
                    <div className="flex space-x-2">
                      <Button
                        variant="outline"
                        onClick={fetchWorkflowJson}
                        disabled={!workflowForm.workflow_id || !workflowForm.api_key || fetchingWorkflowJson}
                      >
                        {fetchingWorkflowJson ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                            获取中...
                          </>
                        ) : (
                          <>
                            <Database className="w-4 h-4 mr-2" />
                            获取节点
                          </>
                        )}
                      </Button>
                      <div className="flex space-x-2">
                        <div className="relative">
                          <input
                            type="file"
                            accept=".json"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleUploadJson(file);
                              }
                            }}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                          <Button variant="outline" size="sm">
                            <Plus className="w-4 h-4 mr-2" />
                            导入JSON
                          </Button>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (workflowForm.workflow_id && workflowForm.api_key) {
                              handleExportApiJson({
                                id: '',
                                name: workflowForm.name || '',
                                fields: workflowForm.fields || [],
                                workflow_id: workflowForm.workflow_id,
                                api_key: workflowForm.api_key,
                                base_url: workflowForm.base_url
                              });
                            }
                          }}
                          disabled={!workflowForm.workflow_id || !workflowForm.api_key}
                          title="导出API JSON"
                        >
                          <Download className="w-4 h-4 mr-2" />
                          导出JSON
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
                </>
                )}

                {currentStep === 2 && (
                <>
                {/* Output Fields Configuration */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">输出字段配置</h3>
                  <Card className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="output_node_id">输出节点ID *</Label>
                        <Input
                          id="output_node_id"
                          value={workflowForm.output_node_id || ''}
                          onChange={(e) => setWorkflowForm({ ...workflowForm, output_node_id: e.target.value })}
                          placeholder="输入输出节点ID"
                        />
                      </div>
                      <div>
                        <Label htmlFor="output_field_name">输出字段名 *</Label>
                        <Input
                          id="output_field_name"
                          value={workflowForm.output_field_name || ''}
                          onChange={(e) => setWorkflowForm({ ...workflowForm, output_field_name: e.target.value })}
                          placeholder="输出字段名，如：images"
                        />
                      </div>
                    </div>
                  </Card>
                </div>
                
                {/* Input Fields Configuration */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-medium">输入字段配置</h3>
                    <Button variant="outline" onClick={handleAddField}>
                      <Plus className="w-4 h-4 mr-2" />
                      添加字段
                    </Button>
                  </div>
                  
                  {workflowForm.fields?.map((field, index) => (
                    <Card key={index} className="p-4">
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="text-md font-medium">字段 #{index + 1}</h4>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRemoveField(index)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                      
                      <Tabs defaultValue="webapp" className="w-full">
                        <TabsList className="grid w-full grid-cols-2">
                          <TabsTrigger value="webapp" className="flex items-center gap-2">
                            <Settings className="w-4 h-4" />
                            WebApp显示配置
                          </TabsTrigger>
                          <TabsTrigger value="api" className="flex items-center gap-2">
                            <Database className="w-4 h-4" />
                            RunningHub API配置
                          </TabsTrigger>
                        </TabsList>
                        
                        <TabsContent value="webapp" className="space-y-4 mt-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <Label>字段名称 <span className="text-red-500">*</span></Label>
                              <Input
                                value={field.name}
                                onChange={(e) => handleUpdateField(index, { name: e.target.value })}
                                placeholder="用于前端表单的字段标识"
                              />
                              <p className="text-xs text-gray-500 mt-1">用于前端表单识别，建议使用英文</p>
                            </div>
                            <div>
                              <Label>显示标签 <span className="text-red-500">*</span></Label>
                              <Input
                                value={field.label}
                                onChange={(e) => handleUpdateField(index, { label: e.target.value })}
                                placeholder="用户看到的字段名称"
                              />
                              <p className="text-xs text-gray-500 mt-1">用户在界面上看到的字段名称</p>
                            </div>
                            <div>
                              <Label>字段类型 <span className="text-red-500">*</span></Label>
                              <Select
                                value={field.type}
                                onValueChange={(value) => handleUpdateField(index, { type: value })}
                              >
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="text">文本</SelectItem>
                                  <SelectItem value="number">数字</SelectItem>
                                  <SelectItem value="textarea">多行文本</SelectItem>
                                  <SelectItem value="select">下拉选择</SelectItem>
                                  <SelectItem value="file">文件上传（图片+视频）</SelectItem>
                                </SelectContent>
                              </Select>
                              <p className="text-xs text-gray-500 mt-1">决定前端显示的输入组件类型</p>
                            </div>
                            <div>
                              <Label>默认值</Label>
                              <Input
                                value={field.default_value || ''}
                                onChange={(e) => handleUpdateField(index, { default_value: e.target.value })}
                                placeholder="字段的默认值"
                              />
                              <p className="text-xs text-gray-500 mt-1">字段的初始值</p>
                            </div>
                          </div>
                          <div>
                            <Label>字段描述</Label>
                            <Input
                              value={field.description || ''}
                              onChange={(e) => handleUpdateField(index, { description: e.target.value })}
                              placeholder="向用户说明此字段的用途"
                            />
                            <p className="text-xs text-gray-500 mt-1">帮助用户理解字段用途的说明文字</p>
                          </div>
                          <div className="flex items-center space-x-4">
                            <label className="flex items-center space-x-2">
                              <input
                                type="checkbox"
                                checked={field.required}
                                onChange={(e) => handleUpdateField(index, { required: e.target.checked })}
                              />
                              <span className="text-sm">必填字段</span>
                            </label>
                            <p className="text-xs text-gray-500">勾选后用户必须填写此字段</p>
                          </div>
                        </TabsContent>
                        
                        <TabsContent value="api" className="space-y-4 mt-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <Label>节点ID <span className="text-red-500">*</span></Label>
                              <Select
                                value={field.node_id || ''}
                                onValueChange={(value) => {
                                  handleUpdateField(index, { node_id: value, field_name: '' });
                                }}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="选择节点ID" />
                                </SelectTrigger>
                                <SelectContent>
                                  {(() => {
                                    console.log('渲染节点ID下拉菜单，workflowNodes:', workflowNodes);
                                    return workflowNodes.map((node) => (
                                      <SelectItem key={node.nodeId} value={node.nodeId}>
                                        {node.nodeId} - {node.nodeType}
                                      </SelectItem>
                                    ));
                                  })()}
                                </SelectContent>
                              </Select>
                              <p className="text-xs text-gray-500 mt-1">对应RunningHub工作流中的具体节点</p>
                            </div>
                            <div>
                              <Label>字段名 <span className="text-red-500">*</span></Label>
                              <Select
                                value={field.field_name || ''}
                                onValueChange={(value) => handleUpdateField(index, { field_name: value })}
                                disabled={!field.node_id}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder={field.node_id ? "选择字段名" : "请先选择节点ID"} />
                                </SelectTrigger>
                                <SelectContent>
                                  {field.node_id && workflowNodes
                                    .find(node => node.nodeId === field.node_id)?.editableFields
                                    ?.map((fieldInfo: any) => (
                                      <SelectItem key={fieldInfo.fieldName} value={fieldInfo.fieldName}>
                                        {fieldInfo.fieldName} ({fieldInfo.fieldType})
                                      </SelectItem>
                                    ))
                                  }
                                </SelectContent>
                              </Select>
                              <p className="text-xs text-gray-500 mt-1">节点中接收参数的字段名，如：image、prompt等</p>
                            </div>
                          </div>
                          <div className="bg-blue-50 p-4 rounded-lg">
                            <h5 className="text-sm font-medium text-blue-800 mb-2">nodeInfoList映射说明</h5>
                            <div className="text-xs text-blue-700 space-y-1">
                              <p><strong>节点ID:</strong> 对应nodeInfoList中的nodeId字段</p>
                              <p><strong>字段名:</strong> 对应nodeInfoList中的fieldName字段</p>
                              <p><strong>字段值:</strong> 用户输入的内容将作为fieldValue发送给RunningHub</p>
                            </div>
                          </div>
                          <div className="bg-yellow-50 p-4 rounded-lg">
                            <h5 className="text-sm font-medium text-yellow-800 mb-2">常用配置参考</h5>
                            <div className="text-xs text-yellow-700 space-y-1">
                              <p><strong>图片上传:</strong> 通常使用LoadImage节点，字段名为"image"</p>
                              <p><strong>文本提示:</strong> 通常字段名为"prompt"或"text"</p>
                              <p><strong>数值参数:</strong> 如width、height、steps等</p>
                            </div>
                          </div>
                        </TabsContent>
                      </Tabs>
                    </Card>
                  ))}
                  
                  {(!workflowForm.fields || workflowForm.fields.length === 0) && (
                    <p className="text-gray-500 text-center py-4">
                      暂无字段，点击添加字段开始配置
                    </p>
                  )}
                </div>
                </>
                )}

                {/* Action Buttons */}
                <div className="flex justify-between pt-6 border-t">
                  <div className="flex space-x-2">
                    <Button variant="outline" onClick={handleCancel}>
                      取消
                    </Button>
                    {currentStep === 2 && (
                      <Button variant="outline" onClick={handlePreviousStep}>
                        上一步
                      </Button>
                    )}
                  </div>
                  <div className="flex space-x-2">
                    {currentStep === 1 ? (
                      <Button 
                        onClick={handleNextStep} 
                        disabled={!workflowForm.name || !workflowForm.workflow_id || !workflowForm.api_key || fetchingWorkflowJson}
                      >
                        {fetchingWorkflowJson ? '加载工作流中...' : '下一步'}
                      </Button>
                    ) : (
                      <Button onClick={handleSaveWorkflow} disabled={loading}>
                        <Save className="w-4 h-4 mr-2" />
                        {loading ? '保存中...' : '保存'}
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>工作流详情</CardTitle>
                <CardDescription>
                  {selectedWorkflow ? '查看工作流配置信息和分步骤编辑' : '选择一个工作流查看详情'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {selectedWorkflow ? (
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-medium mb-2">基本信息</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="font-medium">名称：</span>
                          <span>{selectedWorkflow.name}</span>
                        </div>
                        <div>
                          <span className="font-medium">工作流ID：</span>
                          <span>{selectedWorkflow.workflow_id || '未配置'}</span>
                        </div>
                        <div className="md:col-span-2">
                          <span className="font-medium">描述：</span>
                          <span>{selectedWorkflow.description || '无描述'}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="text-lg font-medium mb-2">输入字段</h3>
                      {selectedWorkflow.fields && selectedWorkflow.fields.length > 0 ? (
                        <div className="space-y-2">
                          {selectedWorkflow.fields.map((field, index) => (
                            <div key={index} className="p-3 border rounded-lg">
                              <div className="flex items-center justify-between">
                                <div>
                                  <span className="font-medium">{field.label || field.name}</span>
                                  <Badge variant="outline" className="ml-2 text-xs">
                                    {field.type}
                                  </Badge>
                                  {field.required && (
                                    <Badge variant="destructive" className="ml-1 text-xs">
                                      必填
                                    </Badge>
                                  )}
                                </div>
                              </div>
                              {field.description && (
                                <p className="text-sm text-gray-500 mt-1">{field.description}</p>
                              )}
                              {(field.node_id || field.field_name) && (
                                <div className="text-xs text-gray-400 mt-1">
                                  节点: {field.node_id} | 字段: {field.field_name}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-gray-500">暂无配置字段</p>
                      )}
                    </div>
                    
                    <div>
                      <h3 className="text-lg font-medium mb-2">输出字段</h3>
                      <div className="p-3 border rounded-lg">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="font-medium">输出节点ID：</span>
                            <span>{selectedWorkflow.output_node_id || '未配置'}</span>
                          </div>
                          <div>
                            <span className="font-medium">输出字段名：</span>
                            <span>{selectedWorkflow.output_field_name || '未配置'}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">
                    请从左侧列表选择一个工作流查看详情
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      
      {/* Copy Workflow Dialog */}
      <Dialog open={showCopyDialog} onOpenChange={setShowCopyDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>复制工作流</DialogTitle>
            <DialogDescription>
              选择要复制的工作流，将复制其配置、节点信息和参数设置
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {workflows.length > 0 ? (
              <div className="space-y-2">
                {workflows.map((workflow) => (
                  <div
                    key={workflow.id}
                    className="p-3 border rounded-lg hover:border-blue-500 cursor-pointer transition-colors"
                    onClick={() => {
                      handleCopyWorkflow(workflow);
                      setShowCopyDialog(false);
                    }}
                  >
                    <h4 className="font-medium">{workflow.name}</h4>
                    <p className="text-sm text-gray-500 truncate">
                      {workflow.description || '无描述'}
                    </p>
                    <div className="flex items-center space-x-2 mt-1">
                      <Badge variant="secondary" className="text-xs">
                        {workflow.fields?.length || 0} 个字段
                      </Badge>
                      {workflow.workflow_id && (
                        <Badge variant="outline" className="text-xs">
                          已配置
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-4">
                暂无可复制的工作流
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminPanel;