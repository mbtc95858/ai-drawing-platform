import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Badge } from './ui/badge'
import { useAppStore } from '@/store/useAppStore'
import { Backend } from '@/store/useAppStore'
import { Server, Plus, Trash2, TestTube, CheckCircle, XCircle } from 'lucide-react'
import { useToast } from './ui/use-toast'

interface SettingsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SettingsModal({ open, onOpenChange }: SettingsModalProps) {
  const { backends, addBackend, removeBackend, updateBackend } = useAppStore()
  const { toast } = useToast()
  
  const [newBackend, setNewBackend] = useState({
    name: '',
    type: 'comfyui' as 'comfyui' | 'runninghub',
    url: '',
    apiKey: ''
  })
  
  const [testingBackend, setTestingBackend] = useState<string | null>(null)

  const handleAddBackend = () => {
    if (!newBackend.name || !newBackend.url) {
      toast({
        title: "请填写完整信息",
        description: "后端名称和URL是必填项",
        variant: "destructive"
      })
      return
    }

    const backend: Backend = {
      id: `backend_${Date.now()}`,
      name: newBackend.name,
      type: newBackend.type,
      url: newBackend.url,
      apiKey: newBackend.apiKey || undefined,
      status: 'offline'
    }

    addBackend(backend)
    setNewBackend({ name: '', type: 'comfyui', url: '', apiKey: '' })
    
    toast({
      title: "后端已添加",
      description: `${backend.name} 已成功添加到后端列表`
    })
  }

  const handleRemoveBackend = (backendId: string) => {
    const backend = backends.find(b => b.id === backendId)
    if (backend && confirm(`确定要删除后端 "${backend.name}" 吗？`)) {
      removeBackend(backendId)
      toast({
        title: "后端已删除",
        description: `${backend.name} 已从后端列表中移除`
      })
    }
  }

  const handleTestBackend = async (backend: Backend) => {
    setTestingBackend(backend.id)
    
    try {
      // 模拟测试连接
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      // 随机成功或失败（实际应用中应该真正测试连接）
      const isSuccess = Math.random() > 0.3
      
      if (isSuccess) {
        updateBackend(backend.id, { status: 'online' })
        toast({
          title: "连接成功",
          description: `${backend.name} 连接正常`
        })
      } else {
        updateBackend(backend.id, { status: 'offline' })
        toast({
          title: "连接失败",
          description: `无法连接到 ${backend.name}`,
          variant: "destructive"
        })
      }
    } catch (error) {
      updateBackend(backend.id, { status: 'offline' })
      toast({
        title: "测试失败",
        description: `测试 ${backend.name} 时发生错误`,
        variant: "destructive"
      })
    } finally {
      setTestingBackend(null)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
        return 'text-green-600'
      case 'offline':
        return 'text-red-600'
      case 'busy':
        return 'text-yellow-600'
      default:
        return 'text-gray-600'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'online':
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case 'offline':
        return <XCircle className="h-4 w-4 text-red-600" />
      default:
        return <Server className="h-4 w-4 text-gray-600" />
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>设置</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Backend Management */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Server className="h-5 w-5" />
              计算后端管理
            </h3>
            
            {/* Add New Backend */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">添加新后端</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="backend-name">后端名称</Label>
                    <Input
                      id="backend-name"
                      value={newBackend.name}
                      onChange={(e) => setNewBackend(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="例如: 本地ComfyUI"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="backend-type">后端类型</Label>
                    <Select 
                      value={newBackend.type} 
                      onValueChange={(value: 'comfyui' | 'runninghub') => 
                        setNewBackend(prev => ({ ...prev, type: value }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="comfyui">ComfyUI</SelectItem>
                        <SelectItem value="runninghub">RunningHub</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="backend-url">服务器地址</Label>
                    <Input
                      id="backend-url"
                      value={newBackend.url}
                      onChange={(e) => setNewBackend(prev => ({ ...prev, url: e.target.value }))}
                      placeholder="http://localhost:8188"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="backend-apikey">API密钥 (可选)</Label>
                    <Input
                      id="backend-apikey"
                      type="password"
                      value={newBackend.apiKey}
                      onChange={(e) => setNewBackend(prev => ({ ...prev, apiKey: e.target.value }))}
                      placeholder="留空如果不需要"
                    />
                  </div>
                </div>
                
                <Button onClick={handleAddBackend} className="w-full">
                  <Plus className="h-4 w-4 mr-2" />
                  添加后端
                </Button>
              </CardContent>
            </Card>
            
            {/* Existing Backends */}
            <div className="space-y-3">
              <h4 className="font-medium">已配置的后端</h4>
              
              {backends.length === 0 ? (
                <Card>
                  <CardContent className="flex items-center justify-center py-8">
                    <div className="text-center text-muted-foreground">
                      <Server className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>暂无配置的后端</p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  {backends.map((backend) => (
                    <Card key={backend.id}>
                      <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{backend.name}</span>
                              <Badge variant={backend.type === 'comfyui' ? 'default' : 'secondary'}>
                                {backend.type === 'comfyui' ? 'ComfyUI' : 'RunningHub'}
                              </Badge>
                              <div className="flex items-center gap-1">
                                {getStatusIcon(backend.status)}
                                <span className={`text-sm ${getStatusColor(backend.status)}`}>
                                  {backend.status === 'online' ? '在线' : backend.status === 'offline' ? '离线' : '忙碌'}
                                </span>
                              </div>
                            </div>
                            <p className="text-sm text-muted-foreground">{backend.url}</p>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleTestBackend(backend)}
                              disabled={testingBackend === backend.id}
                            >
                              <TestTube className="h-3 w-3 mr-1" />
                              {testingBackend === backend.id ? '测试中...' : '测试连接'}
                            </Button>
                            
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRemoveBackend(backend.id)}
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
              )}
            </div>
          </div>
          
          {/* Other Settings */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">其他设置</h3>
            
            <Card>
              <CardHeader>
                <CardTitle className="text-base">应用设置</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">自动保存生成的图片</p>
                    <p className="text-sm text-muted-foreground">将生成的图片自动保存到本地存储</p>
                  </div>
                  <Button variant="outline" size="sm">
                    已启用
                  </Button>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">显示生成进度</p>
                    <p className="text-sm text-muted-foreground">在生成过程中显示详细进度信息</p>
                  </div>
                  <Button variant="outline" size="sm">
                    已启用
                  </Button>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">清除缓存</p>
                    <p className="text-sm text-muted-foreground">清除应用缓存和临时文件</p>
                  </div>
                  <Button variant="outline" size="sm">
                    清除
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}