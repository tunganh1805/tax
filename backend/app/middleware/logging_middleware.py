import time
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
from app.core.logger import api_logger, error_logger

class LoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # Log request bắt đầu
        start_time = time.time()
        
        # Log request details
        api_logger.info(f"Request started - Method: {request.method}, URL: {request.url}, Client: {request.client.host if request.client else 'unknown'}")
        
        try:
            # Xử lý request
            response = await call_next(request)
            
            # Tính thời gian xử lý
            process_time = time.time() - start_time
            
            # Log response thành công
            api_logger.info(
                f"Request completed - Method: {request.method}, URL: {request.url}, "
                f"Status: {response.status_code}, Duration: {process_time:.3f}s"
            )
            
            # Thêm header thời gian xử lý
            response.headers["X-Process-Time"] = str(process_time)
            
            return response
            
        except Exception as e:
            # Log lỗi
            process_time = time.time() - start_time
            error_logger.error(
                f"Request failed - Method: {request.method}, URL: {request.url}, "
                f"Error: {str(e)}, Duration: {process_time:.3f}s",
                exc_info=True
            )
            raise 