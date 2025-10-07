from pydantic import BaseModel, EmailStr
from typing import List, Optional
from datetime import datetime
from enum import Enum

class UserStatus(str, Enum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"
    LOCKED = "LOCKED"
    PENDING = "PENDING"

class PermissionType(str, Enum):
    CREATE = "CREATE"
    READ = "READ"
    UPDATE = "UPDATE"
    DELETE = "DELETE"
    APPROVE = "APPROVE"
    EXPORT = "EXPORT"
    IMPORT = "IMPORT"
    ADMIN = "ADMIN"

class ModuleType(str, Enum):
    USER_MANAGEMENT = "USER_MANAGEMENT"
    ROLE_MANAGEMENT = "ROLE_MANAGEMENT"
    TAX_MANAGEMENT = "TAX_MANAGEMENT"
    COMPANY_MANAGEMENT = "COMPANY_MANAGEMENT"
    REPORT_MANAGEMENT = "REPORT_MANAGEMENT"
    SYSTEM_SETTINGS = "SYSTEM_SETTINGS"

# User Models
class UserBase(BaseModel):
    username: str
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    status: UserStatus = UserStatus.ACTIVE

class UserCreate(UserBase):
    password: str
    role_ids: List[int] = []

class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    phone: Optional[str] = None
    status: Optional[UserStatus] = None
    role_ids: Optional[List[int]] = None

class UserResponse(UserBase):
    id: int
    created_at: datetime
    updated_at: datetime
    roles: List['RoleResponse'] = []
    
    class Config:
        from_attributes = True

# Role Models
class RoleBase(BaseModel):
    name: str
    description: Optional[str] = None
    is_active: bool = True

class RoleCreate(RoleBase):
    permission_ids: List[int] = []

class RoleUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None
    permission_ids: Optional[List[int]] = None

class RoleResponse(RoleBase):
    id: int
    created_at: datetime
    updated_at: datetime
    permissions: List['PermissionResponse'] = []
    user_count: int = 0
    
    class Config:
        from_attributes = True

# Permission Models
class PermissionBase(BaseModel):
    name: str
    description: Optional[str] = None
    module: ModuleType
    action: PermissionType
    resource: str  # e.g., "users", "companies", "tax_reports"
    is_active: bool = True

class PermissionCreate(PermissionBase):
    pass

class PermissionUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    module: Optional[ModuleType] = None
    action: Optional[PermissionType] = None
    resource: Optional[str] = None
    is_active: Optional[bool] = None

class PermissionResponse(PermissionBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    role_count: int = 0
    
    class Config:
        from_attributes = True

# User-Role Assignment Models
class UserRoleAssignment(BaseModel):
    user_id: int
    role_id: int
    assigned_by: int
    expires_at: Optional[datetime] = None

class UserRoleResponse(BaseModel):
    id: int
    user_id: int
    role_id: int
    role_name: str
    assigned_by: int
    assigned_by_name: str
    assigned_at: datetime
    expires_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

# Role-Permission Assignment Models
class RolePermissionAssignment(BaseModel):
    role_id: int
    permission_id: int

class RolePermissionResponse(BaseModel):
    id: int
    role_id: int
    permission_id: int
    role_name: str
    permission_name: str
    created_at: datetime
    
    class Config:
        from_attributes = True

# Permission Check Models
class PermissionCheck(BaseModel):
    user_id: int
    module: ModuleType
    action: PermissionType
    resource: str

class PermissionCheckResponse(BaseModel):
    has_permission: bool
    message: Optional[str] = None

# Audit Log Models
class AuditLogBase(BaseModel):
    user_id: int
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    details: Optional[dict] = None
    ip_address: Optional[str] = None

class AuditLogCreate(AuditLogBase):
    pass

class AuditLogResponse(AuditLogBase):
    id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

# Role Request Models
class RoleRequestStatus(str, Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"

class RoleRequestBase(BaseModel):
    user_id: int
    role_id: int
    reason: str
    requested_by: int

class RoleRequestCreate(RoleRequestBase):
    pass

class RoleRequestUpdate(BaseModel):
    status: RoleRequestStatus
    approved_by: Optional[int] = None
    comments: Optional[str] = None

class RoleRequestResponse(RoleRequestBase):
    id: int
    status: RoleRequestStatus
    requested_at: datetime
    approved_at: Optional[datetime] = None
    approved_by: Optional[int] = None
    approved_by_name: Optional[str] = None
    comments: Optional[str] = None
    role_name: str
    user_name: str
    
    class Config:
        from_attributes = True

# Role Clone Models
class RoleCloneRequest(BaseModel):
    new_name: str
    new_description: Optional[str] = None
    include_permissions: bool = True

# Dashboard Models
class UserDashboardStats(BaseModel):
    total_users: int
    active_users: int
    locked_users: int
    pending_users: int
    recent_logins: List[dict] = []

class RoleDashboardStats(BaseModel):
    total_roles: int
    active_roles: int
    total_permissions: int
    recent_role_changes: List[dict] = []

class PermissionDashboardStats(BaseModel):
    total_permissions: int
    active_permissions: int
    permissions_by_module: List[dict] = []
    recent_permission_changes: List[dict] = []

# Update forward references
UserResponse.model_rebuild()
RoleResponse.model_rebuild()
PermissionResponse.model_rebuild() 