import oracledb
import os
import sys

def get_connection():
    """Lấy kết nối database"""
    try:
        # Sử dụng oracledb với cấu hình từ biến môi trường hoặc mặc định
        user = os.getenv("DB_USER", "biznext_dev")
        password = os.getenv("DB_PASSWORD", "biznext_dev")
        host = os.getenv("DB_HOST", "157.66.96.81")
        port = os.getenv("DB_PORT", "1521")
        service = os.getenv("DB_SERVICE", "portal")
        
        dsn = f"{host}:{port}/{service}"
        
        return oracledb.connect(
            user=user,
            password=password,
            dsn=dsn
        )
    except oracledb.DatabaseError as e:
        error, = e.args
        print(f"Lỗi database: {error.code} - {error.message}")
        raise
    except Exception as e:
        print(f"Lỗi kết nối database: {e}")
        raise

def test_connection():
    """Test kết nối database"""
    try:
        conn = get_connection()
        print("✅ Kết nối database thành công!")
        conn.close()
        return True
    except Exception as e:
        print(f"❌ Lỗi kết nối database: {e}")
        return False

# test kết nối trực tiếp khi chạy file
if __name__ == "__main__":
    test_connection()