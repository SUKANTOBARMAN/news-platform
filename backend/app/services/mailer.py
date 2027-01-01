"""ইমেইল পাঠানো (SYNC, smtplib)। SMTP_HOST না থাকলে পাঠানো হয় না:
লোকালে লিংক কনসোলে ছাপা হয়, টেস্টে `outbox`-এ জমে।"""
import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings

log = logging.getLogger("mailer")
outbox: list[dict] = []  # শুধু টেস্ট/ডেভের জন্য


def frontend_url() -> str:
    return (settings.FRONTEND_URL or settings.SITE_URL).rstrip("/")


def send_email(to: str, subject: str, body: str) -> None:
    if not settings.SMTP_HOST:
        if settings.APP_ENV in ("local", "test"):
            outbox.append({"to": to, "subject": subject, "body": body})
            if settings.APP_ENV == "local":
                print(f"[DEV ONLY] ইমেইল → {to}\n{subject}\n{body}\n")
        else:
            log.warning("SMTP কনফিগার করা নেই — ইমেইল পাঠানো হয়নি (to=%s)", to)
        return
    msg = EmailMessage()
    msg["From"] = settings.SMTP_FROM
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as smtp:
            if settings.SMTP_TLS:
                smtp.starttls()
            if settings.SMTP_USER:
                smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
    except Exception:  # noqa: BLE001 — ইমেইল ব্যর্থ হলেও রিকোয়েস্ট ভাঙবে না
        log.exception("ইমেইল পাঠানো ব্যর্থ (to=%s)", to)
