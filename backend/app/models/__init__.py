"""
Central export — app/models/__init__.py
নিয়ম (ORM Maintenance Guide, Part ১): প্রতিটা নতুন মডেল ফাইল বানানোর পর এখানে
অবশ্যই ইম্পোর্ট যোগ করতে হবে -- নাহলে Alembic autogenerate নতুন টেবিল "দেখতে" পাবে না।
"""
from app.models.base import Base, TimestampMixin
from app.models.user import AuthToken, Otp, Permission, RefreshToken, Role, User, UserDevice
from app.models.taxonomy import Category, Tag, Topic
from app.models.article import SlugRedirect, ArticleStatusHistory, Article, ArticleAuthor, ArticleBlock, ArticleRevision, EditorialLock, ArticleTranslation, ContentEmbargo, ArticleRelated, ArticleCollabState
from app.models.transcription import TranscriptionJob
from app.models.headline_test import HeadlineExperiment, HeadlineExperimentStat
from app.models.homepage import Columnist, Gallery, GalleryItem, GeoDistrict, GeoDivision, GeoUpazila, HomeSlot
from app.models.engagement import ArticleReaction, Bookmark, Comment, CommentReaction, CommentReport, Following, Puzzle, UserPuzzleSession
from app.models.billing import (
    InstitutionalAccount, InstitutionalDomain, PaywallRule,
    Plan, Subscription, SubscriptionEvent, Transaction, UserEntitlement, InAppPurchase
)
from app.models.media import MediaAsset
from app.models.analytics import ReadHistory
from app.models.experiments import FeatureFlag
from app.models.settings import Menu, MenuItem, Page, PageRevision, Setting
from app.models.marketing import Notification, Poll, PollOption, PollVote
from app.models.multimedia import AudioArticle, LiveEvent, LiveUpdate, Podcast, PodcastEpisode
from app.models.newsroom import EditorialAssignment, EditorialDesk, EditorialDeskCategory, EditorialDeskMember, StoryPitch, SpellingWord
from app.models.revenue import ContentPerformanceSnapshot, RevenueAttribution
from app.models.ads import AdCampaign, AdZone, ClassifiedAd, ClassifiedCategory
from app.models.circulation import FreelancerContract, FreelancerInvoice, InvoiceItem
from app.models.integrity import (
    ArticleCorrection, Event, EventAttendee, FactCheck, SocialAccount, SocialPost,
    SyndicatedArticle, SyndicationPartner, TicketTier, WireIngestion, WireSource,
)
from app.models.compliance import (
     ActivityLog, DataDeletionRequest, GdprDataExport, OfflineDownload, SecureTip,
    SeoMetadata, SupportTicket, TicketReply, UserConsent, Webhook, WebhookLog,
)

from app.models.institution import Institution


# Module 2 (সম্পূর্ণ) — User, UserDevice, Otp, Role, Permission
# Module 3 (মূল অংশ সম্পূর্ণ) — Setting, Page, Menu, MenuItem
# Module 4 (মূল অংশ সম্পূর্ণ) — MediaAsset
# Module 5 (সম্পূর্ণ) — Category, Tag, Topic
# Module 6 (মূল অংশ সম্পূর্ণ) — Article, ArticleBlock, ArticleRevision, EditorialLock, ArticleAuthor
# Module 8 (মূল অংশ সম্পূর্ণ) — Plan, Subscription, Transaction, UserEntitlement
# Module 9 (মূল অংশ সম্পূর্ণ) — Comment, CommentReaction, ArticleReaction, Bookmark, Following
# Module 10 (মূল অংশ সম্পূর্ণ) — ReadHistory
# Module 11 (মূল অংশ সম্পূর্ণ) — LiveEvent, LiveUpdate, Podcast, PodcastEpisode
# Module 12 (মূল অংশ সম্পূর্ণ) — Notification, Poll, PollOption, PollVote
# Module 13 (মূল অংশ সম্পূর্ণ) — AdZone, AdCampaign, ClassifiedCategory, ClassifiedAd
# বাকি: AdAnalytics, Product, ArticleProduct (পরে যোগ হবে)
# Module 14 (মূল অংশ সম্পূর্ণ) — FreelancerContract, FreelancerInvoice, InvoiceItem
# বাকি: Epaper, PrintEdition, Agency, Hawker, PaperAllocation/Return (পরে যোগ হবে)
# Module 15 (মূল অংশ সম্পূর্ণ) — FactCheck, ArticleCorrection, Event, TicketTier, EventAttendee
# বাকি: WireSource, WireIngestion, SyndicationPartner, SocialAccount (পরে যোগ হবে)
# Module 16 (মূল অংশ সম্পূর্ণ) — UserConsent, SupportTicket, TicketReply
# বাকি: DataDeletionRequest, GdprDataExport, SeoMetadata, ActivityLog, Webhook,
# SecureTip, InAppPurchase, OfflineDownload (পরে যোগ হবে)
# Module 17 (মূল অংশ সম্পূর্ণ) — FeatureFlag
# Module 18 (সম্পূর্ণ) — EditorialDesk, StoryPitch, EditorialAssignment
# Module 19 (সম্পূর্ণ) — RevenueAttribution, ContentPerformanceSnapshot

__all__ = [
    "Base", "TimestampMixin", "User", "UserDevice", "Otp", "Role", "Permission",
    "Category", "Tag", "Topic",
    "Article", "ArticleStatusHistory", "SlugRedirect", "ArticleBlock", "ArticleRevision", "EditorialLock", "ArticleCollabState", "TranscriptionJob", "HeadlineExperiment", "HeadlineExperimentStat", "ArticleAuthor", "ArticleTranslation", "ContentEmbargo",
    "Comment", "CommentReaction", "ArticleReaction", "Bookmark", "Following", "Puzzle", "UserPuzzleSession",
    "Plan", "Subscription", "Transaction", "UserEntitlement", "InstitutionalAccount", "InstitutionalDomain", "PaywallRule", "SubscriptionEvent",
    "MediaAsset", "ReadHistory", "FeatureFlag",
    "Setting", "Page", "Menu", "MenuItem", "SecureTip", "InAppPurchase", "OfflineDownload",
    "Notification", "Poll", "PollOption", "PollVote",
    "LiveEvent", "LiveUpdate", "Podcast", "PodcastEpisode", "AudioArticle",
    "EditorialDesk", "StoryPitch", "SpellingWord", "EditorialAssignment", "ArticleRelated",
    "RevenueAttribution", "ContentPerformanceSnapshot",
    "AdZone", "AdCampaign", "ClassifiedCategory", "ClassifiedAd", "WireSource", "WireIngestion", "SyndicationPartner", "SyndicatedArticle",
    "FreelancerContract", "FreelancerInvoice", "InvoiceItem",
    "FactCheck", "ArticleCorrection", "Event", "TicketTier", "EventAttendee", "SocialAccount", "SocialPost",
    "UserConsent", "SupportTicket", "TicketReply", "DataDeletionRequest", "GdprDataExport", "SeoMetadata", "ActivityLog", "Webhook", "WebhookLog", "Institution"
]
from app.core import orm_events  # noqa: E402,F401  (soft-delete ফিল্টার + স্বয়ংক্রিয় অডিট লগ)
