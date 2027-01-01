"""EDITORIAL role router — সাংবাদিক/এডিটরদের CMS (Reporter, Section Editor, Editor-in-Chief)"""
from fastapi import APIRouter, Depends

from app.api.deps import require_permission

from app.api.v1.editorial import articles
from app.api.v1.editorial import media
from app.api.v1.editorial import newsroom
from app.api.v1.editorial import integrity
from app.api.v1.editorial import multimedia
from app.api.v1.editorial import workspace
from app.api.v1.editorial import ai
from app.api.v1.editorial import deskboard
from app.api.v1.editorial import article_tools
from app.api.v1.editorial import spelling
from app.api.v1.editorial import collab
from app.api.v1.editorial import embeds
from app.api.v1.editorial import transcriptions
from app.api.v1.editorial import homepage_admin

# পুরো editorial এলাকায় ঢুকতে editorial.access লাগবে
api_router = APIRouter(dependencies=[Depends(require_permission("editorial.access"))])

api_router.include_router(articles.router, prefix="/articles", tags=["Editorial - Articles"])
api_router.include_router(article_tools.router, prefix="/articles", tags=["Editorial - Article tools"])
api_router.include_router(embeds.router, prefix="/embeds", tags=["Editorial - Embeds"])
api_router.include_router(transcriptions.router, prefix="/transcriptions", tags=["Editorial - Transcriptions"])
api_router.include_router(collab.router, prefix="/articles", tags=["Editorial - Collab"])
api_router.include_router(media.router, prefix="/media", tags=["Editorial - Media"], dependencies=[Depends(require_permission("media.manage"))])
api_router.include_router(newsroom.router, prefix="/newsroom", tags=["Editorial - Newsroom"], dependencies=[])  # অনুমতি প্রতি এন্ডপয়েন্টে (সাংবাদিক নিজের পিচ/অ্যাসাইনমেন্ট দেখতে পারবে)
api_router.include_router(deskboard.router, prefix="/newsroom", tags=["Editorial - Desk board"])
api_router.include_router(integrity.router, prefix="/integrity", tags=["Editorial - Integrity"], dependencies=[Depends(require_permission("integrity.manage"))])
api_router.include_router(multimedia.router, prefix="/multimedia", tags=["Editorial - Multimedia"], dependencies=[Depends(require_permission("multimedia.manage"))])
api_router.include_router(ai.router, prefix="/ai", tags=["Editorial - AI"])
api_router.include_router(spelling.router, prefix="/spelling", tags=["Editorial - Spelling"])
api_router.include_router(workspace.router, prefix="/workspace", tags=["Editorial - Workspace"])
api_router.include_router(homepage_admin.geo_router, prefix="/geo", tags=["Editorial - Geo"])
api_router.include_router(homepage_admin.gallery_router, prefix="/galleries", tags=["Editorial - Galleries"])
api_router.include_router(homepage_admin.slots_router, prefix="/home-slots", tags=["Editorial - Home slots"])
api_router.include_router(homepage_admin.columnist_router, prefix="/columnists", tags=["Editorial - Columnists"])
