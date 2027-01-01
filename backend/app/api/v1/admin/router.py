"""
ADMIN role router — সিস্টেম অ্যাডমিনিস্ট্রেশন (Super Admin, Ad Manager)
এই ফোল্ডারের সব endpoint ফাইলকে একত্রিত করে api/v1/router.py-তে mount হয়।
"""
from fastapi import APIRouter, Depends

from app.api.deps import require_any_permission, require_permission, require_read_write

from app.api.v1.admin import settings
from app.api.v1.admin import users
from app.api.v1.admin import taxonomy
from app.api.v1.admin import billing
from app.api.v1.admin import ads
from app.api.v1.admin import marketing
from app.api.v1.admin import circulation
from app.api.v1.admin import audit, compliance
from app.api.v1.admin import experiments
from app.api.v1.admin import revenue
from app.api.v1.admin import analytics
from app.api.v1.admin import engagement
from app.api.v1.admin import institutions
from app.api.v1.admin import dashboard

api_router = APIRouter()

api_router.include_router(settings.router, prefix="/settings", tags=["Admin - Settings"], dependencies=[Depends(require_permission("settings.manage"))])
api_router.include_router(users.router, prefix="/users", tags=["Admin - Users"], dependencies=[Depends(require_permission("users.manage"))])
api_router.include_router(taxonomy.router, prefix="/taxonomy", tags=["Admin - Taxonomy"], dependencies=[Depends(require_permission("taxonomy.manage"))])
api_router.include_router(billing.router, prefix="/billing", tags=["Admin - Billing"], dependencies=[Depends(require_read_write("billing.view", "billing.manage"))])
api_router.include_router(ads.router, prefix="/ads", tags=["Admin - Ads"], dependencies=[Depends(require_permission("ads.manage"))])
api_router.include_router(marketing.router, prefix="/marketing", tags=["Admin - Marketing"], dependencies=[Depends(require_permission("marketing.manage"))])
api_router.include_router(circulation.router, prefix="/circulation", tags=["Admin - Circulation"], dependencies=[Depends(require_permission("circulation.manage"))])
api_router.include_router(audit.router, prefix="/audit", tags=["Admin - Audit & Trash"], dependencies=[Depends(require_permission("compliance.manage"))])
api_router.include_router(compliance.router, prefix="/compliance", tags=["Admin - Compliance"], dependencies=[Depends(require_permission("compliance.manage"))])
api_router.include_router(experiments.router, prefix="/experiments", tags=["Admin - Experiments"], dependencies=[Depends(require_permission("experiments.manage"))])
api_router.include_router(revenue.router, prefix="/revenue", tags=["Admin - Revenue"], dependencies=[Depends(require_any_permission("revenue.view", "billing.manage", "ads.manage"))])
api_router.include_router(analytics.router, prefix="/analytics", tags=["Admin - Analytics"], dependencies=[Depends(require_permission("analytics.view"))])
api_router.include_router(engagement.router, prefix="/engagement", tags=["Admin - Engagement"], dependencies=[Depends(require_permission("engagement.moderate"))])
api_router.include_router(institutions.router, prefix="/institutions", tags=["Admin - Institutions"], dependencies=[Depends(require_permission("institutions.manage"))])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["Admin - Dashboard"])
