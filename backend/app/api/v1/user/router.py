"""USER role router — লগইন করা সাবস্ক্রাইবার/পাঠকের নিজের ডেটা নিয়ে কাজ (Subscriber)"""
from fastapi import APIRouter

from app.api.v1.user import profile
from app.api.v1.user import engagement
from app.api.v1.user import billing
from app.api.v1.user import notifications
from app.api.v1.user import classifieds
from app.api.v1.user import events
from app.api.v1.user import compliance

api_router = APIRouter()

api_router.include_router(profile.router, prefix="/profile", tags=["User - Profile"])
api_router.include_router(engagement.router, prefix="/engagement", tags=["User - Engagement"])
api_router.include_router(billing.router, prefix="/billing", tags=["User - Billing"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["User - Notifications"])
api_router.include_router(classifieds.router, prefix="/classifieds", tags=["User - Classifieds"])
api_router.include_router(events.router, prefix="/events", tags=["User - Events"])
api_router.include_router(compliance.router, prefix="/compliance", tags=["User - Compliance"])