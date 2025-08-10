// import React from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { useAppStore } from '@/store/useAppStore'
import { Backend } from '@/store/useAppStore'
import { Server, Wifi, WifiOff, Plus } from 'lucide-react'

export function BackendSelector() {
  const { backends, selectedBackend, selectBackend } = useAppStore()

  const handleSelectBackend = (backend: Backend) => {
    selectBackend(backend.id === selectedBackend?.id ? null : backend)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
        return 'bg-green-500'
      case 'offline':
        return 'bg-red-500'
      case 'busy':
        return 'bg-yellow-500'
      default:
        return 'bg-gray-500'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'online':
        return <Wifi className="h-3 w-3" />
      case 'offline':
        return <WifiOff className="h-3 w-3" />
      default:
        return <Server className="h-3 w-3" />
    }
  }

  const BackendCard = ({ backend }: { backend: Backend }) => (
    <Card 
      className={`cursor-pointer transition-all hover:shadow-md ${
        selectedBackend?.id === backend.id 
          ? 'ring-2 ring-primary bg-primary/5' 
          : 'hover:bg-accent/50'
      }`}
      onClick={() => handleSelectBackend(backend)}
    >
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{backend.name}</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant={backend.type === 'comfyui' ? 'default' : 'secondary'}>
              {backend.type === 'comfyui' ? 'ComfyUI' : 'RunningHub'}
            </Badge>
            <div className="flex items-center gap-1">
              <div className={`w-2 h-2 rounded-full ${getStatusColor(backend.status)}`} />
              {getStatusIcon(backend.status)}
            </div>
          </div>
        </div>
        <CardDescription className="text-sm">
          {backend.url}
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>状态: {backend.status === 'online' ? '在线' : backend.status === 'offline' ? '离线' : '忙碌'}</span>
          {backend.status === 'online' && (
            <span className="text-green-600">可用</span>
          )}
        </div>
      </CardContent>
    </Card>
  )

  if (backends.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-8">
          <div className="text-center text-muted-foreground">
            <Server className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>暂无配置的后端</p>
            <p className="text-xs mt-1">请在设置中添加计算后端</p>
          </div>
          <Button variant="outline" size="sm" className="mt-4">
            <Plus className="h-4 w-4 mr-2" />
            添加后端
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Backend List */}
      <div className="space-y-2">
        {backends.map((backend) => (
          <BackendCard key={backend.id} backend={backend} />
        ))}
      </div>

      {/* Selected Backend Info */}
      {selectedBackend && (
        <Card className="bg-primary/5 border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-primary">已选择后端</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium">{selectedBackend.name}</span>
                <div className="flex items-center gap-2">
                  <Badge variant={selectedBackend.type === 'comfyui' ? 'default' : 'secondary'}>
                    {selectedBackend.type === 'comfyui' ? 'ComfyUI' : 'RunningHub'}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <div className={`w-2 h-2 rounded-full ${getStatusColor(selectedBackend.status)}`} />
                    {getStatusIcon(selectedBackend.status)}
                  </div>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                {selectedBackend.url}
              </p>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  状态: {selectedBackend.status === 'online' ? '在线' : selectedBackend.status === 'offline' ? '离线' : '忙碌'}
                </span>
                {selectedBackend.status === 'online' && (
                  <span className="text-green-600 font-medium">✓ 可用</span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add Backend Button */}
      <Button variant="outline" className="w-full">
        <Plus className="h-4 w-4 mr-2" />
        添加新后端
      </Button>
    </div>
  )
}