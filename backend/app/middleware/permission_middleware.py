from fastapi import Request, HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from app.services.permission_service import permission_service
from app.models.permission_models import ModuleType, PermissionType
from app.core.logger import auth_logger, log_error
from typing import Dict, Any
import re

class PermissionMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, permission_map: Dict[str, Dict[str, Any]] = None):
        super().__init__(app)
        self.permission_map = permission_map or self._get_default_permission_map()
    
    def _get_default_permission_map(self) -> Dict[str, Dict[str, Any]]:
        """
        Map các endpoint với permission cần thiết
        """
        return {
            # User Management
            r"^/api/users$": {
                "GET": {"module": ModuleType.USER_MANAGEMENT, "action": PermissionType.READ, "resource": "users"},
                # Chỉ Super Admin/Admin mới được tạo user: dùng action ADMIN để yêu cầu quyền cao nhất
                "POST": {"module": ModuleType.USER_MANAGEMENT, "action": PermissionType.ADMIN, "resource": "users"}
            },
            r"^/api/users/\d+$": {
                "GET": {"module": ModuleType.USER_MANAGEMENT, "action": PermissionType.READ, "resource": "users"},
                # Cập nhật/xóa user yêu cầu quyền ADMIN trên module USER_MANAGEMENT
                "PUT": {"module": ModuleType.USER_MANAGEMENT, "action": PermissionType.ADMIN, "resource": "users"},
                "DELETE": {"module": ModuleType.USER_MANAGEMENT, "action": PermissionType.ADMIN, "resource": "users"}
            },
            r"^/api/users/\d+/reset-password$": {
                "POST": {"module": ModuleType.USER_MANAGEMENT, "action": PermissionType.UPDATE, "resource": "users"}
            },
            r"^/api/users/\d+/lock$": {
                "POST": {"module": ModuleType.USER_MANAGEMENT, "action": PermissionType.UPDATE, "resource": "users"}
            },
            r"^/api/users/\d+/unlock$": {
                "POST": {"module": ModuleType.USER_MANAGEMENT, "action": PermissionType.UPDATE, "resource": "users"}
            },
            
            # Role Management
            r"^/api/roles$": {
                # Chỉ cho phép Super Admin/Admin truy cập module phân quyền (đọc và tạo)
                "GET": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.ADMIN, "resource": "roles"},
                "POST": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.ADMIN, "resource": "roles"}
            },
            r"^/api/roles/\d+$": {
                "GET": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.ADMIN, "resource": "roles"},
                "PUT": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.ADMIN, "resource": "roles"},
                "DELETE": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.ADMIN, "resource": "roles"}
            },
            r"^/api/roles/\d+/permissions$": {
                "GET": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.ADMIN, "resource": "roles"},
                "PUT": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.ADMIN, "resource": "roles"}
            },
            
            # Permission Management
            r"^/api/permissions$": {
                # Truy cập danh sách quyền cũng yêu cầu ADMIN để giới hạn chỉ Super Admin/Admin
                "GET": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.ADMIN, "resource": "permissions"}
            },
            
            # Company Management
            r"^/api/companies$": {
                "GET": {"module": ModuleType.COMPANY_MANAGEMENT, "action": PermissionType.READ, "resource": "companies"},
                "POST": {"module": ModuleType.COMPANY_MANAGEMENT, "action": PermissionType.CREATE, "resource": "companies"}
            },
            r"^/api/companies/\d+$": {
                "GET": {"module": ModuleType.COMPANY_MANAGEMENT, "action": PermissionType.READ, "resource": "companies"},
                "PUT": {"module": ModuleType.COMPANY_MANAGEMENT, "action": PermissionType.UPDATE, "resource": "companies"},
                "DELETE": {"module": ModuleType.COMPANY_MANAGEMENT, "action": PermissionType.DELETE, "resource": "companies"}
            },
            
            # Tax Management
            r"^/api/tax/search$": {
                "POST": {"module": ModuleType.TAX_MANAGEMENT, "action": PermissionType.READ, "resource": "tax_data"}
            },
            r"^/api/tax/download$": {
                "GET": {"module": ModuleType.TAX_MANAGEMENT, "action": PermissionType.EXPORT, "resource": "tax_data"}
            },
            r"^/api/tax/batch-download$": {
                "POST": {"module": ModuleType.TAX_MANAGEMENT, "action": PermissionType.EXPORT, "resource": "tax_data"}
            },
            
            # Report Management
            r"^/api/reports$": {
                "GET": {"module": ModuleType.REPORT_MANAGEMENT, "action": PermissionType.READ, "resource": "reports"},
                "POST": {"module": ModuleType.REPORT_MANAGEMENT, "action": PermissionType.CREATE, "resource": "reports"}
            },
            r"^/api/reports/\d+/export$": {
                "GET": {"module": ModuleType.REPORT_MANAGEMENT, "action": PermissionType.EXPORT, "resource": "reports"}
            },
            
            # Audit Logs
            r"^/api/audit-logs$": {
                "GET": {"module": ModuleType.SYSTEM_SETTINGS, "action": PermissionType.READ, "resource": "audit_logs"}
            },
            
            # Role Requests
            r"^/api/role-requests$": {
                "GET": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.READ, "resource": "role_requests"},
                "POST": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.CREATE, "resource": "role_requests"}
            },
            r"^/api/role-requests/\d+/approve$": {
                "POST": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.APPROVE, "resource": "role_requests"}
            },
            r"^/api/role-requests/\d+/reject$": {
                "POST": {"module": ModuleType.ROLE_MANAGEMENT, "action": PermissionType.APPROVE, "resource": "role_requests"}
            }
        }
    
    async def dispatch(self, request: Request, call_next):
        # Bỏ qua kiểm tra permission cho một số endpoint
        skip_permission_check = [
            "/api/login",
            "/api/test-login", 
            "/api/register",
            "/api/forgot-password",
            "/api/reset-password",
            "/api/logs",
            "/docs",
            "/openapi.json",
            "/favicon.ico"
        ]
        
        path = request.url.path
        method = request.method
        
        # Bỏ qua kiểm tra cho các endpoint không cần permission
        if any(path.startswith(skip) for skip in skip_permission_check):
            return await call_next(request)
        
        # Lấy session token từ header
        session_token = request.headers.get("Authorization")
        if session_token and session_token.startswith("Bearer "):
            session_token = session_token[7:]  # Remove "Bearer " prefix
        
        if not session_token:
            # Thử lấy từ cookie
            session_token = request.cookies.get("session_token")
        
        if not session_token:
            raise HTTPException(status_code=401, detail="Session token required")
        
        # Validate session
        user_id = permission_service.validate_session(session_token)
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid or expired session")
        
        # Kiểm tra permission cho endpoint
        required_permission = self._get_required_permission(path, method)
        if required_permission:
            has_permission = permission_service.check_permission(
                user_id=user_id,
                module=required_permission["module"],
                action=required_permission["action"],
                resource=required_permission["resource"]
            )
            
            if not has_permission:
                auth_logger.warning(f"Permission denied - User: {user_id}, Path: {path}, Method: {method}")
                raise HTTPException(
                    status_code=403, 
                    detail=f"Insufficient permissions. Required: {required_permission['action']} on {required_permission['resource']}"
                )
        
        # Thêm user_id vào request state để sử dụng trong endpoint
        request.state.user_id = user_id
        
        # Ghi audit log cho các action quan trọng
        if method in ["POST", "PUT", "DELETE"] and required_permission:
            permission_service.log_audit(
                user_id=user_id,
                action=f"{method} {path}",
                resource_type=required_permission["resource"],
                ip_address=request.client.host if request.client else None
            )
        
        response = await call_next(request)
        return response
    
    def _get_required_permission(self, path: str, method: str) -> Dict[str, Any]:
        """
        Lấy permission cần thiết cho endpoint
        """
        for pattern, methods in self.permission_map.items():
            if re.match(pattern, path):
                return methods.get(method)
        return None

# Decorator để kiểm tra permission trong endpoint
def require_permission(module: ModuleType, action: PermissionType, resource: str):
    """
    Decorator để kiểm tra permission trong endpoint
    """
    def decorator(func):
        async def wrapper(*args, **kwargs):
            # Lấy request từ args hoặc kwargs
            request = None
            for arg in args:
                if hasattr(arg, 'state') and hasattr(arg.state, 'user_id'):
                    request = arg
                    break
            
            if not request:
                for value in kwargs.values():
                    if hasattr(value, 'state') and hasattr(value.state, 'user_id'):
                        request = value
                        break
            
            if not request:
                raise HTTPException(status_code=500, detail="Request object not found")
            
            user_id = getattr(request.state, 'user_id', None)
            if not user_id:
                raise HTTPException(status_code=401, detail="User not authenticated")
            
            has_permission = permission_service.check_permission(
                user_id=user_id,
                module=module,
                action=action,
                resource=resource
            )
            
            if not has_permission:
                raise HTTPException(
                    status_code=403,
                    detail=f"Insufficient permissions. Required: {action} on {resource}"
                )
            
            return await func(*args, **kwargs)
        return wrapper
    return decorator 