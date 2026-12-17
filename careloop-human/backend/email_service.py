
import os
import smtplib
from email.message import EmailMessage


def send_otp_email(recipient_email: str, otp: str, purpose: str) -> None:
    smtp_host = os.getenv("SMTP_HOST")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_username = os.getenv("SMTP_USERNAME")
    smtp_password = os.getenv("SMTP_PASSWORD")
    sender_email = os.getenv("SMTP_FROM_EMAIL")

    if not all([
        smtp_host,
        smtp_username,
        smtp_password,
        sender_email,
    ]):
        raise RuntimeError(
            "Email service is not configured. "
            "Set the SMTP environment variables."
        )

    purpose_messages = {
        "patient_registration": "complete your patient registration",
        "doctor_registration": "complete your doctor registration",
        "patient_password_reset": "reset your patient account password",
        "doctor_password_reset": "reset your doctor account password",
    }

    purpose_text = purpose_messages.get(
        purpose,
        "verify your email address"
    )

    message = EmailMessage()
    message["Subject"] = "CARELOOP 360 - Verification Code"
    message["From"] = sender_email
    message["To"] = recipient_email

    message.set_content(
        f"""
Hello,

Your CARELOOP 360 verification code is:

{otp}

Use this code to {purpose_text}.

This code expires in 10 minutes.

If you did not request this code, you can ignore this email.

CARELOOP 360 Support
"""
    )

    if smtp_port == 465:
        with smtplib.SMTP_SSL(
            smtp_host,
            smtp_port,
            timeout=20,
        ) as server:
            server.login(smtp_username, smtp_password)
            server.send_message(message)
    else:
        with smtplib.SMTP(
            smtp_host,
            smtp_port,
            timeout=20,
        ) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(smtp_username, smtp_password)
            server.send_message(message)
