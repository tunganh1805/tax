import oracledb
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
import jwt
from app.db.oracle import get_connection
from app.core.logger import db_logger, auth_logger, log_database_operation, log_error
from app.models.permission_models import (
    UserStatus, PermissionType, ModuleType, RoleRequestStatus
)

class PermissionService:
    def __init__(self):
        self.secret_key = "your-secret-key-here"  # Should be in environment variables
        
    def check_permission(self, user_id: int, module: ModuleType, action: PermissionType, resource: str) -> bool:
        """
        Kiểm tra quyền của user
        """
        try:
            conn = get_connection()
            cur = conn.cursor()
            
            # Kiểm tra user có tồn tại và active không
            cur.execute("""
                SELECT STATUS FROM E_TAX.users 
                WHERE USER_ID = :1 AND STATUS = 'ACTIVE'
            """, (user_id,))
            
            if not cur.fetchone():
                return False
            
            # Lấy tất cả permissions của user thông qua roles
            cur.execute("""
                SELECT DISTINCT p.MODULE, p.ACTION_NAME, p.RESOURCES
                FROM E_TAX.permissions p
                JOIN E_TAX.role_permissions rp ON p.PERMISSION_ID = rp.permission_id
                JOIN E_TAX.user_roles ur ON rp.role_id = ur.role_id
                WHERE ur.user_id = :1 
                AND p.IS_ACTIVE = 1
                AND (ur.expires_at IS NULL OR ur.expires_at > CURRENT_TIMESTAMP)
            """, (user_id,))
            
            user_permissions = cur.fetchall()
            
            # Kiểm tra permission cụ thể
            for perm in user_permissions:
                if (perm[0] == module.value and 
                    perm[1] == action.value and 
                    perm[2] == resource):
                    return True
            
            # Kiểm tra admin permission (có quyền ADMIN trên resource)
            for perm in user_permissions:
                if (perm[0] == module.value and 
                    perm[1] == 'ADMIN' and 
                    perm[2] == resource):
                    return True

            # Đặc quyền theo tên role: Super Admin hoặc Admin bypass toàn bộ phân quyền quản trị
            cur.execute(
                """
                SELECT 1
                FROM E_TAX.roles r
                JOIN E_TAX.user_roles ur ON r.role_id = ur.role_id
                WHERE ur.user_id = :1
                  AND r.is_active = 1
                  AND (ur.expires_at IS NULL OR ur.expires_at > CURRENT_TIMESTAMP)
                  AND (LOWER(r.name) IN ('super admin','admin'))
                FETCH FIRST 1 ROWS ONLY
                """,
                (user_id,),
            )
            if cur.fetchone():
                return True
            
            return False
            
        except Exception as e:
            log_error(e, "Permission check", str(user_id))
            return False
        finally:
            if 'cur' in locals():
                cur.close()
            if 'conn' in locals():
                conn.close()
    
    def get_user_permissions(self, user_id: int) -> List[Dict[str, Any]]:
        """
        Lấy tất cả permissions của user
        """
        try:
            conn = get_connection()
            cur = conn.cursor()
            
            cur.execute("""
                SELECT DISTINCT p.PERMISSION_ID, p.NAME, p.DESCRIPTION, p.MODULE, p.ACTION_NAME, p.RESOURCES
                FROM E_TAX.permissions p
                JOIN E_TAX.role_permissions rp ON p.PERMISSION_ID = rp.permission_id
                JOIN E_TAX.user_roles ur ON rp.role_id = ur.role_id
                WHERE ur.user_id = :1 
                AND p.IS_ACTIVE = 1
                AND (ur.expires_at IS NULL OR ur.expires_at > CURRENT_TIMESTAMP)
                ORDER BY p.MODULE, p.ACTION_NAME, p.RESOURCES
            """, (user_id,))
            
            permissions = []
            for row in cur.fetchall():
                permissions.append({
                    'id': row[0],
                    'name': row[1],
                    'description': row[2],
                    'module': row[3],
                    'action': row[4],
                    'resource': row[5]
                })
            
            return permissions
            
        except Exception as e:
            log_error(e, "Get user permissions", str(user_id))
            return []
        finally:
            if 'cur' in locals():
                cur.close()
            if 'conn' in locals():
                conn.close()
    
    def get_user_roles(self, user_id: int) -> List[Dict[str, Any]]:
        """
        Lấy tất cả roles của user
        """
        try:
            conn = get_connection()
            cur = conn.cursor()
            
            cur.execute("""
                SELECT r.role_id, r.name, r.description, ur.assigned_at, ur.expires_at
                FROM E_TAX.roles r
                JOIN E_TAX.user_roles ur ON r.role_id = ur.role_id
                WHERE ur.user_id = :1 
                AND r.is_active = 1
                AND (ur.expires_at IS NULL OR ur.expires_at > CURRENT_TIMESTAMP)
                ORDER BY r.name
            """, (user_id,))
            
            roles = []
            for row in cur.fetchall():
                roles.append({
                    'id': row[0],
                    'name': row[1],
                    'description': row[2],
                    'assigned_at': row[3],
                    'expires_at': row[4]
                })
            
            return roles
            
        except Exception as e:
            log_error(e, "Get user roles", str(user_id))
            return []
        finally:
            if 'cur' in locals():
                cur.close()
            if 'conn' in locals():
                conn.close()
    
    def assign_role_to_user(self, user_id: int, role_id: int, assigned_by: int, expires_at: Optional[datetime] = None) -> bool:
        """
        Gán role cho user
        """
        try:
            conn = get_connection()
            cur = conn.cursor()
            
            # Kiểm tra role có tồn tại không
            cur.execute("SELECT role_id FROM E_TAX.roles WHERE role_id = :1 AND is_active = 1", (role_id,))
            if not cur.fetchone():
                return False
            
            # Kiểm tra user có tồn tại không
            cur.execute("SELECT USER_ID FROM E_TAX.users WHERE USER_ID = :1", (user_id,))
            if not cur.fetchone():
                return False
            
            # Gán role
            cur.execute("""
                INSERT INTO E_TAX.user_roles (user_id, role_id, assigned_by, expires_at)
                VALUES (:1, :2, :3, :4)
            """, (user_id, role_id, assigned_by, expires_at))
            
            conn.commit()
            log_database_operation("assign_role", "user_roles", {
                "user_id": user_id, 
                "role_id": role_id, 
                "assigned_by": assigned_by
            })
            return True
            
        except Exception as e:
            if 'conn' in locals():
                conn.rollback()
            log_error(e, "Assign role to user", str(user_id))
            return False
        finally:
            if 'cur' in locals():
                cur.close()
            if 'conn' in locals():
                conn.close()
    
    def remove_role_from_user(self, user_id: int, role_id: int, removed_by: int) -> bool:
        """
        Xóa role khỏi user
        """
        try:
            conn = get_connection()
            cur = conn.cursor()
            
            cur.execute("""
                DELETE FROM E_TAX.user_roles 
                WHERE user_id = :1 AND role_id = :2
            """, (user_id, role_id))
            
            if cur.rowcount > 0:
                conn.commit()
                log_database_operation("remove_role", "user_roles", {
                    "user_id": user_id, 
                    "role_id": role_id, 
                    "removed_by": removed_by
                })
                return True
            
            return False
            
        except Exception as e:
            if 'conn' in locals():
                conn.rollback()
            log_error(e, "Remove role from user", str(user_id))
            return False
        finally:
            if 'cur' in locals():
                cur.close()
            if 'conn' in locals():
                conn.close()
    
    def create_user_session(self, user_id: int, ip_address: str = None, user_agent: str = None) -> Optional[str]:
        """
        Tạo session cho user
        """
        try:
            conn = get_connection()
            cur = conn.cursor()
            
            # Tạo session token
            session_token = jwt.encode({
                'user_id': user_id,
                'exp': datetime.utcnow() + timedelta(hours=24)
            }, self.secret_key, algorithm='HS256')
            
            expires_at = datetime.now() + timedelta(hours=24)
            
            cur.execute("""
                INSERT INTO E_TAX.user_sessions (user_id, session_token, ip_address, user_agent, expires_at)
                VALUES (:1, :2, :3, :4, :5)
            """, (user_id, session_token, ip_address, user_agent, expires_at))
            
            conn.commit()
            return session_token
            
        except Exception as e:
            if 'conn' in locals():
                conn.rollback()
            log_error(e, "Create user session", str(user_id))
            return None
        finally:
            if 'cur' in locals():
                cur.close()
            if 'conn' in locals():
                conn.close()
    
    def validate_session(self, session_token: str) -> Optional[int]:
        """
        Validate session token và trả về user_id
        """
        try:
            # Decode JWT token
            payload = jwt.decode(session_token, self.secret_key, algorithms=['HS256'])
            user_id = payload.get('user_id')
            
            if not user_id:
                return None
            
            conn = get_connection()
            cur = conn.cursor()
            
            # Kiểm tra session trong database
            cur.execute("""
                SELECT user_id FROM E_TAX.user_sessions 
                WHERE session_token = :1 
                AND is_active = 1 
                AND expires_at > CURRENT_TIMESTAMP
            """, (session_token,))
            
            result = cur.fetchone()
            if result and result[0] == user_id:
                return user_id
            
            return None
            
        except jwt.ExpiredSignatureError:
            return None
        except jwt.InvalidTokenError:
            return None
        except Exception as e:
            log_error(e, "Validate session", session_token)
            return None
        finally:
            if 'cur' in locals():
                cur.close()
            if 'conn' in locals():
                conn.close()
    
    def invalidate_session(self, session_token: str) -> bool:
        """
        Vô hiệu hóa session
        """
        try:
            conn = get_connection()
            cur = conn.cursor()
            
            cur.execute("""
                UPDATE E_TAX.user_sessions 
                SET is_active = 0 
                WHERE session_token = :1
            """, (session_token,))
            
            conn.commit()
            return cur.rowcount > 0
            
        except Exception as e:
            if 'conn' in locals():
                conn.rollback()
            log_error(e, "Invalidate session", session_token)
            return False
        finally:
            if 'cur' in locals():
                cur.close()
            if 'conn' in locals():
                conn.close()
    
    def log_audit(self, user_id: int, action: str, resource_type: str, resource_id: str = None, 
                  details: dict = None, ip_address: str = None) -> bool:
        """
        Ghi audit log
        """
        try:
            conn = get_connection()
            cur = conn.cursor()
            
            details_json = None
            if details:
                import json
                details_json = json.dumps(details)
            
            cur.execute("""
                INSERT INTO E_TAX.audit_logs (user_id, action, resource_type, resource_id, details, ip_address)
                VALUES (:1, :2, :3, :4, :5, :6)
            """, (user_id, action, resource_type, resource_id, details_json, ip_address))
            
            conn.commit()
            return True
            
        except Exception as e:
            if 'conn' in locals():
                conn.rollback()
            log_error(e, "Log audit", str(user_id))
            return False
        finally:
            if 'cur' in locals():
                cur.close()
            if 'conn' in locals():
                conn.close()

# Create singleton instance
permission_service = PermissionService() 