from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import json
import os
import uuid
import asyncio
from datetime import datetime
import aiofiles
import shutil
from pathlib import Path
import httpx
import time

# Import error handling system
from error_responses import (
    StandardErrors, 
    global_exception_handler, 
    http_exception_handler,
    raise_not_found,
    raise_validation_error,
    raise_external_api_error,
    raise_generation_error,
    raise_upload_error
)

# Import collections functionality
from collections_api import router as collections_router
from database import init_database

app = FastAPI(title="AI Drawing Web App API", version="1.0.0")

# Initialize database
try:
    init_database()
    print("数据库初始化成功")
except Exception as e:
    print(f"数据库初始化失败: {e}")

# Add global exception handlers
app.add_exception_handler(Exception, global_exception_handler)
app.add_exception_handler(HTTPException, http_exception_handler)

# Include collections router
app.include_router(collections_router)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for LAN access
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global storage
workflows: Dict[str, Any] = {}
tasks: Dict[str, Any] = {}  # Now supports multiple concurrent tasks
waiting_queue: List[str] = []  # Queue for waiting tasks
api_keys: Dict[str, str] = {"runninghub_api_key": ""}

# Configuration for concurrent workflows
MAX_CONCURRENT_WORKFLOWS = 5

# Data models
class WorkflowField(BaseModel):
    name: str
    type: str  # "text", "number", "file", "select", "image"
    label: str
    required: bool = True
    default_value: Optional[Any] = None
    options: Optional[List[str]] = None  # For select type
    description: Optional[str] = None
    node_id: Optional[str] = None  # Which node this field maps to
    field_name: Optional[str] = None  # Which field in the node

class Workflow(BaseModel):
    id: Optional[str] = None
    name: str
    description: Optional[str] = None
    fields: List[WorkflowField]
    workflow_id: Optional[str] = None  # RunningHub workflow ID
    api_key: Optional[str] = None  # RunningHub API key
    base_url: Optional[str] = "https://www.runninghub.cn"  # RunningHub base URL
    output_node_id: Optional[str] = None  # Output node ID for image results
    output_field_name: Optional[str] = "images"  # Output field name
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class GenerateRequest(BaseModel):
    runninghub_workflow_id: str
    api_key: str
    node_info_list: List[Dict[str, Any]]
    base_url: Optional[str] = "https://www.runninghub.cn"
    output_node_id: Optional[str] = None
    output_field_name: Optional[str] = "images"

class ApiKeyUpdate(BaseModel):
    api_key: str

# Load workflows from file
def load_workflows():
    workflows_file = Path("workflows.json")
    if workflows_file.exists():
        with open(workflows_file, 'r', encoding='utf-8') as f:
            data = json.load(f)
            for workflow_data in data:
                workflows[workflow_data['id']] = workflow_data

# Save workflows to file
def save_workflows():
    workflows_file = Path("workflows.json")
    with open(workflows_file, 'w', encoding='utf-8') as f:
        json.dump(list(workflows.values()), f, ensure_ascii=False, indent=2, default=str)

# Load API keys from file
def load_api_keys():
    api_keys_file = Path("api_keys.json")
    if api_keys_file.exists():
        with open(api_keys_file, 'r', encoding='utf-8') as f:
            data = json.load(f)
            api_keys.update(data)

# Save API keys to file
def save_api_keys():
    api_keys_file = Path("api_keys.json")
    with open(api_keys_file, 'w', encoding='utf-8') as f:
        json.dump(api_keys, f, ensure_ascii=False, indent=2)

# Initialize with sample data
def init_sample_data():
    # Sample workflows if none exist
    if not workflows:
        sample_workflow = {
            "id": "workflow-1",
            "name": "文本生成图像",
            "description": "根据文本描述生成图像",
            "fields": [
                {
                    "name": "prompt",
                    "type": "text",
                    "label": "图像描述",
                    "required": True,
                    "description": "描述你想要生成的图像",
                    "node_id": "text_input",
                    "variable_name": "text"
                },
                {
                    "name": "style",
                    "type": "select",
                    "label": "艺术风格",
                    "required": False,
                    "options": ["写实", "动漫", "油画", "水彩"],
                    "default_value": "写实",
                    "node_id": "style_node",
                    "variable_name": "style"
                }
            ],
            "created_at": datetime.now().isoformat(),
            "updated_at": datetime.now().isoformat()
        }
        workflows["workflow-1"] = sample_workflow
        
        # Add image upload workflow
        image_workflow = {
            "id": "workflow-2",
            "name": "图像风格转换",
            "description": "上传图像并转换风格",
            "fields": [
                {
                    "name": "image",
                    "type": "image",
                    "label": "上传图像",
                    "required": True,
                    "description": "上传需要转换风格的图像",
                    "node_id": "image_input",
                    "variable_name": "image"
                },
                {
                    "name": "target_style",
                    "type": "text",
                    "label": "目标风格",
                    "required": True,
                    "description": "描述想要转换的风格",
                    "node_id": "style_input",
                    "variable_name": "style"
                }
            ],
            "created_at": datetime.now().isoformat(),
            "updated_at": datetime.now().isoformat()
        }
        workflows["workflow-2"] = image_workflow
        save_workflows()

# Initialize data on startup
load_workflows()
load_api_keys()
init_sample_data()

# Mount static files
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")
app.mount("/outputs", StaticFiles(directory="outputs"), name="outputs")
app.mount("/collections", StaticFiles(directory="collections"), name="collections")

@app.get("/v1/workflows")
async def list_workflows():
    from fastapi.responses import JSONResponse
    import json
    
    print(f"Loaded workflows: {list(workflows.values())}")
    
    # Ensure proper UTF-8 encoding
    response_data = {"workflows": list(workflows.values())}
    
    return JSONResponse(
        content=response_data,
        headers={"Content-Type": "application/json; charset=utf-8"}
    )

@app.get("/v1/workflows/{workflow_id}")
async def get_workflow(workflow_id: str):
    if workflow_id not in workflows:
        raise_not_found("Workflow", workflow_id)
    return workflows[workflow_id]

@app.post("/v1/workflows")
async def create_workflow(workflow: Workflow):
    if not workflow.id:
        workflow.id = str(uuid.uuid4())
    if not workflow.created_at:
        workflow.created_at = datetime.now()
    if not workflow.updated_at:
        workflow.updated_at = datetime.now()
    workflows[workflow.id] = workflow.dict()
    save_workflows()
    return workflow

@app.put("/v1/workflows/{workflow_id}")
async def update_workflow(workflow_id: str, workflow: Workflow):
    if workflow_id not in workflows:
        raise_not_found("Workflow", workflow_id)
    workflow.id = workflow_id
    if not workflow.created_at and workflow_id in workflows:
        workflow.created_at = workflows[workflow_id].get('created_at', datetime.now())
    workflow.updated_at = datetime.now()
    workflows[workflow_id] = workflow.dict()
    save_workflows()
    return workflow

@app.delete("/v1/workflows/{workflow_id}")
async def delete_workflow(workflow_id: str):
    if workflow_id not in workflows:
        raise_not_found("Workflow", workflow_id)
    del workflows[workflow_id]
    save_workflows()
    return {"message": "Workflow deleted successfully"}

# Upload workflow API data
@app.post("/v1/workflows/{workflow_id}/upload-api")
async def upload_workflow_api(workflow_id: str, file: UploadFile = File(...)):
    """Upload workflow API JSON file"""
    if workflow_id not in workflows:
        raise_not_found("Workflow", workflow_id)
    
    try:
        content = await file.read()
        api_data = json.loads(content.decode('utf-8'))
        
        workflows[workflow_id]['api_data'] = api_data
        workflows[workflow_id]['updated_at'] = datetime.now().isoformat()
        save_workflows()
        
        return {"message": "Workflow API data uploaded successfully"}
    except json.JSONDecodeError:
        raise_validation_error("Invalid JSON file format")
    except Exception as e:
        raise_upload_failed(str(e))

# Fetch workflow JSON from RunningHub API
class FetchWorkflowRequest(BaseModel):
    workflow_id: str
    api_key: str
    base_url: Optional[str] = "https://www.runninghub.cn"

@app.post("/v1/workflows/fetch-json")
async def fetch_workflow_json(request: FetchWorkflowRequest):
    """Fetch workflow JSON from RunningHub API"""
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Use the correct RunningHub API endpoint according to documentation
            fetch_url = f"{request.base_url}/api/openapi/getJsonApiFormat"
            headers = {
                "Content-Type": "application/json",
                "Host": "www.runninghub.cn"
            }
            payload = {
                "apiKey": request.api_key,
                "workflowId": request.workflow_id
            }
            
            response = await client.post(fetch_url, json=payload, headers=headers)
            
            if response.status_code == 200:
                workflow_data = response.json()
                # Check if the response has the expected structure
                if workflow_data.get("code") == 0 and "data" in workflow_data:
                    return {
                        "success": True,
                        "workflow_json": workflow_data["data"],
                        "message": "Workflow JSON fetched successfully"
                    }
                else:
                    raise_external_api_error(f"API returned error: {workflow_data.get('msg', 'Unknown error')}")
            else:
                raise_external_api_error(f"Failed to fetch workflow JSON: {response.text}")
                
    except httpx.RequestError as e:
        raise_external_api_error(f"Network error: {str(e)}")
    except Exception as e:
        raise_external_api_error(f"Error fetching workflow JSON: {str(e)}")

def infer_field_type(field_name: str, field_value: Any) -> str:
    """Infer field type based on field name and value"""
    # Type inference based on value
    if isinstance(field_value, bool):
        return "boolean"
    elif isinstance(field_value, int):
        return "number"
    elif isinstance(field_value, float):
        return "number"
    elif isinstance(field_value, str):
        # Check for common select fields
        select_fields = {
            'sampler_name': ['euler', 'euler_a', 'heun', 'dpm_2', 'dpm_2_a', 'lms', 'dpm_fast', 'dpm_adaptive', 'dpmpp_2s_a', 'dpmpp_2m', 'dpmpp_2m_sde', 'dpmpp_3m_sde', 'ddim', 'uni_pc'],
            'scheduler': ['normal', 'karras', 'exponential', 'sgm_uniform', 'simple', 'ddim_uniform'],
            'upscale_method': ['nearest-exact', 'bilinear', 'area', 'bicubic', 'lanczos'],
            'crop': ['disabled', 'center']
        }
        
        if field_name in select_fields:
            return "select"
        else:
            return "text"
    else:
        return "text"

@app.post("/v1/workflows/parse-nodes")
async def parse_workflow_nodes(workflow_json: Dict[str, Any]):
    """Parse workflow JSON to extract node information for dropdown options"""
    try:
        # 添加调试日志
        print(f"[DEBUG] 接收到的workflow_json类型: {type(workflow_json)}")
        print(f"[DEBUG] 接收到的workflow_json内容: {workflow_json}")
        
        nodes = []
        
        # 根据用户提供的JSON格式解析：顶层key是节点ID，其下的inputs对象包含字段名
        # JSON格式示例：{"3": {"inputs": {"seed": 123, "steps": 20, "cfg": 8, ...}}}
        
        # 首先处理可能的嵌套结构
        workflow_data = workflow_json
        
        # 如果是RunningHub API响应格式，提取实际的工作流数据
        # 根据图片显示的格式：{"prompt": "连续字符串JSON"}
        if 'prompt' in workflow_data:
            prompt_str = workflow_data['prompt']
            if isinstance(prompt_str, str):
                import json
                workflow_data = json.loads(prompt_str)
            else:
                workflow_data = prompt_str
        elif 'data' in workflow_data and isinstance(workflow_data['data'], dict) and 'prompt' in workflow_data['data']:
            prompt_str = workflow_data['data']['prompt']
            if isinstance(prompt_str, str):
                import json
                workflow_data = json.loads(prompt_str)
            else:
                workflow_data = prompt_str
        elif 'data' in workflow_data:
            workflow_data = workflow_data['data']
        
        # 如果是ComfyUI工作流格式
        if 'workflow' in workflow_data:
            workflow_data = workflow_data['workflow']
        
        # 添加更多调试信息
        print(f"[DEBUG] 处理后的workflow_data类型: {type(workflow_data)}")
        print(f"[DEBUG] 处理后的workflow_data keys: {list(workflow_data.keys()) if isinstance(workflow_data, dict) else 'Not a dict'}")
        
        # 解析节点：遍历顶层的每个key作为节点ID
        for node_id, node_data in workflow_data.items():
            print(f"[DEBUG] 检查节点 {node_id}: {type(node_data)}, 是否为dict: {isinstance(node_data, dict)}, 是否为数字: {node_id.isdigit()}, 是否有inputs: {'inputs' in node_data if isinstance(node_data, dict) else False}")
            
            # 检查是否是有效的节点（数字字符串ID且包含inputs）
            if (isinstance(node_data, dict) and 
                node_id.isdigit() and 
                'inputs' in node_data):
                
                # 获取节点基本信息
                class_type = node_data.get('class_type', f'Node_{node_id}')
                title = node_data.get('_meta', {}).get('title', class_type)
                
                editable_fields = []
                connected_fields = []
                
                # 解析inputs中的字段
                inputs = node_data['inputs']
                print(f"[DEBUG] 节点 {node_id} 的inputs: {inputs}")
                
                for field_name, field_value in inputs.items():
                    if isinstance(field_value, list) and len(field_value) >= 2:
                        # 连接字段格式：[node_id, output_index]
                        connected_fields.append({
                            "fieldName": field_name,
                            "connectedTo": str(field_value[0]),
                            "outputIndex": field_value[1] if len(field_value) > 1 else 0
                        })
                    else:
                        # 可编辑字段
                        field_type = infer_field_type(field_name, field_value)
                        
                        field_info = {
                            "fieldName": field_name,
                            "fieldType": field_type,
                            "currentValue": field_value
                        }
                        
                        # 为选择类型字段添加选项
                        if field_type == "select":
                            select_options = {
                                'sampler_name': ['euler', 'euler_a', 'heun', 'dpm_2', 'dpm_2_a', 'lms', 'dpm_fast', 'dpm_adaptive', 'dpmpp_2s_a', 'dpmpp_2m', 'dpmpp_2m_sde', 'dpmpp_3m_sde', 'ddim', 'uni_pc'],
                                'scheduler': ['normal', 'karras', 'exponential', 'sgm_uniform', 'simple', 'ddim_uniform'],
                                'upscale_method': ['nearest-exact', 'bilinear', 'area', 'bicubic', 'lanczos'],
                                'crop': ['disabled', 'center']
                            }
                            field_info["options"] = select_options.get(field_name, [])
                        
                        editable_fields.append(field_info)
                
                # 创建节点信息
                node_info = {
                    "nodeId": node_id,
                    "nodeType": class_type,
                    "title": title,
                    "editableFields": editable_fields,
                    "connectedFields": connected_fields,
                    "totalFields": len(editable_fields) + len(connected_fields)
                }
                
                nodes.append(node_info)
        
        # 按节点ID排序
        nodes.sort(key=lambda x: int(x["nodeId"]))
        
        print(f"[DEBUG] 最终解析出 {len(nodes)} 个节点")
        print(f"[DEBUG] 节点列表: {[node['nodeId'] for node in nodes]}")
        
        return {
            "success": True,
            "nodes": nodes,
            "total_nodes": len(nodes),
            "message": f"成功解析了 {len(nodes)} 个节点，共 {sum(node['totalFields'] for node in nodes)} 个字段"
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": f"解析工作流节点时出错: {str(e)}",
            "nodes": [],
            "total_nodes": 0
        }

@app.post("/v1/workflows/export-api-json")
async def export_api_json(workflow_json: Dict[str, Any]):
    """导出从API获取的原始JSON数据"""
    try:
        # 处理 RunningHub API 返回的格式，提取原始JSON
        if isinstance(workflow_json, dict) and 'prompt' in workflow_json:
            prompt_data = workflow_json['prompt']
            if isinstance(prompt_data, str):
                try:
                    parsed_json = json.loads(prompt_data)
                    return {
                        "success": True,
                        "raw_json": parsed_json,
                        "formatted_json": json.dumps(parsed_json, indent=2, ensure_ascii=False)
                    }
                except json.JSONDecodeError as e:
                    return {"success": False, "error": f"Invalid JSON: {e}"}
            else:
                return {
                    "success": True,
                    "raw_json": prompt_data,
                    "formatted_json": json.dumps(prompt_data, indent=2, ensure_ascii=False)
                }
        else:
            return {
                "success": True,
                "raw_json": workflow_json,
                "formatted_json": json.dumps(workflow_json, indent=2, ensure_ascii=False)
            }
            
    except Exception as e:
        print(f"[ERROR] Error exporting API JSON: {e}")
        return {"success": False, "error": str(e)}

@app.post("/v1/workflows/upload-json")
async def upload_json(file: UploadFile = File(...)):
    """处理手动上传的JSON文件"""
    try:
        if not file.filename.endswith('.json'):
            raise HTTPException(status_code=400, detail="File must be a JSON file")
        
        # 读取文件内容
        content = await file.read()
        content_str = content.decode('utf-8')
        
        try:
            json_data = json.loads(content_str)
            return {
                "success": True,
                "workflow_json": json_data,
                "message": "JSON file uploaded successfully"
            }
        except json.JSONDecodeError as e:
            raise HTTPException(status_code=400, detail=f"Invalid JSON format: {e}")
            
    except Exception as e:
        print(f"[ERROR] Error uploading JSON: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# API Keys management
@app.get("/v1/api-keys")
async def get_api_keys():
    # Return keys with masked values for security
    masked_keys = {}
    for key, value in api_keys.items():
        if value:
            masked_keys[key] = value[:8] + "*" * (len(value) - 8) if len(value) > 8 else "*" * len(value)
        else:
            masked_keys[key] = ""
    return masked_keys

@app.put("/v1/api-keys/{key_name}")
async def update_api_key(key_name: str, request: ApiKeyUpdate):
    api_keys[key_name] = request.api_key
    save_api_keys()
    return {"message": f"API key {key_name} updated successfully"}

@app.post("/v1/generate")
async def generate_image(request: GenerateRequest):
    # Check concurrent workflow limit
    running_tasks = [task for task in tasks.values() if task.get("status") in ["pending", "running"]]
    
    # Create task first
    task_id = str(uuid.uuid4())
    task = {
        "task_id": task_id,
        "id": task_id,
        "runninghub_workflow_id": request.runninghub_workflow_id,
        "api_key": request.api_key,
        "node_info_list": request.node_info_list,
        "base_url": request.base_url,
        "output_node_id": request.output_node_id,
        "output_field_name": request.output_field_name,
        "status": "waiting" if len(running_tasks) >= MAX_CONCURRENT_WORKFLOWS else "pending",
        "created_at": datetime.now().isoformat(),
        "started_at": None,
        "completed_at": None,
        "elapsed_time": 0,
        "progress": 0,
        "current_step": "等待队列中" if len(running_tasks) >= MAX_CONCURRENT_WORKFLOWS else "初始化任务",
        "runninghub_task_id": None,
        "result": None,
        "error": None,
        "workflow_name": None,
        "queue_position": len(waiting_queue) + 1 if len(running_tasks) >= MAX_CONCURRENT_WORKFLOWS else 0
    }
    tasks[task_id] = task
    
    if len(running_tasks) >= MAX_CONCURRENT_WORKFLOWS:
        # Add to waiting queue
        waiting_queue.append(task_id)
        return {
            "task_id": task_id, 
            "status": "waiting",
            "message": "Task added to waiting queue",
            "queue_position": len(waiting_queue),
            "concurrent_tasks": len(running_tasks),
            "max_concurrent": MAX_CONCURRENT_WORKFLOWS
        }
    else:
        # Start generation immediately
        asyncio.create_task(process_generation(task_id))
        return {
            "task_id": task_id, 
            "status": "pending",
            "message": "Task created successfully",
            "concurrent_tasks": len(running_tasks) + 1,
            "max_concurrent": MAX_CONCURRENT_WORKFLOWS
        }
    
    # Log the incoming request for debugging
    print(f"Received generate request: {request.dict()}")
    print(f"Node info list details: {json.dumps(request.node_info_list, indent=2)}")

async def process_generation(task_id: str):
    """Background task to process image generation via RunningHub API"""
    try:
        task = tasks[task_id]
        
        # Mark task as started and record start time
        task["status"] = "running"
        task["started_at"] = datetime.now().isoformat()
        start_time = time.time()
        
        # Try to get workflow name from workflows config
        workflow_name = "Unknown Workflow"
        for workflow in workflows.values():
            if workflow.get("workflow_id") == task["runninghub_workflow_id"]:
                workflow_name = workflow.get("name", "Unknown Workflow")
                break
        task["workflow_name"] = workflow_name
        
        task["progress"] = 10
        task["current_step"] = "连接RunningHub API"
        
        # Call RunningHub API to start workflow
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Submit workflow execution request
            submit_url = f"{task['base_url']}/task/openapi/create"
            submit_payload = {
                "apiKey": task["api_key"],
                "workflowId": task["runninghub_workflow_id"],
                "nodeInfoList": task["node_info_list"]
            }
            headers = {
                "Content-Type": "application/json"
            }
            
            task["progress"] = 30
            task["current_step"] = "提交工作流执行请求"
            
            response = await client.post(submit_url, json=submit_payload, headers=headers)
            if response.status_code != 200:
                raise Exception(f"Failed to submit workflow: {response.text}")
            
            result = response.json()
            print(f"RunningHub API response: {json.dumps(result, indent=2)}")
            
            # Try different possible field names for task ID
            # First check if data is a dict before calling .get() on it
            data = result.get("data")
            runninghub_task_id = None
            
            if isinstance(data, dict):
                runninghub_task_id = data.get("taskId") or data.get("task_id")
            elif isinstance(data, str):
                # If data is a string, it might be the task ID itself
                runninghub_task_id = data
            
            # Also try top-level fields
            if not runninghub_task_id:
                runninghub_task_id = result.get("task_id") or result.get("taskId") or result.get("id")
            
            if not runninghub_task_id:
                raise Exception(f"No task_id returned from RunningHub. Response: {json.dumps(result)}")
            
            task["runninghub_task_id"] = runninghub_task_id
            task["progress"] = 50
            task["current_step"] = "等待工作流执行完成"
            
            # Poll for completion
            status_url = f"{task['base_url']}/task/openapi/status"
            
            while True:
                await asyncio.sleep(3)  # Poll every 3 seconds
                
                # Use POST method with taskId in body for status check
                status_payload = {
                    "apiKey": task["api_key"],
                    "taskId": runninghub_task_id
                }
                
                status_response = await client.post(status_url, json=status_payload, headers=headers)
                if status_response.status_code != 200:
                    raise Exception(f"Failed to get task status: {status_response.text}")
                
                status_data = status_response.json()
                print(f"Status response: {json.dumps(status_data, indent=2)}")
                
                # Parse status from RunningHub response format
                if status_data.get("code") == 0 and "data" in status_data:
                    data = status_data["data"]
                    # Handle different response formats
                    if isinstance(data, dict):
                        task_status = data.get("taskStatus", "UNKNOWN")
                    elif isinstance(data, str):
                        # If data is a string, it's the task status itself
                        task_status = data
                    else:
                        task_status = "UNKNOWN"
                    task_progress = 50  # Default progress for running tasks
                else:
                    raise Exception(f"Invalid status response: {status_data}")
                
                # Update progress based on RunningHub status
                if task_status == "RUNNING":
                    task["progress"] = min(task["progress"] + 5, 85)  # Gradually increase progress
                    task["current_step"] = "工作流执行中"
                    continue
                elif task_status == "SUCCESS":
                    task["progress"] = 90
                    task["current_step"] = "获取生成结果"
                    
                    # Get the result using outputs endpoint
                    result_url = f"{task['base_url']}/task/openapi/outputs"
                    result_payload = {
                        "apiKey": task["api_key"],
                        "taskId": runninghub_task_id
                    }
                    
                    result_response = await client.post(result_url, json=result_payload, headers=headers)
                    if result_response.status_code != 200:
                        raise Exception(f"Failed to get task result: {result_response.text}")
                    
                    result_data = result_response.json()
                    print(f"Result response: {json.dumps(result_data, indent=2)}")
                    
                    # Extract images and videos from the result
                    images = []
                    videos = []
                    if result_data.get("code") == 0 and "data" in result_data:
                        data = result_data["data"]
                        # Handle RunningHub's actual response format
                        if isinstance(data, list):
                            # Extract fileUrl from each item in the array
                            for item in data:
                                if isinstance(item, dict) and "fileUrl" in item:
                                    file_url = item["fileUrl"]
                                    # Filter by output_node_id if specified
                                    if task.get("output_node_id"):
                                        if item.get("nodeId") == task["output_node_id"]:
                                            # Determine if it's an image or video based on file extension
                                            if file_url.lower().endswith(('.mp4', '.avi', '.mov', '.webm', '.mkv')):
                                                videos.append(file_url)
                                            else:
                                                images.append(file_url)
                                    else:
                                        # If no specific output node, include all files
                                        if file_url.lower().endswith(('.mp4', '.avi', '.mov', '.webm', '.mkv')):
                                            videos.append(file_url)
                                        else:
                                            images.append(file_url)
                        elif isinstance(data, dict):
                            # Look for images and videos in various possible fields
                            all_files = data.get("images", data.get("outputs", data.get("files", [])))
                            for file_url in all_files:
                                if isinstance(file_url, str):
                                    if file_url.lower().endswith(('.mp4', '.avi', '.mov', '.webm', '.mkv')):
                                        videos.append(file_url)
                                    else:
                                        images.append(file_url)
                    
                    # Store both raw result and extracted images/videos
                    task["result"] = {
                        "raw_result": result_data,
                        "images": images,
                        "videos": videos
                    }
                    task["progress"] = 100
                    task["status"] = "completed"
                    task["current_step"] = "完成"
                    task["completed_at"] = datetime.now().isoformat()
                    task["elapsed_time"] = time.time() - start_time
                    break
                    
                elif task_status == "FAILED":
                    # Handle error message extraction
                    if isinstance(data, dict):
                        error_msg = data.get("error", "Unknown error")
                    else:
                        error_msg = "Task failed"
                    raise Exception(f"RunningHub task failed: {error_msg}")
                    
                elif task_status in ["PENDING", "QUEUED"]:
                    task["current_step"] = "任务排队中"
                    continue
                else:
                    raise Exception(f"Unknown task status: {task_status}")
        
    except Exception as e:
        task["status"] = "failed"
        task["error"] = str(e)
        task["progress"] = 0
        task["completed_at"] = datetime.now().isoformat()
        task["elapsed_time"] = time.time() - start_time
    
    finally:
        # Schedule next task from waiting queue
        await schedule_next_task()

async def schedule_next_task():
    """Schedule the next task from waiting queue if there are available slots"""
    try:
        # Check if there are available slots
        running_tasks = [task for task in tasks.values() if task.get("status") in ["pending", "running"]]
        available_slots = MAX_CONCURRENT_WORKFLOWS - len(running_tasks)
        
        # Process waiting queue
        while available_slots > 0 and waiting_queue:
            # Get next task from queue
            next_task_id = waiting_queue.pop(0)
            
            # Check if task still exists and is waiting
            if next_task_id in tasks and tasks[next_task_id].get("status") == "waiting":
                # Update task status and start processing
                tasks[next_task_id]["status"] = "pending"
                tasks[next_task_id]["current_step"] = "初始化任务"
                tasks[next_task_id]["queue_position"] = 0
                
                # Update queue positions for remaining tasks
                for i, waiting_task_id in enumerate(waiting_queue):
                    if waiting_task_id in tasks:
                        tasks[waiting_task_id]["queue_position"] = i + 1
                
                # Start processing the task
                asyncio.create_task(process_generation(next_task_id))
                available_slots -= 1
                
                print(f"Started task {next_task_id} from waiting queue")
            else:
                # Task was cancelled or doesn't exist, continue to next
                print(f"Skipping invalid task {next_task_id} from waiting queue")
                
    except Exception as e:
        print(f"Error in schedule_next_task: {e}")



@app.get("/v1/tasks/{task_id}/events")
async def get_task_events(task_id: str):
    """Get task progress events (for SSE)"""
    if task_id not in tasks:
        raise_not_found("Task", task_id)
    
    async def event_stream():
        task = tasks[task_id]
        last_status = None
        
        while True:
            current_task = tasks.get(task_id)
            if not current_task:
                break
                
            # Send update if status changed or it's the first time
            if last_status != current_task.get("status"):
                yield f"data: {json.dumps(current_task)}\n\n"
                last_status = current_task.get("status")
                
                # Stop streaming if task is completed or failed
                if current_task.get("status") in ["completed", "error", "failed"]:
                    break
            
            # Wait before next check
            await asyncio.sleep(1)
    
    return StreamingResponse(event_stream(), media_type="text/event-stream")

@app.get("/v1/task/{task_id}/status")
async def get_task_status(task_id: str):
    """Get task status"""
    if task_id not in tasks:
        raise_not_found("Task", task_id)
    
    task = tasks[task_id]
    
    # Update elapsed time for running tasks
    if task.get("status") == "running" and task.get("started_at"):
        start_time = datetime.fromisoformat(task["started_at"]).timestamp()
        task["elapsed_time"] = time.time() - start_time
    
    return {
        "task_id": task_id,
        "status": task["status"],
        "progress": task["progress"],
        "current_step": task.get("current_step", ""),
        "error": task.get("error")
    }

@app.get("/v1/tasks/active")
async def get_active_tasks():
    """Get all active (pending, running, waiting) tasks for the workflow status bar"""
    active_tasks = []
    current_time = time.time()
    
    for task in tasks.values():
        if task.get("status") in ["pending", "running", "waiting"]:
            # Update elapsed time for running tasks
            if task.get("status") == "running" and task.get("started_at"):
                start_time = datetime.fromisoformat(task["started_at"]).timestamp()
                task["elapsed_time"] = current_time - start_time
            
            active_tasks.append({
                "id": task["id"],
                "workflow_name": task.get("workflow_name", "Unknown Workflow"),
                "status": task["status"],
                "progress": task["progress"],
                "current_step": task["current_step"],
                "elapsed_time": task.get("elapsed_time", 0),
                "created_at": task["created_at"],
                "started_at": task.get("started_at"),
                "queue_position": task.get("queue_position", 0)
            })
    
    # Calculate running tasks for available slots
    running_tasks = [task for task in tasks.values() if task.get("status") in ["pending", "running"]]
    
    return {
        "active_tasks": active_tasks,
        "total_active": len(active_tasks),
        "max_concurrent": MAX_CONCURRENT_WORKFLOWS,
        "available_slots": MAX_CONCURRENT_WORKFLOWS - len(running_tasks),
        "waiting_count": len(waiting_queue)
    }

@app.get("/v1/task/{task_id}/result")
async def get_task_result(task_id: str):
    """Get task result"""
    if task_id not in tasks:
        raise HTTPException(status_code=404, detail="Task not found")
    
    task = tasks[task_id]
    if task["status"] != "completed":
        raise HTTPException(status_code=400, detail="Task not completed yet")
    
    return task.get("result", {})

@app.post("/v1/test/create-mock-task")
async def create_mock_task(include_videos: bool = False):
    """Create a mock completed task for testing"""
    task_id = str(uuid.uuid4())
    
    # Create a mock completed task
    result = {
        "images": [
            "https://picsum.photos/512/512?random=1",
            "https://picsum.photos/512/512?random=2"
        ]
    }
    
    # Add videos if requested
    if include_videos:
        result["videos"] = [
            "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
            "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4"
        ]
    
    task = {
        "id": task_id,
        "status": "completed",
        "progress": 100,
        "current_step": "完成",
        "workflow_name": "测试工作流",
        "created_at": datetime.now().isoformat(),
        "started_at": datetime.now().isoformat(),
        "completed_at": datetime.now().isoformat(),
        "result": result
    }
    
    tasks[task_id] = task
    
    return {
        "task_id": task_id,
        "status": "completed",
        "message": "Mock task created successfully"
    }

@app.get("/v1/tasks/{task_id}")
async def get_task_info(task_id: str):
    """Get complete task info"""
    if task_id not in tasks:
        raise_not_found("Task", task_id)
    return tasks[task_id]

@app.post("/v1/tasks/{task_id}/stop")
async def stop_task(task_id: str):
    """Stop a running task or remove from waiting queue"""
    if task_id not in tasks:
        raise_not_found("Task", task_id)
    
    task = tasks[task_id]
    
    # Only allow stopping pending, running, or waiting tasks
    if task.get("status") not in ["pending", "running", "waiting"]:
        raise HTTPException(
            status_code=400, 
            detail=f"Cannot stop task with status: {task.get('status')}"
        )
    
    # If task is waiting, remove from queue
    if task.get("status") == "waiting":
        if task_id in waiting_queue:
            waiting_queue.remove(task_id)
            # Update queue positions for remaining tasks
            for i, waiting_task_id in enumerate(waiting_queue):
                if waiting_task_id in tasks:
                    tasks[waiting_task_id]["queue_position"] = i + 1
    
    # If task has RunningHub task ID, call RunningHub cancel API
    runninghub_task_id = task.get("runninghub_task_id")
    if runninghub_task_id:
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                cancel_url = f"{task['base_url']}/task/openapi/cancel"
                cancel_payload = {
                    "apiKey": task["api_key"],
                    "taskId": runninghub_task_id
                }
                headers = {
                    "Content-Type": "application/json",
                    "Host": task['base_url'].replace('https://', '').replace('http://', '')
                }
                
                print(f"Calling RunningHub cancel API: {cancel_url}")
                print(f"Cancel payload: {json.dumps(cancel_payload, indent=2)}")
                
                response = await client.post(cancel_url, json=cancel_payload, headers=headers)
                
                if response.status_code == 200:
                    result = response.json()
                    print(f"RunningHub cancel response: {json.dumps(result, indent=2)}")
                    
                    if result.get("code") == 0:
                        print(f"Successfully cancelled RunningHub task: {runninghub_task_id}")
                    else:
                        print(f"RunningHub cancel failed: {result.get('msg', 'Unknown error')}")
                else:
                    print(f"RunningHub cancel API failed with status: {response.status_code}")
                    print(f"Response: {response.text}")
                    
        except Exception as e:
            print(f"Error calling RunningHub cancel API: {str(e)}")
            # Continue with local cancellation even if RunningHub call fails
    
    # Update local task status
    task["status"] = "stopped"
    task["completed_at"] = datetime.now().isoformat()
    task["current_step"] = "已停止"
    task["error"] = "Task stopped by user"
    
    # Calculate elapsed time if task was running
    if task.get("started_at"):
        start_time = datetime.fromisoformat(task["started_at"]).timestamp()
        task["elapsed_time"] = time.time() - start_time
    
    # Try to schedule next task from queue
    await schedule_next_task()
    
    return {
        "result": "success",
        "message": "Task stopped successfully",
        "task_id": task_id,
        "status": "stopped"
    }

@app.post("/v1/upload")
async def upload_file(file: UploadFile = File(...)):
    """Upload file endpoint"""
    try:
        # Create uploads directory if it doesn't exist
        os.makedirs("uploads", exist_ok=True)
        
        # Generate unique filename
        file_extension = os.path.splitext(file.filename)[1]
        unique_filename = f"{uuid.uuid4()}{file_extension}"
        file_path = os.path.join("uploads", unique_filename)
        
        # Save file
        async with aiofiles.open(file_path, 'wb') as f:
            content = await file.read()
            await f.write(content)
        
        return {
            "filename": unique_filename,
            "url": f"http://localhost:8000/uploads/{unique_filename}",
            "size": len(content)
        }
    except Exception as e:
        raise_upload_failed(str(e))

@app.post("/v1/upload-to-runninghub")
async def upload_to_runninghub(file: UploadFile = File(...), api_key: str = Form(...)):
    """Upload file to RunningHub and return the fileName for use in nodeInfoList"""
    try:
        print(f"[DEBUG] Uploading file: {file.filename}, content_type: {file.content_type}, size: {file.size}")
        
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Prepare file for upload
            file_content = await file.read()
            print(f"[DEBUG] File content read, size: {len(file_content)} bytes")
            
            files = {
                'file': (file.filename, file_content, file.content_type)
            }
            data = {
                'apiKey': api_key
            }
            
            print(f"[DEBUG] Sending request to RunningHub with apiKey: {api_key[:10]}...")
            
            # Upload to RunningHub
            upload_url = "https://www.runninghub.cn/task/openapi/upload"
            response = await client.post(upload_url, files=files, data=data)
            
            print(f"[DEBUG] RunningHub response status: {response.status_code}")
            print(f"[DEBUG] RunningHub response text: {response.text}")
            
            if response.status_code != 200:
                raise_external_api_error(f"RunningHub upload failed: {response.text}")
            
            result = response.json()
            print(f"[DEBUG] RunningHub response JSON: {result}")
            
            if result.get('code') != 0:
                raise_external_api_error(f"RunningHub upload error: {result.get('msg')}")
            
            return {
                "fileName": result['data']['fileName'],
                "fileType": result['data']['fileType'],
                "success": True
            }
    except httpx.RequestError as e:
        print(f"[ERROR] Network error: {str(e)}")
        raise_external_api_error(f"Network error: {str(e)}")
    except Exception as e:
        print(f"[ERROR] Upload failed: {str(e)}")
        print(f"[ERROR] Exception type: {type(e).__name__}")
        import traceback
        print(f"[ERROR] Traceback: {traceback.format_exc()}")
        raise_upload_failed(str(e))

@app.get("/v1/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}

@app.get("/v1/debug/tasks")
async def debug_tasks():
    """Debug endpoint to view all tasks"""
    return {"tasks": tasks, "count": len(tasks)}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)