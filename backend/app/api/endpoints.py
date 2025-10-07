from fastapi import APIRouter, HTTPException, Form , Request
from app.utils.selenium_utils import create_driver
from app.services import tax_service
from app.utils.url_manager import URLStateManager
from app.db.oracle import get_connection
from fastapi import Body
from passlib.hash import bcrypt
from urllib.parse import unquote
from typing import List, Optional
from datetime import datetime, timedelta
from fastapi.responses import StreamingResponse
import uuid
from app.services.email_service import send_reset_email
import logging
from pydantic import BaseModel
from app.core.logger import log_user_activity, log_error

# Pydantic model for password change request
class ChangePasswordRequest(BaseModel):
    username: str
    old_password: str
    new_password: str

# TODO: Import your database interaction functions and email sending function
# Example:
# from app.db.users_db import get_user_by_email, save_reset_token, get_reset_token, update_user_password, invalidate_reset_token
# from app.services.email_service import send_reset_email

router = APIRouter()

driver, wait = create_driver()
url_manager = URLStateManager()

@router.post("/api/login")
async def app_login(request: Request):
    data = await request.json()
    username = data.get("username")
    password = data.get("password")
    
    conn = get_connection()
    cur = conn.cursor()
    try:
        # Lấy thông tin user từ DB - sử dụng cấu trúc bảng chính xác
        cur.execute("""
            SELECT USER_ID, USERNAME, PASSWORD, FULL_NAME, EMAIL, ROLE, STATUS 
            FROM E_TAX.users 
            WHERE USERNAME = :1
        """, (username,))
        row = cur.fetchone()
        
        if not row:
            raise HTTPException(status_code=401, detail="Tên đăng nhập hoặc mật khẩu không đúng.")
        
        user_id, db_username, hashed_password, full_name, email, role, status = row
        
        # Kiểm tra status (ACTIVE là trạng thái hoạt động)
        if status != 'ACTIVE':
            raise HTTPException(status_code=401, detail="Tài khoản đã bị khóa hoặc không hoạt động.")
        
        # Kiểm tra password
        if not bcrypt.verify(password, hashed_password):
            raise HTTPException(status_code=401, detail="Tên đăng nhập hoặc mật khẩu không đúng.")
        
        # Tạm thời comment out session creation để test
        # session_token = permission_service.create_user_session(
        #     user_id=user_id,
        #     ip_address=request.client.host if request.client else None,
        #     user_agent=request.headers.get("User-Agent")
        # )
        
        # if not session_token:
        #     raise HTTPException(status_code=500, detail="Không thể tạo session.")
        
        # Cập nhật last_login_at
        try:
            cur.execute("""
                UPDATE E_TAX.users 
                SET LAST_LOGIN_AT = CURRENT_TIMESTAMP 
                WHERE USER_ID = :1
            """, (user_id,))
            conn.commit()
        except:
            # Nếu không có cột LAST_LOGIN_AT thì bỏ qua
            pass
        
        # Lấy roles của user để client quyết định menu
        try:
            cur.execute(
                """
                SELECT r.role_id, r.name
                FROM E_TAX.roles r
                JOIN E_TAX.user_roles ur ON r.role_id = ur.role_id
                WHERE ur.user_id = :1
                  AND r.is_active = 1
                  AND (ur.expires_at IS NULL OR ur.expires_at > CURRENT_TIMESTAMP)
                ORDER BY r.name
                """,
                (user_id,),
            )
            roles = [{"id": r[0], "name": r[1]} for r in cur.fetchall()]
        except:
            roles = []

        # Log activity
        log_user_activity(user_id, "login", {"ip": request.client.host if request.client else "unknown"})
        
        return {
            "success": True, 
            "user": {
                "id": user_id,
                "username": username,
                "full_name": full_name,
                "email": email,
                "role": role,
                "roles": roles,
            },
            "session_token": "temp_session_token"  # Tạm thời
        }
        
    except HTTPException:
        raise
    except Exception as e:
        if 'conn' in locals():
            conn.rollback()
        log_error(e, "User login", username)
        raise HTTPException(status_code=500, detail="Đăng nhập thất bại.")
    finally:
        cur.close()
        conn.close()

@router.post("/api/change-password")
async def change_password(request: ChangePasswordRequest):
    conn = get_connection()
    cur = conn.cursor()
    try:
        # Lấy hash mật khẩu cũ từ DB
        cur.execute("SELECT password FROM E_TAX.users WHERE username=:1", (request.username,))
        row = cur.fetchone()

        if not row or not bcrypt.verify(request.old_password, row[0]):
            raise HTTPException(status_code=401, detail="Mật khẩu cũ không đúng.")

        # Mã hóa mật khẩu mới
        hashed_new_password = bcrypt.hash(request.new_password)

        # Cập nhật mật khẩu mới vào DB
        cur.execute("UPDATE E_TAX.users SET password=:1 WHERE username=:2", (hashed_new_password, request.username))
        conn.commit()

        return {"success": True, "message": "Đổi mật khẩu thành công!"}
    except HTTPException as e:
        raise e
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=500, detail=f"Đã xảy ra lỗi khi đổi mật khẩu: {str(e)}")
    finally:
        cur.close()
        conn.close()

@router.post("/api/register")
def register_user(user: dict = Body(...)):
    conn = get_connection()
    cur = conn.cursor()
    try:
        # print("User data:", user) # In ra dữ liệu nhận được
        # Kiểm tra username hoặc email đã tồn tại chưa
        cur.execute(
            "SELECT COUNT(*) FROM E_TAX.users WHERE username=:1 OR email=:2",
            (user["username"], user["email"])
        )
        exists = cur.fetchone()[0]
        if exists:
            raise HTTPException(status_code=400, detail="Tên đăng nhập hoặc email đã tồn tại.")

        # Mã hóa mật khẩu trước khi lưu
        hashed_password = bcrypt.hash(user["password"])

        # Thêm user mới
        cur.execute(
            """
            INSERT INTO E_TAX.users (full_name ,username, email, phone, password, role, status)
            VALUES (:1, :2, :3, :4, :5, :6, :7)
            """,
            (
                user["full_name"],
                user["username"],
                user["email"],
                user["phone"],
                hashed_password,
                user.get("role", "TAXPAYER"),
                user.get("status", "ACTIVE"),
            )
        )
        conn.commit()
        return {"success": True}
    except Exception as e:
        # print("Register error:", e)
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cur.close()
        conn.close()

@router.get("/api/companies")
def get_companies(skip: int = 0, limit: int = 100, search: Optional[str] = None, field: Optional[str] = None):
    conn = get_connection()
    cur = conn.cursor()
    try:
        # Xây dựng query
        base_query = """
            SELECT 
                TAX_CODE, COMPANY_NAME, ADDRESS, PHONE, WEBSITE, ESTABLISHED_DATE, COMPANY_ID
            FROM 
                E_TAX.companies
        """
        where_conditions = []
        params = []

        if search:
            search_like = f"%{search}%"
            if field == 'taxId':
                where_conditions.append("TAX_CODE LIKE :{}".format(len(params) + 1))
                params.append(search_like)
            elif field == 'name':
                where_conditions.append("COMPANY_NAME LIKE :{}".format(len(params) + 1))
                params.append(search_like)
            elif field == 'address':
                where_conditions.append("ADDRESS LIKE :{}".format(len(params) + 1))
                params.append(search_like)
            elif field == 'phone':
                where_conditions.append("PHONE LIKE :{}".format(len(params) + 1))
                params.append(search_like)
            elif field == 'website':
                where_conditions.append("WEBSITE LIKE :{}".format(len(params) + 1))
                params.append(search_like)
            else:  # all
                where_conditions.append(
                    "(TAX_CODE LIKE :{} OR COMPANY_NAME LIKE :{} OR ADDRESS LIKE :{} OR PHONE LIKE :{} OR WEBSITE LIKE :{})".format(
                        len(params) + 1, len(params) + 2, len(params) + 3, len(params) + 4, len(params) + 5
                    )
                )
                params.extend([search_like, search_like, search_like, search_like, search_like])

        if where_conditions:
            base_query += " WHERE " + " AND ".join(where_conditions)

        base_query += " ORDER BY COMPANY_NAME ASC"

        # Phân trang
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
        companies = []
        for row in rows:
            company_id = row[6]
            # Lấy các kỳ kê khai cho công ty này
            cur2 = conn.cursor()
            cur2.execute("""
                SELECT START_DATE, END_DATE, PERIOD_TYPE
                FROM E_TAX.TAX_FILING_PERIODS
                WHERE COMPANY_ID = :1
            """, (company_id,))
            periods = [
                {
                    "startYear": str(period[0])[:4] if period[0] else "",
                    "endYear": str(period[1])[:4] if period[1] else "",
                    "type": (
                        "theo_nam" if period[2] == "YEAR"
                        else "theo_quy" if period[2] == "QUARTER"
                        else "theo_thang"
                    )
                }
                for period in cur2.fetchall()
            ]
            cur2.close()
            companies.append({
                "taxId": row[0],
                "name": row[1],
                "address": row[2],
                "phone": row[3],
                "website": row[4],
                "companystartdate": row[5],
                "periods": periods
            })

        # Đếm tổng
        count_query = "SELECT COUNT(*) FROM E_TAX.companies"
        if where_conditions:
            count_query += " WHERE " + " AND ".join(where_conditions)
        cur.execute(count_query, params[:-2] if len(params) > 2 else [])
        total_count = cur.fetchone()[0]

        return {
            "data": companies,
            "total": total_count,
            "skip": skip,
            "limit": limit,
            "page": (skip // limit) + 1,
            "total_pages": (total_count + limit - 1) // limit
        }
    finally:
        cur.close()
        conn.close()

@router.post("/api/companies")
def add_company(company: dict = Body(...)):
    conn = get_connection()
    cur = conn.cursor()
    try:
        cur.execute("""
            INSERT INTO E_TAX.companies (TAX_CODE, COMPANY_NAME, ESTABLISHED_DATE, ADDRESS, PHONE, WEBSITE)
            VALUES (:1, :2, TO_DATE(:3, 'YYYY-MM-DD'), :4, :5, :6)
        """, (
            company["taxId"],
            company["name"],
            company["companystartdate"],
            company["address"],
            company["phone"],
            company["website"]
        ))
        # Lấy COMPANY_ID vừa thêm
        cur.execute("SELECT COMPANY_ID FROM E_TAX.companies WHERE TAX_CODE=:1", (company["taxId"],))
        company_id = cur.fetchone()[0]
        # Thêm các kỳ kê khai nếu có
        for period in company.get("periods", []):
            start_year = str(period.get("startYear", ""))
            end_year = str(period.get("endYear", ""))
            period_type = period.get("type", "")
            if not (start_year and end_year and period_type):
                # print("Thiếu dữ liệu kỳ kê khai:", period)
                continue
            cur.execute("""
                INSERT INTO E_TAX.TAX_FILING_PERIODS 
                (PERIOD_ID, COMPANY_ID, START_DATE, END_DATE, PERIOD_TYPE)
                VALUES (E_TAX.TAX_FILING_PERIODS_SEQ.NEXTVAL, :1, TO_DATE(:2, 'YYYY'), TO_DATE(:3, 'YYYY'), :4)
            """, (
                company_id,
                start_year,
                end_year,
                "QUARTER" if period_type == "theo_quy" else "MONTH"
            ))
        conn.commit()
        return {"success": True}
    except Exception as e:
        print("Add company error:", e)
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cur.close()
        conn.close()

@router.put("/api/companies/{tax_id}")
def update_company(tax_id: str, company: dict = Body(...)):
    conn = get_connection()
    cur = conn.cursor()
    try:
        # Cập nhật thông tin công ty
        cur.execute("""
            UPDATE E_TAX.companies
            SET COMPANY_NAME=:1, ESTABLISHED_DATE=TO_DATE(:2, 'YYYY-MM-DD'), ADDRESS=:3, PHONE=:4, WEBSITE=:5
            WHERE TAX_CODE=:6
        """, (
            company["name"],
            company["companystartdate"],
            company["address"],
            company["phone"],
            company["website"],
            tax_id
        ))

        # Lấy COMPANY_ID theo TAX_CODE
        cur.execute("SELECT COMPANY_ID FROM E_TAX.companies WHERE TAX_CODE=:1", (tax_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Không tìm thấy công ty")
        company_id = row[0]

        # Xóa các kỳ kê khai cũ
        cur.execute("DELETE FROM E_TAX.TAX_FILING_PERIODS WHERE COMPANY_ID=:1", (company_id,))
        # Thêm lại các kỳ kê khai mới
        inserted_periods = set()
        # Thêm lại các kỳ kê khai mới
        for period in company.get("periods", []):
            start_year = str(period.get("startYear", ""))
            end_year = str(period.get("endYear", ""))
            period_type = period.get("type", "")
            if not (start_year and end_year and period_type):
                continue
            if int(start_year) > int(end_year):
                print(f"startYear {start_year} > endYear {end_year}, bỏ qua")
                continue
            db_period_type = "YEAR" if period_type == "theo_nam" else "QUARTER" if period_type == "theo_quy" else "MONTH"
            key = (start_year, end_year, db_period_type)
            if key in inserted_periods:
                print(f"Trùng kỳ kê khai: {key}, bỏ qua")
                continue
            inserted_periods.add(key)
            cur.execute("""
                INSERT INTO E_TAX.TAX_FILING_PERIODS 
                (PERIOD_ID, COMPANY_ID, START_DATE, END_DATE, PERIOD_TYPE)
                VALUES (E_TAX.TAX_FILING_PERIODS_SEQ.NEXTVAL, :1, TO_DATE(:2, 'YYYY'), TO_DATE(:3, 'YYYY'), :4)
            """, (
                company_id,
                start_year,
                end_year,
                "YEAR" if period_type == "theo_nam" else "QUARTER" if period_type == "theo_quy" else "MONTH"
            ))

        conn.commit()
        return {"success": True}
    except Exception as e:
        print("Update company error:", e)
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cur.close()
        conn.close()
        
@router.delete("/api/companies/{tax_id}")
def delete_company(tax_id: str):
    conn = get_connection()
    cur = conn.cursor()
    try:
        # Lấy COMPANY_ID theo TAX_CODE
        cur.execute("SELECT COMPANY_ID FROM E_TAX.companies WHERE TAX_CODE=:1", (tax_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Không tìm thấy công ty")
        company_id = row[0]
        # Xoá các kỳ kê khai trước
        cur.execute("DELETE FROM E_TAX.TAX_FILING_PERIODS WHERE COMPANY_ID=:1", (company_id,))
        # Xoá công ty
        cur.execute("DELETE FROM E_TAX.companies WHERE TAX_CODE=:1", (tax_id,))
        conn.commit()
        return {"success": True}
    finally:
        cur.close()
        conn.close()

@router.get("/check-session")
def check_session_status():
    is_valid = tax_service.check_session(driver)
    if not is_valid:
        raise HTTPException(status_code=401, detail="Session expired")
    return {"status": "valid"}

@router.get("/access")
def access():
    return tax_service.access_login_page(driver, wait, url_manager)

@router.get("/captcha")
def get_captcha():
    return tax_service.get_captcha(driver, wait)

@router.get("/refresh")
def refresh():
    return tax_service.refresh(driver, url_manager)

@router.get("/refresh-captcha")
def refresh_captcha():
    return tax_service.refresh_captcha(driver, wait)

@router.post("/api/tax/login")
def tax_login(username: str = Form(...), password: str = Form(...), captcha_code: str = Form(...)):
    return tax_service.login(driver, wait, username, password, captcha_code)

@router.post("/search")
def search(from_date: str = Form(...), to_date: str = Form(...), maTKhai: str = Form(...)):
    return tax_service.search(driver, wait, from_date, to_date, maTKhai)

@router.get("/display")
def display():
    return tax_service.display(driver, wait)

@router.get("/download")
def download(
    ma_giao_dich: str,
    ten_to_khai: str = None,
    ky_tinh_thue: str = None,
    lan_nop: str = None,
    ngay_nop: str = None
):
    # Decode URL parameters
    decoded_params = {
        'ma_giao_dich': ma_giao_dich,
        'ten_to_khai': unquote(ten_to_khai) if ten_to_khai else None,
        'ky_tinh_thue': unquote(ky_tinh_thue) if ky_tinh_thue else None,
        'lan_nop': unquote(lan_nop) if lan_nop else None,
        'ngay_nop': unquote(ngay_nop) if ngay_nop else None
    }
    
    return tax_service.download(
        driver, 
        wait, 
        decoded_params['ma_giao_dich'],
        decoded_params['ten_to_khai'],
        decoded_params['ky_tinh_thue'],
        decoded_params['lan_nop'],
        decoded_params['ngay_nop']
    )

@router.get("/api/tax/obligations")
def get_tax_obligations():
    return tax_service.get_tax_obligation(driver, wait)

@router.post("/batch-download")
def batch_download_files(download_items: List[dict] = Body(...)):
    """
    Download multiple files and return them as a zip file
    
    Args:
        download_items: List of dictionaries containing download parameters
            Each dict should have: ma_giao_dich, ten_to_khai, ky_tinh_thue, lan_nop, ngay_nop
    """
    return tax_service.batch_download(driver, wait, download_items)
@router.post("/search_obligation_information")
def search_obligation_information():
    return tax_service.search_obligation_information(driver, wait)

@router.get("/display_obligation")
def display_obligation():
    return tax_service.display_obligation(driver, wait)

@router.post("/api/forgot-password")
async def forgot_password(request: Request):
    data = await request.json()
    email = data.get("email")
    if not email:
        raise HTTPException(status_code=400, detail="Vui lòng cung cấp địa chỉ email.")

    # --- TODO: Implement Backend Logic --- 
    conn = None
    cur = None
    try:
        conn = get_connection()
        cur = conn.cursor()
        cur.execute("SELECT username FROM E_TAX.users WHERE email=:1", (email,))
        user = cur.fetchone()

        if not user:
            logging.warning(f"Password reset requested for non-existent email: {email}")
            # For security, return a generic success message even if user not found
            # to avoid leaking information.
            return {"success": True, "message": "Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu qua email đó."}
        else:
            logging.info(f"User found for password reset: {email}")

        # 2. Generate a unique reset token and set expiry time
        reset_token = str(uuid.uuid4())
        expiry_time = datetime.now() + timedelta(minutes=10) # Token expires in 1 hour

        # 3. Store the email, reset_token, and expiry_time in your database
        # You might need a dedicated table for password reset tokens
        # Example using current connection (adjust table/columns as needed):
        try:
             # Clean up any existing tokens for this email
             cur.execute("DELETE FROM E_TAX.password_reset_tokens WHERE email=:1", (email,))
             # Insert the new token
             cur.execute("INSERT INTO E_TAX.password_reset_tokens (email, token, expiry_time) VALUES (:1, :2, :3)",
                        (email, reset_token, expiry_time))
             conn.commit()
        except Exception as db_error:
             print(f"Database error saving reset token: {db_error}")
             # Rollback changes if saving token failed
             conn.rollback()
             # Return generic success to avoid exposing backend issues
             return {"success": True, "message": "Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu qua email đó."}

        # 4. Send email to the user with the reset_token
        # You need to implement send_reset_email function using your email service
        # The email should contain the reset_token and a link for the user to click
        # or instructions to enter the code on the reset password form.
        # Example placeholder call:
        try:
            send_reset_email(email, reset_token)
        except Exception as email_error:
            print(f"Failed to send reset email to {email}: {email_error}")
        #     # Decide how to handle email sending failure - rollback token or just log?
        #     # For now, we'll return success assuming the token was saved.

        # Return a generic success message for security
        return {"success": True, "message": "Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu qua email đó."}

    except Exception as e:
        print(f"Forgot password backend error: {e}")
        raise HTTPException(status_code=500, detail="Đã xảy ra lỗi trong quá trình xử lý yêu cầu.")
    finally:
        if cur:
            cur.close()
        if conn:
            conn.close()
    # --- End Backend Logic --- 

@router.post("/api/reset-password")
async def reset_password(request: Request):
    data = await request.json()
    email = data.get("email")
    reset_token = data.get("code")
    new_password = data.get("new_password")

    if not email or not reset_token or not new_password:
        raise HTTPException(status_code=400, detail="Vui lòng cung cấp đầy đủ thông tin.")

    # --- TODO: Implement Backend Logic --- 
    conn = None
    cur = None
    try:
        conn = get_connection()
        cur = conn.cursor()

        # 1. Find the token in the database using email and reset_token
        cur.execute("SELECT expiry_time FROM E_TAX.password_reset_tokens WHERE email=:1 AND token=:2",
                    (email, reset_token))
        token_record = cur.fetchone()

        if not token_record or token_record[0] < datetime.now():
            # 2. If not found or expired, return error
            raise HTTPException(status_code=400, detail="Mã xác nhận không hợp lệ hoặc đã hết hạn.")

        # 3. Update the user's password in the database
        hashed_password = bcrypt.hash(new_password) # Hash the new password
        cur.execute("UPDATE E_TAX.users SET password=:1 WHERE email=:2",
                    (hashed_password, email))

        # 4. Invalidate or delete the used token from the database
        cur.execute("DELETE FROM E_TAX.password_reset_tokens WHERE email=:1 AND token=:2",
                    (email, reset_token))

        conn.commit()

        # 5. Return success message
        return {"success": True, "message": "Đặt lại mật khẩu thành công. Vui lòng đăng nhập."}

    except HTTPException as he:
         # Re-raise HTTPException to be handled by FastAPI
         raise he
    except Exception as e:
        print(f"Reset password backend error: {e}")
        # Rollback changes if anything went wrong after commit
        if conn:
            conn.rollback()
        raise HTTPException(status_code=500, detail="Đã xảy ra lỗi trong quá trình đặt lại mật khẩu.")
    finally:
        if cur:
            cur.close()
        if conn:
            conn.close()
    # --- End Backend Logic --- 

