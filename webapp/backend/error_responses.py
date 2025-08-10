from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from typing import Dict, Any, Optional
import traceback
import logging
from datetime import datetime
from enum import Enum

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class ErrorCode(Enum):
    """Standardized error codes"""
    # Client errors (4xx)
    VALIDATION_ERROR = "VALIDATION_ERROR"
    AUTHENTICATION_FAILED = "AUTHENTICATION_FAILED"
    PERMISSION_DENIED = "PERMISSION_DENIED"
    RESOURCE_NOT_FOUND = "RESOURCE_NOT_FOUND"
    INVALID_REQUEST = "INVALID_REQUEST"
    RATE_LIMIT_EXCEEDED = "RATE_LIMIT_EXCEEDED"
    
    # Server errors (5xx)
    INTERNAL_SERVER_ERROR = "INTERNAL_SERVER_ERROR"
    SERVICE_UNAVAILABLE = "SERVICE_UNAVAILABLE"
    EXTERNAL_API_ERROR = "EXTERNAL_API_ERROR"
    DATABASE_ERROR = "DATABASE_ERROR"
    FILE_OPERATION_ERROR = "FILE_OPERATION_ERROR"
    
    # Business logic errors
    WORKFLOW_NOT_FOUND = "WORKFLOW_NOT_FOUND"
    TASK_NOT_FOUND = "TASK_NOT_FOUND"
    INVALID_WORKFLOW_CONFIG = "INVALID_WORKFLOW_CONFIG"
    GENERATION_FAILED = "GENERATION_FAILED"
    UPLOAD_FAILED = "UPLOAD_FAILED"

class ErrorResponse:
    """Standardized error response structure"""
    
    def __init__(
        self,
        code: ErrorCode,
        message: str,
        details: Optional[Dict[str, Any]] = None,
        user_message: Optional[str] = None,
        retryable: bool = False,
        context: Optional[str] = None
    ):
        self.code = code
        self.message = message
        self.details = details or {}
        self.user_message = user_message or self._get_default_user_message(code)
        self.retryable = retryable
        self.context = context
        self.timestamp = datetime.utcnow().isoformat()
    
    def _get_default_user_message(self, code: ErrorCode) -> str:
        """Get user-friendly message in Chinese"""
        messages = {
            ErrorCode.VALIDATION_ERROR: "输入数据格式不正确，请检查后重新提交",
            ErrorCode.AUTHENTICATION_FAILED: "身份验证失败，请重新登录",
            ErrorCode.PERMISSION_DENIED: "权限不足，无法执行此操作",
            ErrorCode.RESOURCE_NOT_FOUND: "请求的资源不存在",
            ErrorCode.INVALID_REQUEST: "请求格式不正确",
            ErrorCode.RATE_LIMIT_EXCEEDED: "请求过于频繁，请稍后重试",
            ErrorCode.INTERNAL_SERVER_ERROR: "服务器内部错误，请稍后重试",
            ErrorCode.SERVICE_UNAVAILABLE: "服务暂时不可用，请稍后重试",
            ErrorCode.EXTERNAL_API_ERROR: "外部服务调用失败，请稍后重试",
            ErrorCode.DATABASE_ERROR: "数据库操作失败，请稍后重试",
            ErrorCode.FILE_OPERATION_ERROR: "文件操作失败，请检查文件格式",
            ErrorCode.WORKFLOW_NOT_FOUND: "工作流不存在",
            ErrorCode.TASK_NOT_FOUND: "任务不存在",
            ErrorCode.INVALID_WORKFLOW_CONFIG: "工作流配置无效",
            ErrorCode.GENERATION_FAILED: "图像生成失败，请重试",
            ErrorCode.UPLOAD_FAILED: "文件上传失败，请检查文件格式和大小"
        }
        return messages.get(code, "发生未知错误，请联系技术支持")
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON response"""
        return {
            "error": {
                "code": self.code.value,
                "message": self.message,
                "user_message": self.user_message,
                "details": self.details,
                "retryable": self.retryable,
                "context": self.context,
                "timestamp": self.timestamp
            }
        }
    
    def to_http_exception(self, status_code: int) -> HTTPException:
        """Convert to FastAPI HTTPException"""
        return HTTPException(
            status_code=status_code,
            detail=self.to_dict()["error"]
        )

# Predefined error responses
class StandardErrors:
    """Collection of standard error responses"""
    
    @staticmethod
    def validation_error(message: str, details: Optional[Dict] = None) -> ErrorResponse:
        return ErrorResponse(
            code=ErrorCode.VALIDATION_ERROR,
            message=message,
            details=details,
            retryable=False
        )
    
    @staticmethod
    def not_found(resource: str, resource_id: Optional[str] = None) -> ErrorResponse:
        details = {"resource": resource}
        if resource_id:
            details["resource_id"] = resource_id
            
        return ErrorResponse(
            code=ErrorCode.RESOURCE_NOT_FOUND,
            message=f"{resource} not found",
            details=details,
            retryable=False
        )
    
    @staticmethod
    def workflow_not_found(workflow_id: str) -> ErrorResponse:
        return ErrorResponse(
            code=ErrorCode.WORKFLOW_NOT_FOUND,
            message=f"Workflow {workflow_id} not found",
            details={"workflow_id": workflow_id},
            retryable=False
        )
    
    @staticmethod
    def task_not_found(task_id: str) -> ErrorResponse:
        return ErrorResponse(
            code=ErrorCode.TASK_NOT_FOUND,
            message=f"Task {task_id} not found",
            details={"task_id": task_id},
            retryable=False
        )
    
    @staticmethod
    def invalid_file_format(allowed_formats: list) -> ErrorResponse:
        return ErrorResponse(
            code=ErrorCode.VALIDATION_ERROR,
            message="Invalid file format",
            details={"allowed_formats": allowed_formats},
            user_message=f"文件格式不支持，请使用以下格式：{', '.join(allowed_formats)}",
            retryable=False
        )
    
    @staticmethod
    def external_api_error(service: str, error_message: str) -> ErrorResponse:
        return ErrorResponse(
            code=ErrorCode.EXTERNAL_API_ERROR,
            message=f"External API error from {service}: {error_message}",
            details={"service": service, "error_message": error_message},
            retryable=True,
            context=service
        )
    
    @staticmethod
    def generation_failed(reason: str) -> ErrorResponse:
        return ErrorResponse(
            code=ErrorCode.GENERATION_FAILED,
            message=f"Image generation failed: {reason}",
            details={"reason": reason},
            retryable=True
        )
    
    @staticmethod
    def upload_failed(reason: str) -> ErrorResponse:
        return ErrorResponse(
            code=ErrorCode.UPLOAD_FAILED,
            message=f"File upload failed: {reason}",
            details={"reason": reason},
            retryable=True
        )
    
    @staticmethod
    def internal_server_error(error: Exception, context: Optional[str] = None) -> ErrorResponse:
        error_details = {
            "error_type": type(error).__name__,
            "error_message": str(error)
        }
        
        # Add stack trace in development
        from config import config
        if config.is_development:
            error_details["stack_trace"] = traceback.format_exc()
        
        return ErrorResponse(
            code=ErrorCode.INTERNAL_SERVER_ERROR,
            message="Internal server error occurred",
            details=error_details,
            retryable=True,
            context=context
        )

# Exception handler for FastAPI
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Global exception handler for unhandled exceptions"""
    
    # Log the error
    logger.error(
        f"Unhandled exception in {request.method} {request.url}: {exc}",
        exc_info=True
    )
    
    # Create standardized error response
    error_response = StandardErrors.internal_server_error(
        exc, 
        context=f"{request.method} {request.url.path}"
    )
    
    return JSONResponse(
        status_code=500,
        content=error_response.to_dict()
    )

# HTTP exception handler for FastAPI
async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    """Handler for HTTP exceptions with standardized format"""
    
    # If the detail is already in our format, return as is
    if isinstance(exc.detail, dict) and "code" in exc.detail:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": exc.detail}
        )
    
    # Convert standard HTTP exceptions to our format
    if exc.status_code == 404:
        error_response = StandardErrors.not_found("Resource")
    elif exc.status_code == 422:
        error_response = StandardErrors.validation_error(str(exc.detail))
    else:
        error_response = ErrorResponse(
            code=ErrorCode.INTERNAL_SERVER_ERROR,
            message=str(exc.detail),
            retryable=exc.status_code >= 500
        )
    
    return JSONResponse(
        status_code=exc.status_code,
        content=error_response.to_dict()
    )

# Utility functions for common error patterns
def raise_not_found(resource: str, resource_id: Optional[str] = None):
    """Raise a standardized not found error"""
    error = StandardErrors.not_found(resource, resource_id)
    raise error.to_http_exception(404)

def raise_validation_error(message: str, details: Optional[Dict] = None):
    """Raise a standardized validation error"""
    error = StandardErrors.validation_error(message, details)
    raise error.to_http_exception(422)

def raise_external_api_error(service: str, error_message: str):
    """Raise a standardized external API error"""
    error = StandardErrors.external_api_error(service, error_message)
    raise error.to_http_exception(502)

def raise_generation_error(reason: str):
    """Raise a standardized generation error"""
    error = StandardErrors.generation_failed(reason)
    raise error.to_http_exception(500)

def raise_upload_error(reason: str):
    """Raise a standardized upload error"""
    error = StandardErrors.upload_failed(reason)
    raise error.to_http_exception(400)