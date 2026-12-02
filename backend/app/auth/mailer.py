import smtplib
import ssl
from email.message import EmailMessage

from app.core.config import Settings


class AuthMailer:
    def __init__(self, settings: Settings):
        self.settings = settings

    def send(self, email: str, subject: str, url: str) -> None:
        config = self.settings
        message = EmailMessage()
        message["From"] = config.smtp_from_email
        message["To"] = email
        message["Subject"] = subject
        message.set_content(
            f"{subject} for Smart Course Creator using this link:\n\n{url}"
        )
        with smtplib.SMTP(config.smtp_host, config.smtp_port, timeout=10) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            smtp.login(config.smtp_username, config.smtp_password)
            smtp.send_message(message)

    def send_verification(self, email: str, url: str) -> None:
        self.send(email, "Verify your email", url)

    def send_password_reset(self, email: str, url: str) -> None:
        self.send(email, "Reset your password", url)
