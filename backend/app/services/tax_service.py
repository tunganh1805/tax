import time
import re
from io import BytesIO
import requests
from fastapi import HTTPException, Form
from fastapi.responses import StreamingResponse
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import NoSuchElementException, WebDriverException, TimeoutException
import json
import os
from datetime import datetime
import pandas as pd
from contextlib import contextmanager
from selenium.webdriver.support.ui import WebDriverWait
import unicodedata
import zipfile
from app.core.logger import tax_service_logger, log_tax_operation, log_error


def remove_accents(input_str):
    if not input_str:
        return ""
    nfkd_form = unicodedata.normalize('NFKD', input_str)
    return u"".join([c for c in nfkd_form if not unicodedata.combining(c)])

def sanitize_filename(filename):
    # Remove accents
    filename = remove_accents(filename)
    # Replace spaces and slashes with underscores
    filename = filename.replace(' ', '_').replace('/', '-')
    # Remove any characters that are not alphanumeric, underscore, dash, or dot
    filename = re.sub(r'[^a-zA-Z0-9_\-\.]', '', filename)
    return filename

def check_session(driver):
    try:
        current_url = driver.current_url
        print(f"[DEBUG] Current URL: {current_url}")  # In ra URL hiện tại

        if current_url == "data:,":
            print("[DEBUG] Session invalid: current_url is 'data:,'")
            return False
        if "login" in current_url.lower():
            print("[DEBUG] Session invalid: current_url contains 'login'")
            return False

        print("[DEBUG] Session is valid")
        return True
    except Exception as e:
        print(f"[ERROR] Error checking session: {str(e)}")
        return False

def access_login_page(driver, wait, url_manager):
    url_initial = "https://thuedientu.gdt.gov.vn/etaxnnt/Request"
    driver.get(url_initial)
    try:
        session_id = wait.until(EC.presence_of_element_located((By.NAME, 'dse_sessionId'))).get_attribute('value')
        application_id = wait.until(EC.presence_of_element_located((By.NAME, 'dse_applicationId'))).get_attribute('value')
        page_id = wait.until(EC.presence_of_element_located((By.NAME, 'dse_pageId'))).get_attribute('value')
        url_new = (
            f"https://thuedientu.gdt.gov.vn/etaxnnt/Request?"
            f"&dse_sessionId={session_id}"
            f"&dse_applicationId={application_id}"
            f"&dse_pageId={page_id}"
            f"&dse_operationName=corpIndexProc"
            f"&dse_errorPage=error_page.jsp"
            f"&dse_processorState=initial"
            f"&dse_nextEventName=login"
        )
        url_manager.current_url = url_new
        driver.get(url_new)
        return {"message": "Accessed login page."}
    except TimeoutException:
        raise HTTPException(status_code=500, detail="Timeout waiting for page elements")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error accessing page: {str(e)}")

def get_captcha(driver, wait):
    try:
        captcha_image_element = wait.until(
            EC.presence_of_element_located((By.ID, "safecode")),
            message="Waiting for captcha image to load"
        )
        captcha_image_url = captcha_image_element.get_attribute('src')
        browser_cookies = driver.get_cookies()
        cookies = {cookie['name']: cookie['value'] for cookie in browser_cookies}
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
            'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
            'Accept-Encoding': 'gzip, deflate, br',
            'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
            'Referer': driver.current_url,
            'Connection': 'keep-alive',
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache'
        }
        response = requests.get(
            captcha_image_url,
            headers=headers,
            cookies=cookies,
            verify=False,
            timeout=10,
            stream=True
        )
        if response.status_code == 200:
            image_data = response.content
            return StreamingResponse(
                BytesIO(image_data),
                media_type="image/jpeg",
                headers={
                    "Cache-Control": "no-cache, no-store, must-revalidate",
                    "Pragma": "no-cache",
                    "Expires": "0",
                    "Content-Type": "image/jpeg",
                    "Content-Length": str(len(image_data))
                }
            )
        else:
            raise HTTPException(status_code=500, detail="Failed to fetch captcha image")
    except TimeoutException:
        raise HTTPException(status_code=500, detail="Timeout waiting for captcha element")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting captcha: {str(e)}")

def refresh(driver, url_manager):
    driver.get(url_manager.current_url)
    time.sleep(2)
    return {"message": "Captcha refreshed"}

def refresh_captcha(driver, wait):
    try:
        driver.get("https://thuedientu.gdt.gov.vn/etaxnnt/Request")
        time.sleep(2)
        captcha_image_element = wait.until(
            EC.presence_of_element_located((By.ID, "safecode")),
            message="Waiting for new captcha to load"
        )
        captcha_image_url = captcha_image_element.get_attribute('src')
        browser_cookies = driver.get_cookies()
        cookies = {cookie['name']: cookie['value'] for cookie in browser_cookies}
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
            'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
            'Accept-Encoding': 'gzip, deflate, br',
            'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
            'Referer': driver.current_url,
            'Connection': 'keep-alive',
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache'
        }
        response = requests.get(
            captcha_image_url,
            headers=headers,
            cookies=cookies,
            verify=False,
            timeout=10,
            stream=True
        )
        if response.status_code == 200:
            image_data = response.content
            return StreamingResponse(
                BytesIO(image_data),
                media_type="image/jpeg",
                headers={
                    "Cache-Control": "no-cache, no-store, must-revalidate",
                    "Pragma": "no-cache",
                    "Expires": "0",
                    "Content-Type": "image/jpeg",
                    "Content-Length": str(len(image_data))
                }
            )
        else:
            raise HTTPException(status_code=500, detail="Failed to fetch new captcha image")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error refreshing captcha: {str(e)}")

def login(driver, wait, username, password, captcha_code):
    try:
        tax_service_logger.info(f"Starting tax system login for user: {username}")
        log_tax_operation("login", None, {"username": username})
        try:
            username_input = wait.until(EC.presence_of_element_located((By.ID, "_userName")))
            password_input = wait.until(EC.presence_of_element_located((By.ID, "password")))
            captcha_input = wait.until(EC.presence_of_element_located((By.ID, "vcode")))
            login_button = wait.until(EC.element_to_be_clickable((By.ID, "dangnhap")))

            username_input.clear()
            username_input.send_keys(username)
            password_input.clear()
            password_input.send_keys(password)
            captcha_input.clear()
            captcha_input.send_keys(captcha_code)

            login_button.click()
            time.sleep(3)  # Wait for login process
            
            # Check for login success
            if "login" in driver.current_url.lower():
                error_messages = driver.find_elements(By.CSS_SELECTOR, ".error-message, .alert-danger")
                if error_messages:
                    error_text = error_messages[0].text.strip()
                    print(f"[DEBUG] Found error message: {error_text}")
                    raise HTTPException(
                        status_code=401, 
                        detail={
                            "message": f"Đăng nhập thất bại: {error_text}",
                            "refresh_captcha": True
                        }
                    )
                else:
                    raise HTTPException(
                        status_code=401, 
                        detail={
                            "message": "Đăng nhập thất bại, vui lòng thử lại",
                            "refresh_captcha": True
                        }
                    )
            
            # Wait for the page to load after login
            time.sleep(5)
            screenshot_path = "login_success.png"
            driver.save_screenshot(screenshot_path)
            print(f"[INFO] Screenshot saved to {screenshot_path}")
            try:
                # Try to find and click the menu using JavaScript
                menu_script = """
                    var menu = document.querySelector('li.li-3');
                    if (menu) {
                        menu.click();
                        return true;
                    }
                    return false;
                """
                menu_clicked = driver.execute_script(menu_script)
                if not menu_clicked:
                    raise Exception("Could not find menu element")
                
                time.sleep(2)
                
                # Try to find and click the search menu using JavaScript
                search_script = """
                    var searchMenu = document.querySelector('li[onclick*="traCuuToKhaiProc"]');
                    if (searchMenu) {
                        searchMenu.click();
                        return true;
                    }
                    return false;
                """
                search_clicked = driver.execute_script(search_script)
                if not search_clicked:
                    raise Exception("Could not find search menu element")
                
                time.sleep(2)
                return {"message": "Login successful"}
                
            except Exception as nav_error:
                print(f"[ERROR] Navigation error: {str(nav_error)}")
                # If navigation fails but login was successful, return success anyway
                return {
                    "message": "Đăng nhập thành công",
                    "warning": "Không thể tự động chuyển trang, vui lòng chọn menu thủ công"
                }
                
        except NoSuchElementException as e:
            print(f"[ERROR] Element not found: {str(e)}")
            raise HTTPException(
                status_code=500,
                detail={
                    "message": "Không thể tìm thấy các phần tử đăng nhập",
                    "refresh_captcha": True
                }
            )
            
    except WebDriverException as e:
        print(f"[ERROR] WebDriver error: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail={
                "message": "Lỗi trình duyệt, vui lòng thử lại",
                "refresh_captcha": True
            }
        )
        
    except Exception as e:
        print(f"[ERROR] Unexpected error: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail={
                "message": f"Lỗi không xác định: {str(e)}",
                "refresh_captcha": True
            }
        )
    finally:
        tax_service_logger.info(f"Tax system login successful for user: {username}")

def search(driver, wait, from_date, to_date, maTKhai):
    try:
        
        if not check_session(driver):
            raise HTTPException(status_code=401, detail="Session expired, please login again")

        current_url = driver.current_url

        if current_url == "data:," or "login" in current_url.lower():
            driver.get("https://thuedientu.gdt.gov.vn/etaxnnt/Request")
            time.sleep(2)
            raise HTTPException(status_code=401, detail="Please login first")

        if "traCuuToKhaiProc" not in current_url:
            try:
                menu = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "li.li-3")))
                menu.click()
                time.sleep(2)

                search_menu = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "li[onclick*='traCuuToKhaiProc']")))
                search_menu.click()
                time.sleep(2)
            except Exception as e:
                print("[ERROR] Failed to navigate to search page:", str(e))
                raise HTTPException(status_code=500, detail=f"Failed to navigate to search page: {str(e)}")

        try:
            iframe = wait.until(EC.presence_of_element_located((By.ID, "tranFrame")))
            driver.switch_to.frame(iframe)
        except Exception as e:
            print("[ERROR] Failed to switch to iframe:", str(e))
            driver.switch_to.default_content()
            raise HTTPException(status_code=500, detail=f"Failed to switch to iframe: {str(e)}")

        if maTKhai != "00":
            try:
                tax_type_select = wait.until(EC.presence_of_element_located((By.ID, "maTKhai")))
                driver.execute_script("arguments[0].value = '';", tax_type_select)
                
                script = f"""
                    var select = arguments[0];
                    var value = arguments[1];
                    for(var i = 0; i < select.options.length; i++) {{
                        if(select.options[i].value === value) {{
                            select.selectedIndex = i;
                            select.dispatchEvent(new Event('change'));
                            break;
                        }}
                    }}
                """
                driver.execute_script(script, tax_type_select, maTKhai)

                selected_value = driver.execute_script("return arguments[0].value;", tax_type_select)

                if selected_value != maTKhai:
                    tax_type_select.click()
                    time.sleep(1)
                    option = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, f"select#maTKhai option[value='{maTKhai}']")))
                    option.click()
                    time.sleep(1)
            except Exception as e:
                print("[WARN] Failed to select maTKhai but continuing:", str(e))
                pass

        try:
            from_input = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "input#qryFromDate")))
            to_input = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "input#qryToDate")))
            driver.execute_script("arguments[0].value = '';", from_input)
            driver.execute_script("arguments[0].value = arguments[1];", from_input, from_date)
            driver.execute_script("arguments[0].value = '';", to_input)
            driver.execute_script("arguments[0].value = arguments[1];", to_input, to_date)
        except Exception as e:
            print("[ERROR] Failed to set dates:", str(e))
            driver.switch_to.default_content()
            raise HTTPException(status_code=500, detail=f"Failed to set dates: {str(e)}")

        try:
            search_button = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "input.button_vuong.awesome")))
            driver.execute_script("arguments[0].click();", search_button)
        except Exception as e:
            print("[ERROR] Failed to click search button:", str(e))
            driver.switch_to.default_content()
            raise HTTPException(status_code=500, detail=f"Failed to click search button: {str(e)}")

        time.sleep(3)
        driver.switch_to.default_content()
        return {"message": "Search completed"}

    except NoSuchElementException as e:
        print("[ERROR] Element not found:", str(e))
        driver.switch_to.default_content()
        raise HTTPException(status_code=400, detail=f"Element not found: {str(e)}")

    except WebDriverException as e:
        print("[ERROR] Selenium error:", str(e))
        driver.switch_to.default_content()
        raise HTTPException(status_code=500, detail=f"Selenium error: {str(e)}")

    except Exception as e:
        print("[ERROR] Unexpected error:", str(e))
        driver.switch_to.default_content()
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")

def display(driver, wait):
    try:
        if not check_session(driver):
            raise HTTPException(status_code=401, detail="Session expired, please login again")
        
        iframe = wait.until(EC.presence_of_element_located((By.ID, "tranFrame")))
        driver.switch_to.frame(iframe)
        
        try:
            # Initialize data list to store all pages' data
            all_data = []
            skip_indices = set()
            current_page = 1
            total_pages = 1
            
            # Get total pages from pagination info
            try:
                pagination_div = wait.until(EC.presence_of_element_located((By.ID, "currAcc")))
                page_text = pagination_div.text.strip()
                # Extract total pages from text like "Trang 1/2"
                match = re.search(r"Trang\s+\d+/(\d+)", page_text)
                if match:
                    total_pages = int(match.group(1))
                    print(f"[DEBUG] Found {total_pages} total pages")
            except Exception as e:
                print(f"[WARN] Could not determine total pages: {str(e)}")
            
            while current_page <= total_pages:
                print(f"[DEBUG] Processing page {current_page}/{total_pages}")
                
                # Wait for table to be present
                table = wait.until(EC.presence_of_element_located((By.ID, "data_content_onday")))
                rows = table.find_elements(By.TAG_NAME, "tr")
                
                # Process current page data
                for i, row in enumerate(rows):
                    headers = row.find_elements(By.TAG_NAME, "th")
                    if headers:
                        header_texts = [th.text.strip() for th in headers]
                        for idx, text in enumerate(header_texts):
                            if text in ["Gửi phụ lục", "Tải thông báo"]:
                                skip_indices.add(idx)
                        filtered_header = [text for idx, text in enumerate(header_texts) if idx not in skip_indices]
                        if not all_data:  # Only add headers once
                            all_data.append(filtered_header)
                        continue
                        
                    cols = row.find_elements(By.TAG_NAME, "td")
                    if cols:
                        row_data = []
                        for idx, col in enumerate(cols):
                            if idx in skip_indices:
                                continue
                                
                            cell_text = col.text.strip()
                            # If this is the column with the download link
                            if "Tờ khai/Phụ lục" in (all_data[0][len(row_data)] if all_data and all_data[0] else ""):
                                try:
                                    # Try to find the download link and extract maGiaoDich
                                    link = col.find_element(By.TAG_NAME, "a")
                                    onclick = link.get_attribute("onclick")
                                    if onclick and "downloadBke" in onclick:
                                        # Extract maGiaoDich from downloadBke('number')
                                        match = re.search(r"downloadBke\('(\d+)'\)", onclick)
                                        if match:
                                            ma_giao_dich = match.group(1)
                                            # Add maGiaoDich to the appropriate column if it doesn't exist
                                            ma_giao_dich_idx = all_data[0].index("Mã giao dịch") if "Mã giao dịch" in all_data[0] else -1
                                            if ma_giao_dich_idx >= 0 and len(row_data) > ma_giao_dich_idx and not row_data[ma_giao_dich_idx]:
                                                row_data[ma_giao_dich_idx] = ma_giao_dich
                                except Exception as e:
                                    print(f"Error extracting maGiaoDich: {e}")
                                    
                            row_data.append(cell_text)
                        all_data.append(row_data)
                
                # Move to next page if not on last page
                if current_page < total_pages:
                    try:
                        # Try to find and click the next page link
                        next_page_link = wait.until(EC.element_to_be_clickable(
                            (By.CSS_SELECTOR, f"#currAcc a[href*='pn={current_page + 1}']")
                        ))
                        next_page_link.click()
                    except Exception as e:
                        print(f"[WARN] Could not find next page link, trying JavaScript navigation: {str(e)}")
                        # Use JavaScript to navigate to next page
                        driver.execute_script(f"gotoPage({current_page + 1}, 'gotoPageNO_listTKhai')")
                    
                    # Wait for page load and table to be present
                    time.sleep(2)
                    wait.until(EC.presence_of_element_located((By.ID, "data_content_onday")))
                
                current_page += 1
            
            if len(all_data) <= 1:
                driver.switch_to.default_content()
                return {
                    "table": [["Không có dữ liệu"]],
                    "style": {
                        "textAlign": "center",
                        "fontSize": "24px",
                        "fontWeight": "bold",
                        "padding": "20px"
                    }
                }
            
            driver.switch_to.default_content()
            return {"table": all_data}
            
        except TimeoutException:
            driver.switch_to.default_content()
            return {
                "table": [["Không có dữ liệu"]],
                "style": {
                    "textAlign": "center",
                    "fontSize": "24px",
                    "fontWeight": "bold",
                    "padding": "20px"
                }
            }
    except Exception as e:
        driver.switch_to.default_content()
        return {
            "table": [["Không có dữ liệu"]],
            "style": {
                "textAlign": "center",
                "fontSize": "24px",
                "fontWeight": "bold",
                "padding": "20px"
            }
        }

def get_period_by_declaration_name(name):
    if not name:
        return ''
    
    # Bỏ phần (00-Hoạt động sản xuất kinh doanh thông thường-) ở cuối
    clean_name = re.sub(r'\(00-[^)]*\)$', '', name).strip()
    
    # Load tax declarations data
    try:
        # Get the absolute path to the backend directory
        current_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        json_path = os.path.join(current_dir, 'tax_declarations.json')
        
        with open(json_path, 'r', encoding='utf-8') as f:
            tax_declarations_data = json.load(f)
    except Exception as e:
        print(f"Error loading tax declarations: {e}")
        return ''
    
    for group in tax_declarations_data:
        if isinstance(group.get('declarations'), list):
            for item in group['declarations']:
                if not item.get('name'):
                    continue
                # Chuẩn hóa tên tờ khai để so sánh
                normalized_input = re.sub(r'[\s\/-]+', '', clean_name.lower())
                normalized_json = re.sub(r'[\s\/-]+', '', item['name'].lower())
                
                if normalized_input == normalized_json:
                    return item.get('period', '')
    return ''

def download_file_bytes(driver, wait, ma_giao_dich, ten_to_khai=None, ky_tinh_thue=None, lan_nop=None, ngay_nop=None):
    try:
        try:
            driver.switch_to.default_content()
            iframe = wait.until(
                EC.presence_of_element_located((By.ID, "tranFrame"))
            )
            driver.switch_to.frame(iframe)
        except Exception:
            driver.switch_to.default_content()
        try:
            session_id = wait.until(EC.presence_of_element_located((By.NAME, 'dse_sessionId'))).get_attribute('value')
            application_id = wait.until(EC.presence_of_element_located((By.NAME, 'dse_applicationId'))).get_attribute('value')
            page_id = wait.until(EC.presence_of_element_located((By.NAME, 'dse_pageId'))).get_attribute('value')
            processor_id = wait.until(EC.presence_of_element_located((By.NAME, 'dse_processorId'))).get_attribute('value')
            if not session_id or not processor_id:
                raise ValueError("Could not find session_id or processor_id")
        except Exception:
            raise HTTPException(status_code=401, detail="Session expired or invalid")

        # Determine the download type
        download_type = "downTkhai"  # default
        try:
            table = wait.until(EC.presence_of_element_located((By.ID, "data_content_onday")))
            rows = table.find_elements(By.TAG_NAME, "tr")
            for row in rows:
                cols = row.find_elements(By.TAG_NAME, "td")
                for col in cols:
                    links = col.find_elements(By.TAG_NAME, "a")
                    for link in links:
                        onclick = link.get_attribute("onclick")
                        if onclick:
                            if "downloadBke" in onclick:
                                match = re.search(r"downloadBke\('(\d+)'\)", onclick)
                                if match and match.group(1) == ma_giao_dich:
                                    download_type = "downBke"
                                    break
                            elif "downloadTkhai" in onclick:
                                match = re.search(r"downloadTkhai\('(\d+)'\)", onclick)
                                if match and match.group(1) == ma_giao_dich:
                                    download_type = "downTkhai"
                                    break
                    if download_type != "downTkhai":
                        break
                if download_type != "downTkhai":
                    break
        except Exception as e:
            print(f"Error determining download type: {e}")
            # Keep default download_type as "downTkhai"

        cookies = {cookie['name']: cookie['value'] for cookie in driver.get_cookies()}
        download_url = (
            f"https://thuedientu.gdt.gov.vn/etaxnnt/Request"
            f"?dse_sessionId={session_id}"
            f"&dse_applicationId={application_id}"
            f"&dse_operationName=traCuuToKhaiProc"
            f"&dse_pageId={page_id}"
            f"&dse_processorState=viewTraCuuTkhai"
            f"&dse_processorId={processor_id}"
            f"&dse_nextEventName={download_type}"
            f"&messageId={ma_giao_dich}"
        )
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
            'Accept': 'application/xml,application/x-pdf,application/octet-stream,*/*',
            'Accept-Encoding': 'gzip, deflate, br',
            'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
            'Referer': driver.current_url,
            'Connection': 'keep-alive'
        }
        try:
            response = requests.get(
                download_url,
                cookies=cookies,
                headers=headers,
                verify=False,
                stream=True,
                timeout=30
            )
            if response.status_code == 200:
                # Set content type based on download type
                if download_type == "downBke":
                    content_type = "application/vnd.ms-excel.sheet.macroEnabled.12"
                else:
                    content_type = response.headers.get('Content-Type', 'application/xml')
                # Use .xlsx extension for downloadBke type
                file_extension = ".xlsx" if download_type == "downBke" else ".xml"
                # Get ma_to_khai from ten_to_khai
                ma_to_khai = get_period_by_declaration_name(ten_to_khai) if ten_to_khai else ''
                # Build filename with additional information and sanitize it
                filename_parts = [f"{ma_giao_dich}"]
                if ma_to_khai:
                    filename_parts.append(ma_to_khai)
                if ky_tinh_thue:
                    filename_parts.append(f"Ky{sanitize_filename(ky_tinh_thue)}")
                if lan_nop:
                    filename_parts.append(f"Lan{sanitize_filename(lan_nop)}")
                if ngay_nop:
                    filename_parts.append(f"Ngay{sanitize_filename(ngay_nop)}")
                filename = "_".join(filename_parts) + file_extension
                return filename, response.content, content_type
            else:
                raise HTTPException(status_code=response.status_code, 
                                  detail=f"Download failed with status {response.status_code}")
        except requests.RequestException as e:
            raise HTTPException(status_code=500, detail=f"Request error: {str(e)}")
    except Exception as e:
        try:
            driver.switch_to.default_content()
        except:
            pass
        raise HTTPException(status_code=500, detail=f"Lỗi tải file: {str(e)}")
    finally:
        try:
            driver.switch_to.default_content()
        except:
            pass

def download(driver, wait, ma_giao_dich, ten_to_khai=None, ky_tinh_thue=None, lan_nop=None, ngay_nop=None):
    filename, file_bytes, content_type = download_file_bytes(driver, wait, ma_giao_dich, ten_to_khai, ky_tinh_thue, lan_nop, ngay_nop)
    temp_file = BytesIO(file_bytes)
    return StreamingResponse(
        temp_file,
        media_type=content_type,
        headers={
            'Content-Disposition': f'attachment; filename="{filename}"',
            'Content-Type': content_type,
            'Content-Length': str(len(file_bytes))
        }
    )

def get_tax_obligation(driver, wait):
    try:
        if not check_session(driver):
            raise HTTPException(status_code=401, detail="Session expired, please login again")

        current_url = driver.current_url
        print(f"[DEBUG] Current URL before navigation: {current_url}")

        if current_url == "data:," or "login" in current_url.lower():
            driver.get("https://thuedientu.gdt.gov.vn/etaxnnt/Request")
            time.sleep(2)
            raise HTTPException(status_code=401, detail="Please login first")

        # Try to navigate to the tax declaration page
        if "corpDKyTKhaiProc" not in current_url:
            try:
                # First try using JavaScript to find and click the menu
                menu_script = """
                    var menu = document.querySelector('li.li-3');
                    if (menu) {
                        menu.click();
                        return true;
                    }
                    return false;
                """
                menu_clicked = driver.execute_script(menu_script)
                if not menu_clicked:
                    # If JavaScript fails, try traditional Selenium approach
                    menu = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "li.li-3")))
                    menu.click()
                time.sleep(2)

                # Try to find and click the search menu using JavaScript
                search_script = """
                    var searchMenu = document.querySelector('li[onclick*="corpDKyTKhaiProc"]');
                    if (searchMenu) {
                        searchMenu.click();
                        return true;
                    }
                    return false;
                """
                search_clicked = driver.execute_script(search_script)
                if not search_clicked:
                    # If JavaScript fails, try traditional Selenium approach
                    search_menu = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "li[onclick*='corpDKyTKhaiProc']")))
                    search_menu.click()
                time.sleep(2)
            except Exception as e:
                print(f"[ERROR] Failed to navigate to search page: {str(e)}")
                # Take a screenshot for debugging
                driver.save_screenshot("navigation_error.png")
                raise HTTPException(status_code=500, detail=f"Failed to navigate to search page: {str(e)}")

        try:
            # Wait for iframe and switch to it
            iframe = wait.until(EC.presence_of_element_located((By.ID, "tranFrame")))
            driver.switch_to.frame(iframe)
            
            # Parse the tax declaration table
            tax_declarations = parse_tax_declaration_table(driver, wait)
            
            # Switch back to default content
            driver.switch_to.default_content()
            
            return {
                "status": "success",
                "data": tax_declarations
            }
            
        except Exception as e:
            print(f"[ERROR] Failed to switch to iframe or parse table: {str(e)}")
            driver.switch_to.default_content()
            # Take a screenshot for debugging
            driver.save_screenshot("iframe_error.png")
            raise HTTPException(status_code=500, detail=f"Failed to switch to iframe or parse table: {str(e)}")
            
    except Exception as e:
        print(f"[ERROR] Failed to get tax obligation: {str(e)}")
        driver.switch_to.default_content()
        # Take a screenshot for debugging
        driver.save_screenshot("general_error.png")
        raise HTTPException(status_code=500, detail=f"Failed to get tax obligation: {str(e)}")

def parse_tax_declaration_table(driver, wait):
    try:
        # Wait for table to be present with a longer timeout
        wait = WebDriverWait(driver, 30)  # Increased timeout to 30 seconds
        table = wait.until(EC.presence_of_element_located((By.TAG_NAME, "table")))
        
        # Take a screenshot of the table for debugging
        driver.save_screenshot("table_view.png")
        
        # Get all rows
        rows = table.find_elements(By.TAG_NAME, "tr")
        if not rows:
            print("[WARN] No rows found in table")
            return []
            
        # Initialize data list to store all rows
        data = []
        current_category = None
        
        for row in rows:
            try:
                # Check if this is a category header row
                category_cell = row.find_elements(By.TAG_NAME, "td")
                if len(category_cell) == 1 and category_cell[0].get_attribute("colspan") == "5":
                    current_category = category_cell[0].text.strip()
                    print(f"[DEBUG] Found category: {current_category}")
                    continue
                    
                # Get all cells in the row
                cells = row.find_elements(By.TAG_NAME, "td")
                if len(cells) == 5:  # Regular data row
                    try:
                        ma_to_khai = cells[4].find_element(By.TAG_NAME, "input").get_attribute("value")
                    except NoSuchElementException:
                        ma_to_khai = cells[4].text.strip()
                        
                    row_data = {
                        "stt": cells[0].text.strip(),
                        "to_khai": cells[1].text.strip(),
                        "loai_ky_ke_khai": cells[2].text.strip(),
                        "ky_bat_dau": cells[3].text.strip(),
                        "ma_to_khai": ma_to_khai,
                        "category": current_category
                    }
                    data.append(row_data)
                    print(f"[DEBUG] Parsed row: {row_data}")
            except Exception as row_error:
                print(f"[WARN] Error parsing row: {str(row_error)}")
                continue
                
        if not data:
            print("[WARN] No data rows found in table")
            
        return data
        
    except Exception as e:
        print(f"[ERROR] Failed to parse tax declaration table: {str(e)}")
        # Take a screenshot for debugging
        driver.save_screenshot("parse_error.png")
        raise HTTPException(status_code=500, detail=f"Failed to parse tax declaration table: {str(e)}")

def batch_download(driver, wait, download_items):
    try:
        print(f"[DEBUG] Starting batch download for {len(download_items)} items")
        zip_buffer = BytesIO()
        with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
            for index, item in enumerate(download_items, 1):
                try:
                    print(f"[DEBUG] Processing item {index}/{len(download_items)}")
                    print(f"[DEBUG] Download parameters: {item}")
                    filename, file_bytes, _ = download_file_bytes(
                        driver, wait,
                        item['ma_giao_dich'],
                        item.get('ten_to_khai'),
                        item.get('ky_tinh_thue'),
                        item.get('lan_nop'),
                        item.get('ngay_nop')
                    )
                    
                    # Xử lý tên file để tránh tạo folder
                    safe_filename = filename.replace('/', '-').replace('\\', '-')
                    print(f"[DEBUG] Original filename: {filename}")
                    print(f"[DEBUG] Safe filename: {safe_filename}")
                    
                    print(f"[DEBUG] File bytes size: {len(file_bytes)} bytes")
                    if len(file_bytes) == 0:
                        print(f"[WARN] Empty file for {safe_filename}")
                        continue
                        
                    # Thêm file vào zip với tên đã được xử lý
                    zip_file.writestr(safe_filename, file_bytes)
                    print(f"[DEBUG] Successfully added {safe_filename} to zip")
                except Exception as e:
                    print(f"[ERROR] Error downloading file {item['ma_giao_dich']}: {str(e)}")
                    continue
                    
        zip_buffer.seek(0)
        zip_size = len(zip_buffer.getvalue())
        print(f"[DEBUG] Final zip file size: {zip_size} bytes")
        if zip_size == 0:
            print("[WARN] Created zip file is empty")
            raise HTTPException(status_code=500, detail="No files were successfully downloaded")
            
        return StreamingResponse(
            zip_buffer,
            media_type='application/zip',
            headers={
                'Content-Disposition': 'attachment; filename="tax_declarations.zip"',
                'Content-Type': 'application/zip'
            }
        )
    except Exception as e:
        print(f"[ERROR] Error creating batch download: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error creating batch download: {str(e)}")
    finally:
        try:
            driver.switch_to.default_content()
        except:
            pass
def search_obligation_information(driver, wait):
    """
    Truy cập trang nghĩa vụ và nhấn nút 'Truy vấn' (không cần nhập mã số thuế).
    """
    try:
        if not check_session(driver):
            raise HTTPException(status_code=401, detail="Session expired, please login again")

        current_url = driver.current_url
        if current_url == "data:," or "login" in current_url.lower():
            driver.get("https://thuedientu.gdt.gov.vn/etaxnnt/Request")
            time.sleep(2)
            raise HTTPException(status_code=401, detail="Please login first")

        if "corpQueryNVTProc" not in current_url:
            try:
                menu = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "li.li-5")))
                menu.click()
                time.sleep(2)
                search_menu = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "li[onclick*='corpQueryNVTProc']")))
                search_menu.click()
                time.sleep(2)
            except Exception as e:
                raise HTTPException(status_code=500, detail=f"Failed to navigate to obligation page: {str(e)}")

        # Chuyển vào iframe
        iframe = wait.until(EC.presence_of_element_located((By.ID, "tranFrame")))
        driver.switch_to.frame(iframe)

        # Nhấn nút "Truy vấn"
        search_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "input[type='button'][value='Truy vấn']")))
        search_btn.click()
        time.sleep(3)
        driver.switch_to.default_content()
        return {"message": " nghĩa vụ thành công"}
    except Exception as e:
        driver.switch_to.default_content()
        raise HTTPException(status_code=500, detail=f"Lỗi tra cứu nghĩa vụ: {str(e)}")
def display_obligation(driver, wait):
    """
    Lấy dữ liệu bảng nghĩa vụ thuế sau khi đã truy vấn.
    """
    try:
        if not check_session(driver):
            raise HTTPException(status_code=401, detail="Session expired, please login again")

        # Chuyển vào iframe chứa bảng nghĩa vụ
        iframe = wait.until(EC.presence_of_element_located((By.ID, "tranFrame")))
        driver.switch_to.frame(iframe)

        # Tìm bảng dữ liệu nghĩa vụ
        try:
            # Tìm bảng theo id hoặc class phù hợp với giao diện thực tế
            table = wait.until(EC.presence_of_element_located((By.ID, "data_content_onday")))
        except TimeoutException:
            driver.switch_to.default_content()
            return {
                "table": [["Không tìm thấy bảng dữ liệu nghĩa vụ"]],
                "style": {
                    "textAlign": "center",
                    "fontSize": "16px",
                    "fontWeight": "bold",
                    "padding": "20px",
                    "color": "red"
                }
            }

        rows = table.find_elements(By.TAG_NAME, "tr")
        all_data = []
        for i, row in enumerate(rows):
            # Lấy header
            headers = row.find_elements(By.TAG_NAME, "th")
            if headers:
                header_texts = [th.text.strip() for th in headers]
                all_data.append(header_texts)
                continue
            # Lấy dữ liệu từng dòng
            cols = row.find_elements(By.TAG_NAME, "td")
            if cols:
                row_data = [col.text.strip() for col in cols]
                all_data.append(row_data)

        driver.switch_to.default_content()

        # Nếu không có dữ liệu thực sự
        if len(all_data) <= 1:
            return {
                "table": [["Không tìm thấy bảng dữ liệu nghĩa vụ"]],
                "style": {
                    "textAlign": "center",
                    "fontSize": "16px",
                    "fontWeight": "bold",
                    "padding": "20px",
                    "color": "red"
                }
            }

        return {"table": all_data}

    except Exception as e:
        driver.switch_to.default_content()
        return {
            "table": [["Không tìm thấy bảng dữ liệu nghĩa vụ"]],
            "style": {
                "textAlign": "center",
                "fontSize": "16px",
                "fontWeight": "bold",
                "padding": "20px",
                "color": "red"
            }
        }