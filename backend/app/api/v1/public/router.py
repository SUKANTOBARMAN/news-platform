"""PUBLIC role router — লগইন ছাড়াই অ্যাক্সেসযোগ্য"""
from fastapi import APIRouter

from app.api.v1.public import articles
from app.api.v1.public import taxonomy
from app.api.v1.public import search
from app.api.v1.public import multimedia
from app.api.v1.public import events
from app.api.v1.public import classifieds
from app.api.v1.public import billing
from app.api.v1.public import feature_flags
from app.api.v1.public import settings
from app.api.v1.public import marketing
from app.api.v1.public import engagement
from app.api.v1.public import compliance
from app.api.v1.public import institutions
from app.api.v1.public import seo
from app.api.v1.public import headline_tests
from app.api.v1.public import geo, galleries, home

api_router = APIRouter()

api_router.include_router(seo.router, tags=["Public - SEO"])
api_router.include_router(articles.router, prefix="/articles", tags=["Public - Articles"])
api_router.include_router(taxonomy.router, prefix="/taxonomy", tags=["Public - Taxonomy"])
api_router.include_router(search.router, prefix="/search", tags=["Public - Search"])
api_router.include_router(multimedia.router, prefix="/multimedia", tags=["Public - Multimedia"])
api_router.include_router(events.router, prefix="/events", tags=["Public - Events"])
api_router.include_router(classifieds.router, prefix="/classifieds", tags=["Public - Classifieds"])
api_router.include_router(billing.router, prefix="/billing", tags=["Public - Billing"])
api_router.include_router(feature_flags.router, prefix="/feature-flags", tags=["Public - Feature Flags"])
api_router.include_router(settings.router, prefix="/settings", tags=["Public - Settings"])
api_router.include_router(marketing.router, prefix="/marketing", tags=["Public - Marketing"])
api_router.include_router(engagement.router, prefix="/engagement", tags=["Public - Engagement"])
api_router.include_router(compliance.router, prefix="/compliance", tags=["Public - Compliance"])
api_router.include_router(institutions.router, tags=["Public - Institutions"])
api_router.include_router(headline_tests.router, prefix="/headline-tests", tags=["Public - Headline tests"])
api_router.include_router(geo.router, prefix="/geo", tags=["Public - Geo"])
api_router.include_router(galleries.router, prefix="/galleries", tags=["Public - Galleries"])
api_router.include_router(home.router, prefix="/home", tags=["Public - Home"])
