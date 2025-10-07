import smtplib
import os
from email.mime.text import MIMEText
from app.core.logger import email_logger, log_error

def send_reset_email(to_email, reset_token):
    smtp_server = os.getenv("SMTP_SERVER", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", 587))
    smtp_user = os.getenv("SMTP_USER")
    smtp_pass = os.getenv("SMTP_PASS")

    # Debug logging
    email_logger.info(f"SMTP Configuration - Server: {smtp_server}, Port: {smtp_port}")
    email_logger.info(f"SMTP User: {smtp_user}")
    email_logger.info(f"SMTP Pass length: {len(smtp_pass) if smtp_pass else 0}")

    if not smtp_user or not smtp_pass:
        email_logger.error("SMTP_USER or SMTP_PASS environment variable not set")
        raise Exception("SMTP_USER or SMTP_PASS environment variable not set")

    subject = "Mã xác nhận đặt lại mật khẩu eTax Portal"
    body = f"""
    Xin chào,

    Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản eTax Portal.
    Mã xác nhận của bạn là: {reset_token}

    Mã này có hiệu lực trong 10 phút.

    Nếu bạn không yêu cầu, vui lòng bỏ qua email này.

    Trân trọng,
    Đội ngũ eTax Portal
    """

    msg = MIMEText(body)
    msg["Subject"] = subject
    msg["From"] = smtp_user
    msg["To"] = to_email

    try:
        with smtplib.SMTP(smtp_server, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.sendmail(smtp_user, [to_email], msg.as_string())
            email_logger.info(f"Email sent successfully to {to_email}")
    except Exception as e:
        email_logger.error(f"Failed to send email to {to_email}: {str(e)}")
        log_error(e, "Email sending", None)
        raise