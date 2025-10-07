from fastapi import APIRouter, HTTPException, Depends, Request
from app.core.logger import auth_logger, log_user_activity, log_error
from app.db.oracle import get_connection
from passlib.hash import bcrypt
import oracledb

router = APIRouter()

def get_current_user_id(request: Request) -> int:
    """Lấy user_id đang đăng nhập từ middleware; fallback admin (169) khi tắt middleware."""
    try:
        uid = getattr(request.state, "user_id", None)
        if uid is not None:
            return int(uid)
    except Exception:
        pass
    return 169

def _get_user_roles(cur, user_id: int):
    """Fetch roles of a user as a list of dicts {id, name}."""
    try:
        cur.execute(
            """
            SELECT r.role_id, r.name
            FROM E_TAX.roles r
            INNER JOIN E_TAX.user_roles ur ON r.role_id = ur.role_id
            WHERE ur.user_id = :1
            ORDER BY r.name
            """,
            (user_id,),
        )
        return [{"id": row[0], "name": row[1]} for row in cur.fetchall()]
    except Exception:
        return []

def _set_user_roles(cur, user_id: int, role_ids, assigned_by: int | None = None):
    """Replace user's roles with provided role_ids list.

    assigned_by is required by schema (NOT NULL). If not provided,
    fallback to the same user_id (self-assigned) to satisfy constraint.
    """
    if role_ids is None:
        return
    if not isinstance(role_ids, (list, tuple)):
        raise HTTPException(status_code=400, detail="role_ids phải là danh sách")
    if assigned_by is None:
        assigned_by = user_id
    # Xóa role cũ
    cur.execute("DELETE FROM E_TAX.user_roles WHERE user_id = :1", (user_id,))
    # Thêm role mới
    for role_id in role_ids:
        cur.execute(
            """
            INSERT INTO E_TAX.user_roles (user_id, role_id, assigned_by, assigned_at)
            VALUES (:1, :2, :3, SYSTIMESTAMP)
            """,
            (user_id, role_id, assigned_by),
        )

@router.get("/api/users")
async def get_users(skip: int = 0, limit: int = 100, search: str = None, status: str = None):
    """Get all users with pagination and filtering"""
    conn = None
    cur = None
    try:
        conn = get_connection()
        cur = conn.cursor()
        
        # Xây dựng query cơ bản
        base_query = """
            SELECT USER_ID, USERNAME, FULL_NAME, EMAIL, ROLE, STATUS, CREATED_DATE, LAST_LOGIN_AT
            FROM E_TAX.users
        """
        
        where_conditions = []
        params = []
        
        if search:
            where_conditions.append("(USERNAME LIKE :{} OR FULL_NAME LIKE :{} OR EMAIL LIKE :{})".format(
                len(params) + 1, len(params) + 2, len(params) + 3
            ))
            params.extend([f"%{search}%", f"%{search}%", f"%{search}%"])
        
        if status:
            where_conditions.append("STATUS = :{}".format(len(params) + 1))
            params.append(status)
        
        if where_conditions:
            base_query += " WHERE " + " AND ".join(where_conditions)
        
        base_query += " ORDER BY CREATED_DATE DESC"
        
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
        
        users = []
        for row in rows:
            user_id = row[0]
            roles = _get_user_roles(cur, user_id)
            users.append({
                "id": user_id,
                "username": row[1],
                "full_name": row[2],
                "email": row[3],
                "role": row[4],
                "roles": roles,
                "status": row[5],
                "created_date": str(row[6]) if row[6] else None,
                "created_at": str(row[6]) if row[6] else None,
                "last_login_at": str(row[7]) if row[7] else None
            })
        
        # Lấy tổng số records
        count_query = f"SELECT COUNT(*) FROM E_TAX.users"
        if where_conditions:
            count_query += " WHERE " + " AND ".join(where_conditions)
        
        cur.execute(count_query, params[:-2] if len(params) > 2 else [])
        total_count = cur.fetchone()[0]
        
        return {
            "data": users,
            "total": total_count,
            "skip": skip,
            "limit": limit,
            "page": (skip // limit) + 1,
            "total_pages": (total_count + limit - 1) // limit
        }
        
    except Exception as e:
        print(f"Error in get_users: {str(e)}")
        log_error(e, "Get users")
        raise HTTPException(status_code=500, detail=f"Không thể lấy danh sách người dùng: {str(e)}")
    finally:
        if cur:
            cur.close()
        if conn:
            conn.close()

@router.get("/api/users/{user_id}")
async def get_user_by_id(user_id: int):
    """Get user by ID - Updated for correct table structure"""
    conn = get_connection()
    cur = conn.cursor()
    try:
        cur.execute("""
            SELECT USER_ID, USERNAME, FULL_NAME, EMAIL, ROLE, STATUS, CREATED_DATE, LAST_LOGIN_AT
            FROM E_TAX.users
            WHERE USER_ID = :1
        """, (user_id,))
        
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
        
        roles = _get_user_roles(cur, user_id)
        return {
            "success": True,
            "data": {
                "id": row[0],
                "username": row[1],
                "full_name": row[2],
                "email": row[3],
                "role": row[4],
                "roles": roles,
                "status": row[5],
                "created_date": str(row[6]) if row[6] else None,
                "created_at": str(row[6]) if row[6] else None,
                "last_login_at": str(row[7]) if row[7] else None
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        log_error(e, "Get user by ID", user_id)
        raise HTTPException(status_code=500, detail="Không thể lấy thông tin người dùng")
    finally:
        cur.close()
        conn.close()

@router.post("/api/users")
async def create_user(user_data: dict, request: Request):
    """Create new user - Updated for correct table structure"""
    conn = get_connection()
    cur = conn.cursor()
    try:
        # Validate required fields
        required_fields = ["username", "full_name", "email", "password"]
        for field in required_fields:
            if field not in user_data:
                raise HTTPException(status_code=400, detail=f"Thiếu trường {field}")
        
        # Check if username already exists
        cur.execute("SELECT USER_ID FROM E_TAX.users WHERE USERNAME = :1", (user_data["username"],))
        if cur.fetchone():
            raise HTTPException(status_code=400, detail="Tên đăng nhập đã tồn tại")
        
        # Hash password
        hashed_password = bcrypt.hash(user_data["password"])
        
        # Insert new user
        cur.execute(
            """
            INSERT INTO E_TAX.users (USERNAME, PASSWORD, FULL_NAME, EMAIL, ROLE, STATUS, CREATED_DATE)
            VALUES (:1, :2, :3, :4, :5, :6, SYSDATE)
            """,
            (
                user_data["username"],
                hashed_password,
                user_data["full_name"],
                user_data["email"],
                user_data.get("role", "USER"),
                user_data.get("status", "ACTIVE"),
            ),
        )

        # Lấy USER_ID vừa tạo
        cur.execute("SELECT USER_ID FROM E_TAX.users WHERE USERNAME = :1", (user_data["username"],))
        new_user_row = cur.fetchone()
        if new_user_row:
            new_user_id = int(new_user_row[0])
            # Gán vai trò nếu có
            operator_id = get_current_user_id(request)
            _set_user_roles(cur, new_user_id, user_data.get("role_ids"), assigned_by=operator_id)

        conn.commit()

        roles = _get_user_roles(cur, new_user_id) if new_user_row else []

        return {
            "success": True,
            "message": "Tạo người dùng thành công",
            "data": {
                "id": new_user_id if new_user_row else None,
                "username": user_data["username"],
                "full_name": user_data["full_name"],
                "email": user_data["email"],
                "role": user_data.get("role", "USER"),
                "roles": roles,
                "status": user_data.get("status", "ACTIVE"),
            },
        }
        
    except HTTPException:
        raise
    except Exception as e:
        conn.rollback()
        log_error(e, "Create user")
        raise HTTPException(status_code=500, detail="Không thể tạo người dùng")
    finally:
        cur.close()
        conn.close()

@router.put("/api/users/{user_id}")
async def update_user(user_id: int, user_data: dict, request: Request):
    """Update user - Updated for correct table structure"""
    conn = get_connection()
    cur = conn.cursor()
    try:
        # Check if user exists
        cur.execute("SELECT USER_ID FROM E_TAX.users WHERE USER_ID = :1", (user_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
        
        # Build update query
        update_fields = []
        params = []
        
        if "full_name" in user_data:
            update_fields.append("FULL_NAME = :" + str(len(params) + 1))
            params.append(user_data["full_name"])
        
        if "email" in user_data:
            update_fields.append("EMAIL = :" + str(len(params) + 1))
            params.append(user_data["email"])
        
        if "role" in user_data:
            update_fields.append("ROLE = :" + str(len(params) + 1))
            params.append(user_data["role"])
        
        if "status" in user_data:
            update_fields.append("STATUS = :" + str(len(params) + 1))
            params.append(user_data["status"])
        
        # Nếu có password mới và không rỗng thì cập nhật
        if "password" in user_data and user_data["password"]:
            update_fields.append("PASSWORD = :" + str(len(params) + 1))
            params.append(bcrypt.hash(user_data["password"]))

        if update_fields:
            update_fields.append("UPDATED_DATE = SYSDATE")
            params.append(user_id)
            
            query = f"UPDATE E_TAX.users SET {', '.join(update_fields)} WHERE USER_ID = :{len(params)}"
            cur.execute(query, params)
        
        # Cập nhật role_ids nếu được gửi lên
        if "role_ids" in user_data:
            operator_id = get_current_user_id(request)
            _set_user_roles(cur, user_id, user_data.get("role_ids", []), assigned_by=operator_id)
        
        conn.commit()
        
        return {
            "success": True,
            "message": "Cập nhật người dùng thành công"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        conn.rollback()
        log_error(e, "Update user", user_id)
        raise HTTPException(status_code=500, detail="Không thể cập nhật người dùng")
    finally:
        cur.close()
        conn.close()

@router.post("/api/users/{user_id}/roles")
async def set_user_roles(user_id: int, body: dict, request: Request):
    """Thay thế toàn bộ vai trò của người dùng bằng danh sách role_ids."""
    conn = get_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT USER_ID FROM E_TAX.users WHERE USER_ID = :1", (user_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
        role_ids = body.get("role_ids", [])
        operator_id = get_current_user_id(request)
        _set_user_roles(cur, user_id, role_ids, assigned_by=operator_id)
        conn.commit()
        return {"success": True, "message": "Cập nhật vai trò người dùng thành công"}
    except HTTPException:
        raise
    except Exception as e:
        conn.rollback()
        log_error(e, "set_user_roles", user_id)
        raise HTTPException(status_code=500, detail="Không thể cập nhật vai trò người dùng")
    finally:
        cur.close()
        conn.close()

@router.delete("/api/users/{user_id}/roles/{role_id}")
async def remove_user_role(user_id: int, role_id: int):
    """Gỡ 1 vai trò khỏi người dùng."""
    conn = get_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "DELETE FROM E_TAX.user_roles WHERE user_id = :1 AND role_id = :2",
            (user_id, role_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Vai trò hoặc người dùng không tồn tại")
        conn.commit()
        return {"success": True, "message": "Đã gỡ vai trò khỏi người dùng"}
    except HTTPException:
        raise
    except Exception as e:
        conn.rollback()
        log_error(e, "remove_user_role", user_id)
        raise HTTPException(status_code=500, detail="Không thể gỡ vai trò người dùng")
    finally:
        cur.close()
        conn.close()

@router.delete("/api/users/{user_id}")
async def delete_user(user_id: int):
    """Delete user - Updated for correct table structure"""
    conn = get_connection()
    cur = conn.cursor()
    try:
        # Check if user exists
        cur.execute("SELECT USERNAME FROM E_TAX.users WHERE USER_ID = :1", (user_id,))
        user_row = cur.fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
        
        # Delete user
        cur.execute("DELETE FROM E_TAX.users WHERE USER_ID = :1", (user_id,))
        conn.commit()
        
        return {
            "success": True,
            "message": "Xóa người dùng thành công"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        conn.rollback()
        log_error(e, "Delete user", user_id)
        raise HTTPException(status_code=500, detail="Không thể xóa người dùng")
    finally:
        cur.close()
        conn.close()

@router.post("/api/users/{user_id}/reset-password")
async def reset_user_password(user_id: int, password_data: dict):
    """Reset password for user - Updated for correct table structure"""
    conn = get_connection()
    cur = conn.cursor()
    try:
        # Check if user exists
        cur.execute("SELECT USERNAME FROM E_TAX.users WHERE USER_ID = :1", (user_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
        
        if "new_password" not in password_data:
            raise HTTPException(status_code=400, detail="Thiếu mật khẩu mới")
        
        # Hash new password
        hashed_password = bcrypt.hash(password_data["new_password"])
        
        # Update password
        cur.execute("""
            UPDATE E_TAX.users 
            SET PASSWORD = :1, UPDATED_DATE = SYSDATE
            WHERE USER_ID = :2
        """, (hashed_password, user_id))
        
        conn.commit()
        
        return {
            "success": True,
            "message": "Reset mật khẩu thành công"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        conn.rollback()
        log_error(e, "Reset password", user_id)
        raise HTTPException(status_code=500, detail="Không thể reset mật khẩu")
    finally:
        cur.close()
        conn.close()

@router.post("/api/users/{user_id}/lock")
async def lock_user(user_id: int):
    """Lock user - Updated for correct table structure"""
    conn = get_connection()
    cur = conn.cursor()
    try:
        cur.execute("""
            UPDATE E_TAX.users 
            SET STATUS = 'LOCKED', UPDATED_DATE = SYSDATE
            WHERE USER_ID = :1
        """, (user_id,))
        
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
        
        conn.commit()
        
        return {
            "success": True,
            "message": "Khóa người dùng thành công"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        conn.rollback()
        log_error(e, "Lock user", user_id)
        raise HTTPException(status_code=500, detail="Không thể khóa người dùng")
    finally:
        cur.close()
        conn.close()

@router.post("/api/users/{user_id}/unlock")
async def unlock_user(user_id: int):
    """Unlock user - Updated for correct table structure"""
    conn = get_connection()
    cur = conn.cursor()
    try:
        cur.execute("""
            UPDATE E_TAX.users 
            SET STATUS = 'ACTIVE', UPDATED_DATE = SYSDATE
            WHERE USER_ID = :1
        """, (user_id,))
        
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
        
        conn.commit()
        
        return {
            "success": True,
            "message": "Mở khóa người dùng thành công"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        conn.rollback()
        log_error(e, "Unlock user", user_id)
        raise HTTPException(status_code=500, detail="Không thể mở khóa người dùng")
    finally:
        cur.close()
        conn.close()

@router.get("/api/user-dashboard-stats")
async def get_user_dashboard_stats():
    """Get user dashboard statistics - Updated for correct table structure"""
    conn = get_connection()
    cur = conn.cursor()
    try:
        # Get total users
        cur.execute("SELECT COUNT(*) FROM E_TAX.users")
        total_users = cur.fetchone()[0]
        
        # Get users by status
        cur.execute("""
            SELECT STATUS, COUNT(*) 
            FROM E_TAX.users 
            GROUP BY STATUS
        """)
        status_stats = dict(cur.fetchall())
        
        # Get users by role
        cur.execute("""
            SELECT ROLE, COUNT(*) 
            FROM E_TAX.users 
            GROUP BY ROLE
        """)
        role_stats = dict(cur.fetchall())
        
        return {
            "success": True,
            "data": {
                "total_users": total_users,
                "active_users": status_stats.get('ACTIVE', 0),
                "locked_users": status_stats.get('LOCKED', 0),
                "new_users": 0,  # Could be calculated based on created_date
                "status_distribution": status_stats,
                "role_distribution": role_stats
            }
        }
        
    except Exception as e:
        log_error(e, "Get user dashboard stats")
        raise HTTPException(status_code=500, detail="Không thể lấy thống kê")
    finally:
        cur.close()
        conn.close() 