"""
Centralized application settings, loaded from environment variables (.env).
এখানেই সব কনফিগ থাকে -- কোথাও hardcode করা DB URL / secret থাকা উচিত না।
"""
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # App
    APP_NAME: str = "News Platform API"
    APP_ENV: str = "local"
    DEBUG: bool = True
    SECRET_KEY: str
    API_V1_PREFIX: str = "/api/v1"

    # Database
    DATABASE_URL: str

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # ক্যাশ ও স্কেল (ধাপ ৫)
    CACHE_ENABLED: bool = True
    PUBLIC_CACHE_TTL: int = 30            # সেকেন্ড — Redis ও CDN (s-maxage) উভয়ের জন্য
    VIEW_FLUSH_SECONDS: int = 30          # ভিউ-কাউন্ট কত সেকেন্ড পরপর DB-তে যায়
    CLOUDFLARE_ZONE_ID: str = ""          # খালি থাকলে CDN purge বন্ধ
    CLOUDFLARE_API_TOKEN: str = ""
    PUBLIC_API_BASE: str = ""             # purge-এর URL-এর ভিত্তি, যেমন https://example.com/api/v1/public
    # এডিটরে AI সহায়তা (ঐচ্ছিক) — কী না থাকলে বা বন্ধ থাকলে ফিচার নিষ্ক্রিয়; কী কখনো কোডে/গিটে রাখবেন না
    AI_ASSIST_ENABLED: bool = False
    ANTHROPIC_API_KEY: str = ""
    AI_ASSIST_MODEL: str = "claude-sonnet-5-5"
    AI_ASSIST_BASE_URL: str = "https://api.anthropic.com"
    AI_ASSIST_MAX_CHARS: int = 20000
    # ফেসবুক/ইনস্টাগ্রাম এমবেডের প্রিভিউ আনতে (ঐচ্ছিক; শুধু সার্ভারের .env-এ, গিটে নয়)
    META_APP_ID: str = ""
    META_APP_SECRET: str = ""
    # রিয়েল-টাইম সহ-সম্পাদনা (ঐচ্ছিক, collab সার্ভিস লাগে) — টোকেন শুধু .env/compose env-এ, গিটে নয়
    COLLAB_ENABLED: bool = False
    COLLAB_SERVICE_TOKEN: str = ""
    COLLAB_MAX_WRITERS: int = 10
    # অডিও থেকে লেখা (ট্রান্সক্রিপশন) — কী শুধু সার্ভারের .env-এ, গিটে নয়
    TRANSCRIBE_PROVIDER: str = "whisper"        # whisper | openai | mock(টেস্ট)
    TRANSCRIBE_WHISPER_MODEL: str = "small"     # tiny/base/small/medium/large-v3
    TRANSCRIBE_OPENAI_KEY: str = ""
    TRANSCRIBE_AUDIO_DIR: str = "private_audio" # public uploads/ এর বাইরে, কোনো URL নেই
    TRANSCRIBE_MAX_MB: int = 200
    TRANSCRIBE_MAX_MINUTES: int = 120
    TRANSCRIBE_DAILY_LIMIT: int = 10            # প্রতি ব্যবহারকারী প্রতিদিন
    TRANSCRIBE_AUDIO_KEEP_DAYS: int = 7
    TRANSCRIBE_TEXT_KEEP_DAYS: int = 30
    CELERY_ENABLED: bool = False          # true হলে কাজ worker/beat-এ যায়, API-র ভেতরের শিডিউলার বন্ধ
    CELERY_BROKER_URL: str = ""           # খালি হলে REDIS_URL

    # Auth
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30
    EMAIL_VERIFY_EXPIRE_HOURS: int = 48
    TRASH_RETENTION_DAYS: int = 30
    # ইমেইল (খালি থাকলে পাঠানো হয় না — লোকালে লিংক কনসোলে ছাপা হয়)
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "noreply@example.com"
    SMTP_TLS: bool = True
    FRONTEND_URL: str = ""  # খালি হলে SITE_URL ব্যবহার হয়
    ALGORITHM: str = "HS256"

    # সাইট (SEO: sitemap/RSS/OG-তে পূর্ণ URL লাগে)
    SITE_URL: str = "http://localhost:3000"
    SITE_NAME: str = "নিউজ প্ল্যাটফর্ম"

    # নিরাপত্তা
    RATE_LIMIT_ENABLED: bool = True

    # CORS
    BACKEND_CORS_ORIGINS: list[str] = []

    @model_validator(mode="after")
    def _production_guard(self):
        """প্রোডাকশনে দুর্বল কনফিগ নিয়ে সার্ভার চালু হতে দেয় না।"""
        if self.APP_ENV == "production":
            if len(self.SECRET_KEY) < 32 or self.SECRET_KEY.lower() in {"changeme", "secret", "test"}:
                raise ValueError("production-এ SECRET_KEY কমপক্ষে ৩২ অক্ষরের শক্ত মান হতে হবে")
            if self.DEBUG:
                raise ValueError("production-এ DEBUG=false দিন")
        return self


settings = Settings()
