import logging
import logging.handlers
import os
from datetime import datetime
from pathlib import Path

# Tạo thư mục logs nếu chưa tồn tại
log_dir = Path(__file__).parent.parent.parent / "logs"
log_dir.mkdir(exist_ok=True)

# Cấu hình logging
def setup_logger(name: str, log_file: str = None, level=logging.INFO):
    """
    Thiết lập logger với rotation và formatting
    """
    logger = logging.getLogger(name)
    logger.setLevel(level)
    
    # Tránh duplicate handlers
    if logger.handlers:
        return logger
    
    # Format cho log
    formatter = logging.Formatter(
        '%(asctime)s - %(name)s - %(levelname)s - %(filename)s:%(lineno)d - %(message)s',
        datefmt='%Y-%m-%d %H:%M:%S'
    )
    
    # Console handler
    console_handler = logging.StreamHandler()
    console_handler.setLevel(logging.INFO)
    console_handler.setFormatter(formatter)
    logger.addHandler(console_handler)
    
    # File handler với rotation
    if log_file:
        file_handler = logging.handlers.RotatingFileHandler(
            log_dir / log_file,
            maxBytes=10*1024*1024,  # 10MB
            backupCount=5,
            encoding='utf-8'
        )
        file_handler.setLevel(level)
        file_handler.setFormatter(formatter)
        logger.addHandler(file_handler)
    
    return logger

# Tạo các logger chuyên biệt
app_logger = setup_logger('etax_app', 'app.log', logging.INFO)
api_logger = setup_logger('etax_api', 'api.log', logging.INFO)
auth_logger = setup_logger('etax_auth', 'auth.log', logging.INFO)
email_logger = setup_logger('etax_email', 'email.log', logging.INFO)
tax_service_logger = setup_logger('etax_tax_service', 'tax_service.log', logging.INFO)
db_logger = setup_logger('etax_db', 'database.log', logging.INFO)
error_logger = setup_logger('etax_error', 'error.log', logging.ERROR)

def log_request(request, response=None, error=None):
    """
    Log thông tin request/response
    """
    log_data = {
        'method': request.method,
        'url': str(request.url),
        'client_ip': request.client.host if request.client else 'unknown',
        'user_agent': request.headers.get('user-agent', 'unknown'),
        'timestamp': datetime.now().isoformat()
    }
    
    if response:
        log_data['status_code'] = response.status_code
        api_logger.info(f"Request completed: {log_data}")
    elif error:
        log_data['error'] = str(error)
        error_logger.error(f"Request failed: {log_data}")
    else:
        api_logger.info(f"Request started: {log_data}")

def log_user_activity(username: str, action: str, details: dict = None):
    """
    Log hoạt động của user
    """
    auth_logger.info(f"User activity - User: {username}, Action: {action}, Details: {details}")

def log_tax_operation(operation: str, company_id: str = None, details: dict = None):
    """
    Log các thao tác liên quan đến thuế
    """
    tax_service_logger.info(f"Tax operation - Operation: {operation}, Company: {company_id}, Details: {details}")

def log_database_operation(operation: str, table: str = None, details: dict = None):
    """
    Log các thao tác database
    """
    db_logger.info(f"Database operation - Operation: {operation}, Table: {table}, Details: {details}")

def log_error(error: Exception, context: str = None, user: str = None):
    """
    Log lỗi với context
    """
    error_logger.error(
        f"Error occurred - Context: {context}, User: {user}, Error: {str(error)}",
        exc_info=True
    ) 