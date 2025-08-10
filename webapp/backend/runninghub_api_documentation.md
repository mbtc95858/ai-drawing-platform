# RunningHub API 完整文档汇总

## 平台简介

RunningHub 是一个AI工作流执行平台，提供API接口用于执行ComfyUI工作流。平台支持多种API类型和计费方式。

## 官方网站和资源

### 主要网站
- **官网**: https://www.runninghub.cn/
- **API接入方案**: https://pre-cn.runninghub.cn/call-api
- **工作流页面**: https://www.runninghub.cn/workflows
- **AI应用**: https://www.runninghub.cn/apps
- **模型库**: https://www.runninghub.cn/models

### GitHub资源
- **Coze SDK**: https://github.com/HM-RunningHub/RH_CozeSDK
- **ComfyUI插件**: https://github.com/HM-RunningHub/ComfyUI_RH_APICall

### 第三方文档
- **RunComfy节点文档**: https://runcomfy.com/node/runninghub-workflow-executor

## API类型和权益对比

根据 https://pre-cn.runninghub.cn/call-api 页面信息：

### API类型
1. **消费级API**
2. **企业级API** 
3. **三方API**

### 计费方式
- 按使用量计费
- 不同API类型有不同的权益和限制

### 功能特性
- 控制台API文档
- Coze SDK支持
- ComfyUI插件支持
- 多任务运行状态查询

## nodeInfoList 详解

`nodeInfoList` 是RunningHub API中用于指定工作流节点参数的关键字段：

### 字段结构
```json
{
  "nodeId": "节点ID",
  "fieldName": "字段名称", 
  "fieldValue": "字段值"
}
```

### 使用示例
```json
[
  {
    "nodeId": "102",
    "fieldName": "image",
    "fieldValue": "api/9bd6723871e27208fb55579161fda2655edfd94f91cb5a6138dd6f0c8b2f752b.webp"
  }
]
```

## API接口详情

### 1. 创建任务接口

**端点**: `/task/openapi/create`

**方法**: POST

**请求参数**:
```json
{
  "apiKey": "您的API密钥",
  "workflowId": "工作流ID", 
  "nodeInfoList": [
    {
      "nodeId": "节点ID",
      "fieldName": "字段名",
      "fieldValue": "字段值"
    }
  ]
}
```

**响应格式**: 
- 可能的字段名: `task_id`, `taskId`, `id`
- 可能嵌套在 `data` 对象中

### 2. 查询任务状态接口

**端点**: `/api/v1/task/{task_id}/status`

**方法**: GET

**响应字段**:
- `status`: 任务状态 (pending, running, completed, failed)
- `progress`: 进度百分比
- `error`: 错误信息（如果失败）

### 3. 获取任务输出接口

**端点**: `/api/v1/task/{task_id}/result`

**方法**: GET

**响应结构**:
```json
{
  "outputs": {
    "节点ID": {
      "字段名": ["输出数据"]
    }
  }
}
```

## RunningHub Workflow Executor 节点参数

根据 https://runcomfy.com/node/runninghub-workflow-executor 文档：

### 输入参数
- **api_key** (STRING): RunningHub API密钥，用于身份验证
- **workflow_id** (STRING): 要执行的工作流ID
- **node_info_list** (STRING): JSON格式的节点信息列表
- **task_id** (STRING): 可选的任务ID，用于查询现有任务

### 输出参数
- **file_urls** (STRING): 生成的文件URL列表
- **task_id** (STRING): 任务唯一标识符
- **taskStatus** (STRING): 任务执行状态

## 支持的功能特性

### 1. 工作流执行
- 支持ComfyUI工作流
- 异步任务处理
- 实时状态查询

### 2. 文件处理
- 图片上传和处理
- 多种文件格式支持
- URL形式的结果返回

### 3. 任务管理
- 任务状态跟踪
- 进度监控
- 错误处理

## 第三方集成

### 1. ComfyUI插件
- 仓库: https://github.com/HM-RunningHub/ComfyUI_RH_APICall
- 功能: 在本地ComfyUI环境中调用RunningHub工作流
- 节点: `RunningHubInit`, `RH Settings`, `RunningHub Workflow Executor`

### 2. Coze SDK
- 仓库: https://github.com/HM-RunningHub/RH_CozeSDK
- 功能: RunningHub API的封装库

## 错误码和故障排除

### 常见错误
1. **"No task_id returned from RunningHub"**
   - 原因: API响应格式不匹配
   - 解决: 检查响应中的实际字段名

2. **认证失败**
   - 原因: API密钥无效或过期
   - 解决: 检查API密钥配置

3. **工作流执行失败**
   - 原因: 节点参数错误或工作流配置问题
   - 解决: 检查nodeInfoList格式和工作流配置

## 缓存机制

### 文件缓存
- 上传的文件会被缓存
- 支持重复使用已上传的文件
- 通过文件路径引用缓存文件

## 使用注意事项

### 1. API密钥管理
- 妥善保管API密钥
- 定期更新密钥
- 避免在客户端暴露密钥

### 2. 请求频率限制
- 遵守API调用频率限制
- 实现适当的重试机制
- 监控API使用量

### 3. 错误处理
- 实现完善的错误处理逻辑
- 记录详细的错误日志
- 提供用户友好的错误提示

### 4. 性能优化
- 合理设置超时时间
- 使用异步处理长时间任务
- 实现进度反馈机制

## 开发建议

### 1. 调试技巧
- 启用详细日志记录
- 打印API请求和响应
- 使用调试工具监控网络请求

### 2. 最佳实践
- 实现重试机制
- 添加请求超时设置
- 使用连接池优化性能
- 实现优雅的错误降级

---

*本文档汇总了从多个官方和第三方来源收集的RunningHub API信息，包括官网、GitHub仓库、技术文档等。如有更新，请参考官方最新文档。*