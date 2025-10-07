from fastapi import APIRouter, HTTPException, Request, Depends
from typing import List, Optional
from datetime import datetime
from app.models.permission_models import (
    RoleCreate, RoleUpdate, RoleResponse, RolePermissionAssignment,
    RolePermissionResponse, RoleCloneRequest, RoleDashboardStats
)
from app.services.permission_service import permission_service
from app.db.oracle import get_connection
from app.core.logger import auth_logger, db_logger, log_user_activity, log_error
import uuid

router = APIRouter()

def get_current_user_id(request: Request) -> int:
    # Tạm thời trả về user_id mặc định vì PermissionMiddleware đã bị vô hiệu hóa
    return 169  # ID của admin user

@router.get("/api/roles")
async def get_roles(
    request: Request, 
    skip: int = 0, 
    limit: int = 100, 
    is_active: Optional[bool] = None,
    search: Optional[str] = None
):
    """Lấy danh sách vai trò với phân trang và tìm kiếm"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Xây dựng query cơ bản
        base_query = """
            SELECT r.role_id, r.name, r.description, r.is_active, 
                   r.created_at, r.updated_at,
                   COUNT(ur.user_id) as user_count,
                   COUNT(rp.permission_id) as permission_count
            FROM E_TAX.roles r
            LEFT JOIN E_TAX.user_roles ur ON r.role_id = ur.role_id
            LEFT JOIN E_TAX.role_permissions rp ON r.role_id = rp.role_id
        """
        
        where_conditions = []
        params = []
        
        if is_active is not None:
            where_conditions.append("r.is_active = :1")
            params.append(1 if is_active else 0)
        
        if search:
            where_conditions.append("(r.name LIKE :{} OR r.description LIKE :{})".format(
                len(params) + 1, len(params) + 1
            ))
            params.append(f"%{search}%")
            params.append(f"%{search}%")
        
        if where_conditions:
            base_query += " WHERE " + " AND ".join(where_conditions)
        
        base_query += " GROUP BY r.role_id, r.name, r.description, r.is_active, r.created_at, r.updated_at"
        base_query += " ORDER BY r.created_at DESC"
        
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
        
        roles = []
        for row in rows:
            roles.append(RoleResponse(
                id=row[0],
                name=row[1],
                description=row[2],
                is_active=bool(row[3]),
                created_at=row[4],
                updated_at=row[5],
                user_count=row[6],
                permission_count=row[7]
            ))
        
        # Lấy tổng số records
        count_query = "SELECT COUNT(*) FROM E_TAX.roles r"
        if where_conditions:
            count_query += " WHERE " + " AND ".join(where_conditions)
        
        cur.execute(count_query, params[:-2] if len(params) > 2 else [])
        total_count = cur.fetchone()[0]
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "get_roles", {
            "skip": skip, "limit": limit, "is_active": is_active, "search": search,
            "result_count": len(roles)
        })
        
        return {
            "data": roles,
            "total": total_count,
            "skip": skip,
            "limit": limit,
            "page": (skip // limit) + 1,
            "total_pages": (total_count + limit - 1) // limit
        }
        
    except Exception as e:
        log_error(e, "get_roles", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi lấy danh sách vai trò")
    finally:
        cur.close()
        conn.close()

@router.post("/api/roles", response_model=RoleResponse)
async def create_role(role_data: RoleCreate, request: Request):
    """Tạo vai trò mới"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Kiểm tra tên vai trò đã tồn tại
        cur.execute("SELECT role_id FROM E_TAX.roles WHERE name = :1", (role_data.name,))
        if cur.fetchone():
            raise HTTPException(status_code=400, detail="Tên vai trò đã tồn tại")
        
        # Tạo vai trò mới
        cur.execute("""
            INSERT INTO E_TAX.roles (name, description, is_active, created_at, updated_at)
            VALUES (:1, :2, :3, SYSTIMESTAMP, SYSTIMESTAMP)
            RETURNING role_id INTO :4
        """, (role_data.name, role_data.description, 1, None))
        
        role_id = cur.fetchone()[0]
        conn.commit()
        
        # Lấy thông tin vai trò vừa tạo
        cur.execute("""
            SELECT r.role_id, r.name, r.description, r.is_active, r.created_at, r.updated_at,
                   COUNT(ur.user_id) as user_count,
                   COUNT(rp.permission_id) as permission_count
            FROM E_TAX.roles r
            LEFT JOIN E_TAX.user_roles ur ON r.role_id = ur.role_id
            LEFT JOIN E_TAX.role_permissions rp ON r.role_id = rp.role_id
            WHERE r.role_id = :1
            GROUP BY r.role_id, r.name, r.description, r.is_active, r.created_at, r.updated_at
        """, (role_id,))
        
        row = cur.fetchone()
        role = RoleResponse(
            id=row[0],
            name=row[1],
            description=row[2],
            is_active=bool(row[3]),
            created_at=row[4],
            updated_at=row[5],
            user_count=row[6],
            permission_count=row[7]
        )
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "create_role", {
            "role_id": role_id,
            "role_name": role_data.name,
            "role_description": role_data.description
        })
        
        return role
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "create_role", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi tạo vai trò")
    finally:
        cur.close()
        conn.close()

@router.get("/api/roles/{role_id}", response_model=RoleResponse)
async def get_role(role_id: int, request: Request):
    """Lấy thông tin chi tiết vai trò"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        cur.execute("""
            SELECT r.role_id, r.name, r.description, r.is_active, r.created_at, r.updated_at,
                   COUNT(ur.user_id) as user_count,
                   COUNT(rp.permission_id) as permission_count
            FROM E_TAX.roles r
            LEFT JOIN E_TAX.user_roles ur ON r.role_id = ur.role_id
            LEFT JOIN E_TAX.role_permissions rp ON r.role_id = rp.role_id
            WHERE r.role_id = :1
            GROUP BY r.role_id, r.name, r.description, r.is_active, r.created_at, r.updated_at
        """, (role_id,))
        
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Vai trò không tồn tại")
        
        role = RoleResponse(
            id=row[0],
            name=row[1],
            description=row[2],
            is_active=bool(row[3]),
            created_at=row[4],
            updated_at=row[5],
            user_count=row[6],
            permission_count=row[7]
        )
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "get_role", {"role_id": role_id})
        
        return role
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "get_role", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi lấy thông tin vai trò")
    finally:
        cur.close()
        conn.close()

@router.put("/api/roles/{role_id}", response_model=RoleResponse)
async def update_role(role_id: int, role_data: RoleUpdate, request: Request):
    """Cập nhật thông tin vai trò"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Kiểm tra vai trò tồn tại
        cur.execute("SELECT role_id FROM E_TAX.roles WHERE role_id = :1", (role_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Vai trò không tồn tại")
        
        # Kiểm tra tên vai trò đã tồn tại (nếu thay đổi tên)
        if role_data.name:
            cur.execute("SELECT role_id FROM E_TAX.roles WHERE name = :1 AND role_id != :2", (role_data.name, role_id))
            if cur.fetchone():
                raise HTTPException(status_code=400, detail="Tên vai trò đã tồn tại")
        
        # Cập nhật vai trò
        update_fields = []
        params = []
        
        if role_data.name is not None:
            update_fields.append("name = :{}".format(len(params) + 1))
            params.append(role_data.name)
        
        if role_data.description is not None:
            update_fields.append("description = :{}".format(len(params) + 1))
            params.append(role_data.description)
        
        if role_data.is_active is not None:
            update_fields.append("is_active = :{}".format(len(params) + 1))
            params.append(1 if role_data.is_active else 0)
        
        if update_fields:
            update_fields.append("updated_at = SYSTIMESTAMP")
            params.append(role_id)
            
            query = f"UPDATE E_TAX.roles SET {', '.join(update_fields)} WHERE role_id = :{len(params)}"
            cur.execute(query, params)
            conn.commit()
        
        # Lấy thông tin vai trò đã cập nhật
        cur.execute("""
            SELECT r.role_id, r.name, r.description, r.is_active, r.created_at, r.updated_at,
                   COUNT(ur.user_id) as user_count,
                   COUNT(rp.permission_id) as permission_count
            FROM E_TAX.roles r
            LEFT JOIN E_TAX.user_roles ur ON r.role_id = ur.role_id
            LEFT JOIN E_TAX.role_permissions rp ON r.role_id = rp.role_id
            WHERE r.role_id = :1
            GROUP BY r.role_id, r.name, r.description, r.is_active, r.created_at, r.updated_at
        """, (role_id,))
        
        row = cur.fetchone()
        role = RoleResponse(
            id=row[0],
            name=row[1],
            description=row[2],
            is_active=bool(row[3]),
            created_at=row[4],
            updated_at=row[5],
            user_count=row[6],
            permission_count=row[7]
        )
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "update_role", {
            "role_id": role_id,
            "updated_fields": list(role_data.dict(exclude_unset=True).keys())
        })
        
        return role
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "update_role", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi cập nhật vai trò")
    finally:
        cur.close()
        conn.close()

@router.delete("/api/roles/{role_id}")
async def delete_role(role_id: int, request: Request):
    """Xóa vai trò"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Kiểm tra vai trò tồn tại
        cur.execute("SELECT name FROM E_TAX.roles WHERE role_id = :1", (role_id,))
        role_row = cur.fetchone()
        if not role_row:
            raise HTTPException(status_code=404, detail="Vai trò không tồn tại")
        
        role_name = role_row[0]
        
        # Kiểm tra có người dùng nào đang sử dụng vai trò này không
        cur.execute("SELECT COUNT(*) FROM E_TAX.user_roles WHERE role_id = :1", (role_id,))
        user_count = cur.fetchone()[0]
        if user_count > 0:
            raise HTTPException(
                status_code=400, 
                detail=f"Không thể xóa vai trò '{role_name}' vì đang có {user_count} người dùng sử dụng"
            )
        
        # Xóa các quyền của vai trò
        cur.execute("DELETE FROM E_TAX.role_permissions WHERE role_id = :1", (role_id,))
        
        # Xóa vai trò
        cur.execute("DELETE FROM E_TAX.roles WHERE role_id = :1", (role_id,))
        conn.commit()
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "delete_role", {
            "role_id": role_id,
            "role_name": role_name
        })
        
        return {"message": f"Đã xóa vai trò '{role_name}' thành công"}
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "delete_role", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi xóa vai trò")
    finally:
        cur.close()
        conn.close()

@router.post("/api/roles/{role_id}/clone", response_model=RoleResponse)
async def clone_role(role_id: int, clone_data: RoleCloneRequest, request: Request):
    """Nhân bản vai trò"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Kiểm tra vai trò gốc tồn tại
        cur.execute("SELECT name, description FROM E_TAX.roles WHERE role_id = :1", (role_id,))
        original_role = cur.fetchone()
        if not original_role:
            raise HTTPException(status_code=404, detail="Vai trò gốc không tồn tại")
        
        original_name, original_description = original_role
        
        # Kiểm tra tên vai trò mới đã tồn tại
        cur.execute("SELECT role_id FROM E_TAX.roles WHERE name = :1", (clone_data.name,))
        if cur.fetchone():
            raise HTTPException(status_code=400, detail="Tên vai trò đã tồn tại")
        
        # Tạo vai trò mới
        new_description = clone_data.description or f"Bản sao của {original_name}"
        cur.execute("""
            INSERT INTO E_TAX.roles (name, description, is_active, created_at, updated_at)
            VALUES (:1, :2, :3, SYSTIMESTAMP, SYSTIMESTAMP)
            RETURNING role_id INTO :4
        """, (clone_data.name, new_description, 1, None))
        
        new_role_id = cur.fetchone()[0]
        
        # Sao chép quyền từ vai trò gốc
        if clone_data.copy_permissions:
            cur.execute("""
                INSERT INTO E_TAX.role_permissions (role_id, permission_id, created_at)
                SELECT :1, permission_id, SYSTIMESTAMP
                FROM E_TAX.role_permissions
                WHERE role_id = :2
            """, (new_role_id, role_id))
        
        conn.commit()
        
        # Lấy thông tin vai trò mới
        cur.execute("""
            SELECT r.role_id, r.name, r.description, r.is_active, r.created_at, r.updated_at,
                   COUNT(ur.user_id) as user_count,
                   COUNT(rp.permission_id) as permission_count
            FROM E_TAX.roles r
            LEFT JOIN E_TAX.user_roles ur ON r.role_id = ur.role_id
            LEFT JOIN E_TAX.role_permissions rp ON r.role_id = rp.role_id
            WHERE r.role_id = :1
            GROUP BY r.role_id, r.name, r.description, r.is_active, r.created_at, r.updated_at
        """, (new_role_id,))
        
        row = cur.fetchone()
        role = RoleResponse(
            id=row[0],
            name=row[1],
            description=row[2],
            is_active=bool(row[3]),
            created_at=row[4],
            updated_at=row[5],
            user_count=row[6],
            permission_count=row[7]
        )
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "clone_role", {
            "original_role_id": role_id,
            "original_role_name": original_name,
            "new_role_id": new_role_id,
            "new_role_name": clone_data.name,
            "copy_permissions": clone_data.copy_permissions
        })
        
        return role
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "clone_role", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi nhân bản vai trò")
    finally:
        cur.close()
        conn.close()

@router.get("/api/roles/{role_id}/permissions", response_model=List[RolePermissionResponse])
async def get_role_permissions(role_id: int, request: Request):
    """Lấy danh sách quyền của vai trò"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Kiểm tra vai trò tồn tại
        cur.execute("SELECT name FROM E_TAX.roles WHERE role_id = :1", (role_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Vai trò không tồn tại")
        
        cur.execute("""
            SELECT p.PERMISSION_ID, p.NAME, p.DESCRIPTION, p.MODULE, p.ACTION_NAME, p.RESOURCES,
                   p.IS_ACTIVE, rp.created_at
            FROM E_TAX.permissions p
            INNER JOIN E_TAX.role_permissions rp ON p.PERMISSION_ID = rp.permission_id
            WHERE rp.role_id = :1
            ORDER BY p.MODULE, p.ACTION_NAME, p.RESOURCES
        """, (role_id,))
        
        permissions = []
        for row in cur.fetchall():
            permissions.append(RolePermissionResponse(
                permission_id=row[0],
                permission_name=row[1],
                permission_description=row[2],
                module=row[3],
                action=row[4],
                resource=row[5],
                is_active=bool(row[6]),
                assigned_at=row[7]
            ))
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "get_role_permissions", {
            "role_id": role_id,
            "permission_count": len(permissions)
        })
        
        return permissions
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "get_role_permissions", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi lấy danh sách quyền của vai trò")
    finally:
        cur.close()
        conn.close()

@router.post("/api/roles/{role_id}/permissions")
async def assign_permission_to_role(role_id: int, permission_assignment: RolePermissionAssignment, request: Request):
    """Gán quyền cho vai trò"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Kiểm tra vai trò tồn tại
        cur.execute("SELECT name FROM E_TAX.roles WHERE role_id = :1", (role_id,))
        role_row = cur.fetchone()
        if not role_row:
            raise HTTPException(status_code=404, detail="Vai trò không tồn tại")
        role_name = role_row[0]
        
        # Kiểm tra quyền tồn tại
        cur.execute("SELECT NAME FROM E_TAX.permissions WHERE PERMISSION_ID = :1", (permission_assignment.permission_id,))
        permission_row = cur.fetchone()
        if not permission_row:
            raise HTTPException(status_code=404, detail="Quyền không tồn tại")
        permission_name = permission_row[0]
        
        # Kiểm tra quyền đã được gán chưa
        cur.execute("""
            SELECT role_permission_id FROM E_TAX.role_permissions 
            WHERE role_id = :1 AND permission_id = :2
        """, (role_id, permission_assignment.permission_id))
        if cur.fetchone():
            raise HTTPException(status_code=400, detail="Quyền đã được gán cho vai trò này")
        
        # Gán quyền
        cur.execute("""
            INSERT INTO E_TAX.role_permissions (role_id, permission_id, created_at)
            VALUES (:1, :2, SYSTIMESTAMP)
        """, (role_id, permission_assignment.permission_id))
        conn.commit()
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "assign_permission_to_role", {
            "role_id": role_id,
            "role_name": role_name,
            "permission_id": permission_assignment.permission_id,
            "permission_name": permission_name
        })
        
        return {"message": f"Đã gán quyền '{permission_name}' cho vai trò '{role_name}' thành công"}
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "assign_permission_to_role", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi gán quyền cho vai trò")
    finally:
        cur.close()
        conn.close()

@router.delete("/api/roles/{role_id}/permissions/{permission_id}")
async def remove_permission_from_role(role_id: int, permission_id: int, request: Request):
    """Xóa quyền khỏi vai trò"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Kiểm tra vai trò tồn tại
        cur.execute("SELECT name FROM E_TAX.roles WHERE role_id = :1", (role_id,))
        role_row = cur.fetchone()
        if not role_row:
            raise HTTPException(status_code=404, detail="Vai trò không tồn tại")
        role_name = role_row[0]
        
        # Kiểm tra quyền tồn tại
        cur.execute("SELECT NAME FROM E_TAX.permissions WHERE PERMISSION_ID = :1", (permission_id,))
        permission_row = cur.fetchone()
        if not permission_row:
            raise HTTPException(status_code=404, detail="Quyền không tồn tại")
        permission_name = permission_row[0]
        
        # Kiểm tra quyền đã được gán chưa
        cur.execute("""
            SELECT role_permission_id FROM E_TAX.role_permissions 
            WHERE role_id = :1 AND permission_id = :2
        """, (role_id, permission_id))
        if not cur.fetchone():
            raise HTTPException(status_code=400, detail="Quyền chưa được gán cho vai trò này")
        
        # Xóa quyền
        cur.execute("""
            DELETE FROM E_TAX.role_permissions 
            WHERE role_id = :1 AND permission_id = :2
        """, (role_id, permission_id))
        conn.commit()
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "remove_permission_from_role", {
            "role_id": role_id,
            "role_name": role_name,
            "permission_id": permission_id,
            "permission_name": permission_name
        })
        
        return {"message": f"Đã xóa quyền '{permission_name}' khỏi vai trò '{role_name}' thành công"}
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "remove_permission_from_role", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi xóa quyền khỏi vai trò")
    finally:
        cur.close()
        conn.close()

@router.get("/api/dashboard/role-stats", response_model=RoleDashboardStats)
async def get_role_dashboard_stats(request: Request):
    """Lấy thống kê vai trò cho dashboard"""
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Tổng số vai trò
        cur.execute("SELECT COUNT(*) FROM E_TAX.roles")
        total_roles = cur.fetchone()[0]
        
        # Số vai trò đang hoạt động
        cur.execute("SELECT COUNT(*) FROM E_TAX.roles WHERE is_active = 1")
        active_roles = cur.fetchone()[0]
        
        # Số vai trò không hoạt động
        inactive_roles = total_roles - active_roles
        
        # Vai trò có nhiều người dùng nhất
        cur.execute("""
            SELECT r.name, COUNT(ur.user_id) as user_count
            FROM E_TAX.roles r
            LEFT JOIN E_TAX.user_roles ur ON r.role_id = ur.role_id
            GROUP BY r.role_id, r.name
            ORDER BY user_count DESC
            FETCH FIRST 5 ROWS ONLY
        """)
        top_roles = [{"name": row[0], "user_count": row[1]} for row in cur.fetchall()]
        
        # Vai trò có nhiều quyền nhất
        cur.execute("""
            SELECT r.name, COUNT(rp.permission_id) as permission_count
            FROM E_TAX.roles r
            LEFT JOIN E_TAX.role_permissions rp ON r.role_id = rp.role_id
            GROUP BY r.role_id, r.name
            ORDER BY permission_count DESC
            FETCH FIRST 5 ROWS ONLY
        """)
        top_permission_roles = [{"name": row[0], "permission_count": row[1]} for row in cur.fetchall()]
        
        # Vai trò được tạo gần đây
        cur.execute("""
            SELECT name, created_at
            FROM E_TAX.roles
            ORDER BY created_at DESC
            FETCH FIRST 5 ROWS ONLY
        """)
        recent_roles = [{"name": row[0], "created_at": row[1]} for row in cur.fetchall()]
        
        stats = RoleDashboardStats(
            total_roles=total_roles,
            active_roles=active_roles,
            inactive_roles=inactive_roles,
            top_roles=top_roles,
            top_permission_roles=top_permission_roles,
            recent_roles=recent_roles
        )
        
        # Log hoạt động
        current_user_id = get_current_user_id(request)
        log_user_activity(current_user_id, "get_role_dashboard_stats")
        
        return stats
        
    except Exception as e:
        log_error(e, "get_role_dashboard_stats", get_current_user_id(request))
        raise HTTPException(status_code=500, detail="Lỗi khi lấy thống kê vai trò")
    finally:
        cur.close()
        conn.close() 