from fastapi import APIRouter, HTTPException, Request, Depends
from typing import List, Optional
from datetime import datetime
from app.models.permission_models import (
    PermissionCreate, PermissionUpdate, PermissionResponse, 
    ModuleType, PermissionType
)
from app.services.permission_service import permission_service
from app.db.oracle import get_connection
from app.core.logger import auth_logger, db_logger, log_user_activity, log_error

router = APIRouter()

def get_current_user_id(request: Request) -> int:
    # Tạm thời trả về user_id mặc định vì PermissionMiddleware đã bị vô hiệu hóa
    return 169  # ID của admin user

@router.get("/api/permissions")
async def get_permissions(
    request: Request, 
    skip: int = 0, 
    limit: int = 100, 
    module: Optional[ModuleType] = None,
    action: Optional[PermissionType] = None,
    is_active: Optional[bool] = None,
    search: Optional[str] = None
):
    """Lấy danh sách quyền với phân trang và tìm kiếm"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Xây dựng query cơ bản
        base_query = """
            SELECT p.PERMISSION_ID, p.NAME, p.DESCRIPTION, p.MODULE, p.ACTION_NAME, p.RESOURCES,
                   p.IS_ACTIVE, p.CREATED_AT, p.UPDATED_AT,
                   COUNT(rp.role_id) as role_count
            FROM E_TAX.permissions p
            LEFT JOIN E_TAX.role_permissions rp ON p.PERMISSION_ID = rp.permission_id
        """
        
        where_conditions = []
        params = []
        
        if module:
            where_conditions.append("p.MODULE = :{}".format(len(params) + 1))
            params.append(module.value)
        
        if action:
            where_conditions.append("p.ACTION_NAME = :{}".format(len(params) + 1))
            params.append(action.value)
        
        if is_active is not None:
            where_conditions.append("p.IS_ACTIVE = :{}".format(len(params) + 1))
            params.append(1 if is_active else 0)
        
        if search:
            where_conditions.append("(p.NAME LIKE :{} OR p.DESCRIPTION LIKE :{} OR p.RESOURCES LIKE :{})".format(
                len(params) + 1, len(params) + 2, len(params) + 3
            ))
            params.extend([f"%{search}%", f"%{search}%", f"%{search}%"])
        
        if where_conditions:
            base_query += " WHERE " + " AND ".join(where_conditions)
        
        base_query += " GROUP BY p.PERMISSION_ID, p.NAME, p.DESCRIPTION, p.MODULE, p.ACTION_NAME, p.RESOURCES, p.IS_ACTIVE, p.CREATED_AT, p.UPDATED_AT"
        base_query += " ORDER BY p.MODULE, p.ACTION_NAME, p.RESOURCES"
        
        # Thêm phân trang
        paginated_query = f"""
            SELECT * FROM (
                SELECT a.*, ROWNUM rnum FROM (
                    {base_query}
                ) a WHERE ROWNUM <= :{len(params) + 1}
            ) WHERE rnum > :{len(params) + 2}
        """
        params.extend([skip + limit, skip])
        
        cur.execute(paginated_query, params)
        rows = cur.fetchall()
        
        permissions = []
        for row in rows:
            try:
                # Xử lý enum values
                module_value = row[3] if row[3] else "USER_MANAGEMENT"
                action_value = row[4] if row[4] else "READ"
                
                # Kiểm tra xem module và action có hợp lệ không
                if module_value not in [m.value for m in ModuleType]:
                    module_value = "USER_MANAGEMENT"
                if action_value not in [a.value for a in PermissionType]:
                    action_value = "READ"
                
                permissions.append(PermissionResponse(
                    id=row[0],
                    name=row[1],
                    description=row[2],
                    module=ModuleType(module_value),
                    action=PermissionType(action_value),
                    resource=row[5],
                    is_active=bool(row[6]),
                    created_at=row[7],
                    updated_at=row[8],
                    role_count=row[9]
                ))
            except Exception as e:
                print(f"Error processing row {row}: {e}")
                continue
        
        # Lấy tổng số records
        count_query = "SELECT COUNT(*) FROM E_TAX.permissions p"
        if where_conditions:
            count_query += " WHERE " + " AND ".join(where_conditions)
        
        cur.execute(count_query, params[:-2] if len(params) > 2 else [])
        total_count = cur.fetchone()[0]
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "get_permissions", {
            "skip": skip, "limit": limit, "module": module.value if module else None,
            "action": action.value if action else None, "is_active": is_active, "search": search,
            "result_count": len(permissions)
        })
        
        return {
            "data": permissions,
            "total": total_count,
            "skip": skip,
            "limit": limit,
            "page": (skip // limit) + 1,
            "total_pages": (total_count + limit - 1) // limit
        }
        
    except Exception as e:
        log_error(e, "get_permissions", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi lấy danh sách quyền")
    finally:
        cur.close()
        conn.close()

@router.post("/api/permissions", response_model=PermissionResponse)
async def create_permission(permission_data: PermissionCreate, request: Request):
    """Tạo quyền mới"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Kiểm tra quyền đã tồn tại
        cur.execute("""
            SELECT PERMISSION_ID FROM E_TAX.permissions 
            WHERE MODULE = :1 AND ACTION_NAME = :2 AND RESOURCES = :3
        """, (permission_data.module.value, permission_data.action.value, permission_data.resource))
        if cur.fetchone():
            raise HTTPException(status_code=400, detail="Quyền đã tồn tại")
        
        # Tạo quyền mới
        cur.execute("""
            INSERT INTO E_TAX.permissions (NAME, DESCRIPTION, MODULE, ACTION_NAME, RESOURCES, IS_ACTIVE, CREATED_AT, UPDATED_AT)
            VALUES (:1, :2, :3, :4, :5, :6, SYSDATE, SYSDATE)
            RETURNING PERMISSION_ID INTO :7
        """, (
            permission_data.name, permission_data.description, 
            permission_data.module.value, permission_data.action.value, 
            permission_data.resource, 1, None
        ))
        
        permission_id = cur.fetchone()[0]
        conn.commit()
        
        # Lấy thông tin quyền vừa tạo
        cur.execute("""
            SELECT p.PERMISSION_ID, p.NAME, p.DESCRIPTION, p.MODULE, p.ACTION_NAME, p.RESOURCES,
                   p.IS_ACTIVE, p.CREATED_AT, p.UPDATED_AT,
                   COUNT(rp.role_id) as role_count
            FROM E_TAX.permissions p
            LEFT JOIN E_TAX.role_permissions rp ON p.PERMISSION_ID = rp.permission_id
            WHERE p.PERMISSION_ID = :1
            GROUP BY p.PERMISSION_ID, p.NAME, p.DESCRIPTION, p.MODULE, p.ACTION_NAME, p.RESOURCES, p.IS_ACTIVE, p.CREATED_AT, p.UPDATED_AT
        """, (permission_id,))
        
        row = cur.fetchone()
        permission = PermissionResponse(
            id=row[0],
            name=row[1],
            description=row[2],
            module=row[3],
            action=row[4],
            resource=row[5],
            is_active=bool(row[6]),
            created_at=row[7],
            updated_at=row[8],
            role_count=row[9]
        )
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "create_permission", {
            "permission_id": permission_id,
            "permission_name": permission_data.name,
            "module": permission_data.module.value,
            "action": permission_data.action.value,
            "resource": permission_data.resource
        })
        
        return permission
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "create_permission", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi tạo quyền")
    finally:
        cur.close()
        conn.close()

@router.get("/api/permissions/{permission_id}", response_model=PermissionResponse)
async def get_permission(permission_id: int, request: Request):
    """Lấy thông tin chi tiết quyền"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        cur.execute("""
            SELECT p.PERMISSION_ID, p.NAME, p.DESCRIPTION, p.MODULE, p.ACTION_NAME, p.RESOURCES,
                   p.IS_ACTIVE, p.CREATED_AT, p.UPDATED_AT,
                   COUNT(rp.role_id) as role_count
            FROM E_TAX.permissions p
            LEFT JOIN E_TAX.role_permissions rp ON p.PERMISSION_ID = rp.permission_id
            WHERE p.PERMISSION_ID = :1
            GROUP BY p.PERMISSION_ID, p.NAME, p.DESCRIPTION, p.MODULE, p.ACTION_NAME, p.RESOURCES, p.IS_ACTIVE, p.CREATED_AT, p.UPDATED_AT
        """, (permission_id,))
        
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Quyền không tồn tại")
        
        permission = PermissionResponse(
            id=row[0],
            name=row[1],
            description=row[2],
            module=row[3],
            action=row[4],
            resource=row[5],
            is_active=bool(row[6]),
            created_at=row[7],
            updated_at=row[8],
            role_count=row[9]
        )
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "get_permission", {"permission_id": permission_id})
        
        return permission
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "get_permission", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi lấy thông tin quyền")
    finally:
        cur.close()
        conn.close()

@router.put("/api/permissions/{permission_id}", response_model=PermissionResponse)
async def update_permission(permission_id: int, permission_data: PermissionUpdate, request: Request):
    """Cập nhật thông tin quyền"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Kiểm tra quyền tồn tại
        cur.execute("SELECT PERMISSION_ID FROM E_TAX.permissions WHERE PERMISSION_ID = :1", (permission_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Quyền không tồn tại")
        
        # Kiểm tra quyền đã tồn tại (nếu thay đổi module/action/resource)
        if permission_data.module or permission_data.action or permission_data.resource:
            module = permission_data.module.value if permission_data.module else None
            action = permission_data.action.value if permission_data.action else None
            resource = permission_data.resource
            
            # Lấy thông tin hiện tại nếu không cung cấp
            if not all([module, action, resource]):
                cur.execute("SELECT MODULE, ACTION_NAME, RESOURCES FROM E_TAX.permissions WHERE PERMISSION_ID = :1", (permission_id,))
                current_data = cur.fetchone()
                module = module or current_data[0]
                action = action or current_data[1]
                resource = resource or current_data[2]
            
            cur.execute("""
                SELECT PERMISSION_ID FROM E_TAX.permissions 
                WHERE MODULE = :1 AND ACTION_NAME = :2 AND RESOURCES = :3 AND PERMISSION_ID != :4
            """, (module, action, resource, permission_id))
            if cur.fetchone():
                raise HTTPException(status_code=400, detail="Quyền đã tồn tại")
        
        # Cập nhật quyền
        update_fields = []
        params = []
        
        if permission_data.name is not None:
            update_fields.append("NAME = :{}".format(len(params) + 1))
            params.append(permission_data.name)
        
        if permission_data.description is not None:
            update_fields.append("DESCRIPTION = :{}".format(len(params) + 1))
            params.append(permission_data.description)
        
        if permission_data.module is not None:
            update_fields.append("MODULE = :{}".format(len(params) + 1))
            params.append(permission_data.module.value)
        
        if permission_data.action is not None:
            update_fields.append("ACTION_NAME = :{}".format(len(params) + 1))
            params.append(permission_data.action.value)
        
        if permission_data.resource is not None:
            update_fields.append("RESOURCES = :{}".format(len(params) + 1))
            params.append(permission_data.resource)
        
        if permission_data.is_active is not None:
            update_fields.append("IS_ACTIVE = :{}".format(len(params) + 1))
            params.append(1 if permission_data.is_active else 0)
        
        if update_fields:
            update_fields.append("UPDATED_AT = SYSDATE")
            params.append(permission_id)
            
            query = f"UPDATE E_TAX.permissions SET {', '.join(update_fields)} WHERE PERMISSION_ID = :{len(params)}"
            cur.execute(query, params)
            conn.commit()
        
        # Lấy thông tin quyền đã cập nhật
        cur.execute("""
            SELECT p.PERMISSION_ID, p.NAME, p.DESCRIPTION, p.MODULE, p.ACTION_NAME, p.RESOURCES,
                   p.IS_ACTIVE, p.CREATED_AT, p.UPDATED_AT,
                   COUNT(rp.role_id) as role_count
            FROM E_TAX.permissions p
            LEFT JOIN E_TAX.role_permissions rp ON p.PERMISSION_ID = rp.permission_id
            WHERE p.PERMISSION_ID = :1
            GROUP BY p.PERMISSION_ID, p.NAME, p.DESCRIPTION, p.MODULE, p.ACTION_NAME, p.RESOURCES, p.IS_ACTIVE, p.CREATED_AT, p.UPDATED_AT
        """, (permission_id,))
        
        row = cur.fetchone()
        permission = PermissionResponse(
            id=row[0],
            name=row[1],
            description=row[2],
            module=row[3],
            action=row[4],
            resource=row[5],
            is_active=bool(row[6]),
            created_at=row[7],
            updated_at=row[8],
            role_count=row[9]
        )
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "update_permission", {
            "permission_id": permission_id,
            "updated_fields": list(permission_data.dict(exclude_unset=True).keys())
        })
        
        return permission
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "update_permission", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi cập nhật quyền")
    finally:
        cur.close()
        conn.close()

@router.delete("/api/permissions/{permission_id}")
async def delete_permission(permission_id: int, request: Request):
    """Xóa quyền"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Kiểm tra quyền tồn tại
        cur.execute("SELECT NAME FROM E_TAX.permissions WHERE PERMISSION_ID = :1", (permission_id,))
        permission_row = cur.fetchone()
        if not permission_row:
            raise HTTPException(status_code=404, detail="Quyền không tồn tại")
        
        permission_name = permission_row[0]
        
        # Kiểm tra có vai trò nào đang sử dụng quyền này không
        cur.execute("SELECT COUNT(*) FROM E_TAX.role_permissions WHERE permission_id = :1", (permission_id,))
        role_count = cur.fetchone()[0]
        if role_count > 0:
            raise HTTPException(
                status_code=400, 
                detail=f"Không thể xóa quyền '{permission_name}' vì đang có {role_count} vai trò sử dụng"
            )
        
        # Xóa quyền
        cur.execute("DELETE FROM E_TAX.permissions WHERE PERMISSION_ID = :1", (permission_id,))
        conn.commit()
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "delete_permission", {
            "permission_id": permission_id,
            "permission_name": permission_name
        })
        
        return {"message": f"Đã xóa quyền '{permission_name}' thành công"}
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "delete_permission", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi xóa quyền")
    finally:
        cur.close()
        conn.close()

@router.get("/api/permissions/modules")
async def get_available_modules(request: Request):
    """Lấy danh sách các module có sẵn"""
    try:
        modules = [
            {"value": module.value, "label": module.value.replace("_", " ").title()}
            for module in ModuleType
        ]
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "get_available_modules")
        
        return {"modules": modules}
        
    except Exception as e:
        log_error(e, "get_available_modules", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi lấy danh sách module") 