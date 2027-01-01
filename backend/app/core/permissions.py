"""
পারমিশন ক্যাটালগ ও রোল ডেফিনিশন (একটাই সত্যের উৎস)।

নিয়ম: permission নাম `resource.action` প্যাটার্নে। নতুন ফিচারে নতুন permission
লাগলে এখানে যোগ করো, তারপর `python -m scripts.seed_roles` চালাও (idempotent —
বারবার চালালে ডুপ্লিকেট হয় না, শুধু যা নেই তা যোগ হয়)।

রোল হায়ারার্কি একটা টপ-ক্লাস নিউজরুমের আদলে:
  super_admin         — সব কিছু (শুধু সিস্টেম মালিক/টেক লিড)
  editor_in_chief     — পুরো নিউজরুম + প্রকাশ + ব্যবহারকারী ব্যবস্থাপনা (রোল ছাড়া)
  section_editor      — নিজের বিভাগের আর্টিকেল রিভিউ/অনুমোদন/প্রকাশ
  copy_editor         — ভাষা/স্টাইল সম্পাদনা, রিভিউ ধাপ
  fact_checker        — ফ্যাক্ট-চেক, সংশোধনী (integrity)
  reporter            — শুধু নিজের আর্টিকেল লেখা/সম্পাদনা, রিভিউতে জমা
  multimedia_editor   — ছবি/ভিডিও/অডিও
  ad_manager          — বিজ্ঞাপন + রাজস্ব রিপোর্ট
  circulation_manager — সার্কুলেশন/বিতরণ
  marketing_manager   — নিউজলেটার, পুশ, SEO
  moderator           — কমেন্ট/এনগেজমেন্ট মডারেশন
  support             — সাবস্ক্রিপশন/বিলিং সাপোর্ট (read + সীমিত)
  compliance_officer  — GDPR/টিপস/কমপ্লায়েন্স
সাধারণ রিডারের কোনো রোল নেই — স্টাফ পারমিশন তার কাছে কখনো যাবে না।
"""

# ── ক্যাটালগ: নাম -> বিবরণ ──
PERMISSIONS: dict[str, str] = {
    # editorial
    "editorial.access": "সম্পাদকীয় CMS-এ ঢোকা",
    "articles.create": "নতুন আর্টিকেল লেখা",
    "articles.edit_own": "নিজের আর্টিকেল সম্পাদনা",
    "articles.edit_any": "যেকোনো আর্টিকেল সম্পাদনা",
    "articles.submit": "রিভিউতে জমা দেওয়া",
    "transcriptions.create": "অডিও ফাইল থেকে লেখা (ট্রান্সক্রিপশন) তৈরি",
    "articles.review": "ওয়ার্কফ্লো ধাপ পরিবর্তন (রিভিউ/ফ্যাক্টচেক/ফেরত)",
    "articles.approve": "লেখা অনুমোদন করা (প্রকাশের যোগ্য ঘোষণা)",
    "articles.assign": "এডিটর অ্যাসাইন করা",
    "articles.publish": "প্রকাশ করা",
    "articles.schedule": "শিডিউল/আনশিডিউল",
    "articles.delete": "আর্কাইভ/ডিলিট",
    "articles.read_paywalled": "পেওয়াল আর্টিকেল পুরোটা পড়া (স্টাফ)",
    "media.manage": "মিডিয়া লাইব্রেরি",
    "multimedia.manage": "ভিডিও/অডিও/গ্যালারি",
    "newsroom.manage": "নিউজরুম টুলস (অ্যাসাইনমেন্ট, ফ্রিল্যান্সার ইত্যাদি)",
    "integrity.manage": "ফ্যাক্টচেক, সংশোধনী, সিন্ডিকেশন, সোশ্যাল",
    # admin
    "taxonomy.manage": "ক্যাটাগরি/ট্যাগ",
    "homepage.manage": "হোমপেজ স্লট, কলামিস্ট ও লোকেশন",
    "users.manage": "ব্যবহারকারী ব্যবস্থাপনা",
    "roles.manage": "রোল/পারমিশন বণ্টন",
    "settings.manage": "সিস্টেম সেটিংস",
    "billing.manage": "প্ল্যান/সাবস্ক্রিপশন/পেওয়াল রুল",
    "billing.view": "বিলিং রিপোর্ট দেখা",
    "ads.manage": "বিজ্ঞাপন",
    "marketing.manage": "মার্কেটিং/নিউজলেটার/পুশ",
    "circulation.manage": "সার্কুলেশন/বিতরণ",
    "compliance.manage": "কমপ্লায়েন্স/GDPR/টিপস",
    "experiments.manage": "A/B এক্সপেরিমেন্ট",
    "revenue.view": "রাজস্ব রিপোর্ট",
    "analytics.view": "অ্যানালিটিক্স",
    "engagement.moderate": "কমেন্ট/পোল/পাজল মডারেশন",
    "institutions.manage": "প্রতিষ্ঠান ব্যবস্থাপনা",
    "events.manage": "ইভেন্ট ব্যবস্থাপনা",
}

SUPER_ADMIN = "super_admin"

_EDITORIAL_CORE = [
    "editorial.access", "articles.create", "articles.edit_own", "articles.submit",
    "articles.read_paywalled", "transcriptions.create",
]
_EDITORIAL_DESK = _EDITORIAL_CORE + [
    "articles.edit_any", "articles.review", "articles.approve", "articles.assign", "media.manage",
    "multimedia.manage", "newsroom.manage", "taxonomy.manage", "homepage.manage",
]

# ── রোল -> permission তালিকা ──
ROLES: dict[str, list[str]] = {
    SUPER_ADMIN: list(PERMISSIONS),  # সবই (তাছাড়া has_permission-এ bypass আছে)
    "editor_in_chief": [p for p in PERMISSIONS if p not in ("roles.manage", "settings.manage")],
    "section_editor": _EDITORIAL_DESK + [
        "articles.publish", "articles.schedule", "articles.delete", "integrity.manage",
        "analytics.view",
    ],
    "copy_editor": _EDITORIAL_DESK + ["integrity.manage"],
    "fact_checker": _EDITORIAL_CORE + ["articles.edit_any", "articles.review", "integrity.manage"],
    "reporter": _EDITORIAL_CORE + ["media.manage"],
    "multimedia_editor": _EDITORIAL_CORE + ["media.manage", "multimedia.manage", "articles.edit_any"],
    "ad_manager": ["ads.manage", "revenue.view", "analytics.view"],
    "circulation_manager": ["circulation.manage", "analytics.view"],
    "marketing_manager": ["marketing.manage", "experiments.manage", "analytics.view"],
    "moderator": ["engagement.moderate"],
    "support": ["billing.view", "users.manage"],
    "compliance_officer": ["compliance.manage"],
}

# যে রোলগুলো "স্টাফ" (সম্পাদকীয়) — paywall bypass ও CMS অ্যাক্সেস পায়
STAFF_PERMISSION = "editorial.access"
