import pytest
from fastapi import HTTPException
from error_responses import (
    ErrorCode, ErrorResponse, StandardErrors,
    raise_not_found, raise_validation_error, raise_upload_error,
    raise_external_api_error, raise_generation_error
)


class TestErrorResponse:
    def test_error_response_creation(self):
        """Test ErrorResponse creation with all parameters"""
        error = ErrorResponse(
            code=ErrorCode.VALIDATION_ERROR,
            message="Test validation error",
            user_message="Please check your input",
            details={"field": "username"},
            retryable=False,
            context={"request_id": "123"}
        )
        
        assert error.code == ErrorCode.VALIDATION_ERROR
        assert error.message == "Test validation error"
        assert error.user_message == "Please check your input"
        assert error.details == {"field": "username"}
        assert error.retryable is False
        assert error.context == {"request_id": "123"}
        assert error.timestamp is not None
    
    def test_error_response_to_dict(self):
        """Test ErrorResponse to_dict method"""
        error = ErrorResponse(
            code=ErrorCode.RESOURCE_NOT_FOUND,
            message="Resource not found"
        )
        
        result = error.to_dict()
        
        assert result["error"]["code"] == "RESOURCE_NOT_FOUND"
        assert result["error"]["message"] == "Resource not found"
        assert "timestamp" in result["error"]
    
    def test_error_response_to_http_exception(self):
        """Test ErrorResponse to_http_exception method"""
        error = ErrorResponse(
            code=ErrorCode.RESOURCE_NOT_FOUND,
            message="Resource not found"
        )
        
        http_exception = error.to_http_exception(404)
        
        assert isinstance(http_exception, HTTPException)
        assert http_exception.status_code == 404
        assert "RESOURCE_NOT_FOUND" in str(http_exception.detail)


class TestStandardErrors:
    def test_validation_error(self):
        """Test validation error creation"""
        error = StandardErrors.validation_error("Invalid email format")
        
        assert error.code == ErrorCode.VALIDATION_ERROR
        assert "Invalid email format" in error.message
        assert error.retryable is False
    
    def test_not_found_error(self):
        """Test not found error creation"""
        error = StandardErrors.not_found("User", "123")
        
        assert error.code == ErrorCode.RESOURCE_NOT_FOUND
        assert "User" in error.message
        assert error.details["resource_id"] == "123"
        assert error.retryable is False
    
    def test_workflow_not_found(self):
        """Test workflow not found error"""
        error = StandardErrors.workflow_not_found("workflow-123")
        
        assert error.code == ErrorCode.WORKFLOW_NOT_FOUND
        assert "workflow-123" in error.message
    
    def test_task_not_found(self):
        """Test task not found error"""
        error = StandardErrors.task_not_found("task-456")
        
        assert error.code == ErrorCode.TASK_NOT_FOUND
        assert "task-456" in error.message
    
    def test_invalid_file_format(self):
        """Test invalid file format error"""
        error = StandardErrors.invalid_file_format(["jpg", "png"])
        
        assert error.code == ErrorCode.VALIDATION_ERROR
        assert "Invalid file format" in error.message
        assert error.details["allowed_formats"] == ["jpg", "png"]
    
    def test_external_api_error(self):
        """Test external API error"""
        error = StandardErrors.external_api_error("RunningHub", "API timeout")
        
        assert error.code == ErrorCode.EXTERNAL_API_ERROR
        assert "RunningHub" in error.message
        assert "API timeout" in error.message
        assert error.retryable is True
    
    def test_generation_failed(self):
        """Test generation failed error"""
        error = StandardErrors.generation_failed("Out of memory")
        
        assert error.code == ErrorCode.GENERATION_FAILED
        assert "Out of memory" in error.message
        assert error.retryable is True
    
    def test_upload_failed(self):
        """Test upload failed error"""
        error = StandardErrors.upload_failed("File too large")
        
        assert error.code == ErrorCode.UPLOAD_FAILED
        assert "File too large" in error.message
        assert error.retryable is True
    
    def test_internal_server_error(self):
        """Test internal server error"""
        test_exception = Exception("Database connection failed")
        error = StandardErrors.internal_server_error(test_exception)
        
        assert error.code == ErrorCode.INTERNAL_SERVER_ERROR
        assert "Internal server error occurred" in error.message
        assert error.details["error_message"] == "Database connection failed"
        assert error.retryable is True


class TestRaiseFunctions:
    def test_raise_not_found(self):
        """Test raise_not_found function"""
        with pytest.raises(HTTPException) as exc_info:
            raise_not_found("User", "123")
        
        assert exc_info.value.status_code == 404
        assert "RESOURCE_NOT_FOUND" in str(exc_info.value.detail)
    
    def test_raise_validation_error(self):
        """Test raise_validation_error function"""
        with pytest.raises(HTTPException) as exc_info:
            raise_validation_error("Invalid input")
        
        assert exc_info.value.status_code == 422
        assert "VALIDATION_ERROR" in str(exc_info.value.detail)
    
    def test_raise_upload_error(self):
        """Test raise_upload_error function"""
        with pytest.raises(HTTPException) as exc_info:
            raise_upload_error("File too large")
        
        assert exc_info.value.status_code == 400
        assert "UPLOAD_FAILED" in str(exc_info.value.detail)
    
    def test_raise_external_api_error(self):
        """Test raise_external_api_error function"""
        with pytest.raises(HTTPException) as exc_info:
            raise_external_api_error("RunningHub", "API timeout")
        
        assert exc_info.value.status_code == 502
        assert "EXTERNAL_API_ERROR" in str(exc_info.value.detail)
    
    def test_raise_generation_error(self):
        """Test raise_generation_error function"""
        with pytest.raises(HTTPException) as exc_info:
            raise_generation_error("Out of memory")
        
        assert exc_info.value.status_code == 500
        assert "GENERATION_FAILED" in str(exc_info.value.detail)


if __name__ == "__main__":
    pytest.main([__file__])