"""
ডেমো ক্যাটাগরি ট্রি তৈরি করে (প্যারেন্ট ঠিকমতো বসিয়ে)। আগে থেকে থাকা slug স্কিপ করে।
চালাও:  docker compose exec backend python scripts/seed_categories.py
অথ লাগলে: docker compose exec -e ACCESS_TOKEN=<token> backend python scripts/seed_categories.py
"""
import json
import os
import urllib.error
import urllib.request

BASE = os.environ.get("API_BASE", "http://localhost:8000/api/v1")
TOKEN = os.environ.get("ACCESS_TOKEN")

# (নাম, slug, রঙ, হোমপেজে দেখাবে?, [(সাব নাম, সাব slug), ...])
TREE = [
    ("জাতীয়", "national", "#c0392b", True, [("রাজধানী", "national-capital"), ("সারাদেশ", "national-countryside")]),
    ("রাজনীতি", "politics", "#2c3e8f", True, [("নির্বাচন", "politics-election"), ("রাজনৈতিক দল", "politics-parties")]),
    ("অর্থনীতি", "economy", "#1e8e5a", True, [("ব্যাংক ও আর্থিক খাত", "economy-banking"), ("শেয়ারবাজার", "economy-stock-market"), ("ব্যবসা-বাণিজ্য", "economy-business")]),
    ("আন্তর্জাতিক", "international", "#7c3aad", True, [("এশিয়া", "international-asia"), ("মধ্যপ্রাচ্য", "international-middle-east"), ("ইউরোপ", "international-europe"), ("আমেরিকা", "international-america")]),
    ("খেলা", "sports", "#d35400", True, [("ক্রিকেট", "sports-cricket"), ("ফুটবল", "sports-football"), ("অন্যান্য খেলা", "sports-others")]),
    ("বিনোদন", "entertainment", "#c2185b", True, [("সিনেমা", "entertainment-cinema"), ("টেলিভিশন", "entertainment-tv"), ("সংগীত", "entertainment-music")]),
    ("প্রযুক্তি", "technology", "#0e7c86", True, [("মোবাইল ও গ্যাজেট", "technology-gadgets"), ("ইন্টারনেট ও অ্যাপ", "technology-internet"), ("বিজ্ঞান", "technology-science")]),
    ("মতামত", "opinion", "#5d4037", True, [("সম্পাদকীয়", "opinion-editorial"), ("উপসম্পাদকীয়", "opinion-op-ed")]),
    ("শিক্ষা", "education", "#1565c0", False, [("বিশ্ববিদ্যালয়", "education-university"), ("স্কুল-কলেজ", "education-school")]),
    ("স্বাস্থ্য", "health", "#2e7d32", False, []),
    ("লাইফস্টাইল", "lifestyle", "#ad1457", False, [("ভ্রমণ", "lifestyle-travel"), ("খাবার", "lifestyle-food")]),
]


def call(method: str, path: str, payload: dict | None = None):
    headers = {"Content-Type": "application/json"}
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    data = json.dumps(payload).encode() if payload is not None else None
    request = urllib.request.Request(f"{BASE}{path}", method=method, data=data, headers=headers)
    try:
        with urllib.request.urlopen(request) as response:
            return json.loads(response.read())
    except urllib.error.HTTPError as error:
        raise SystemExit(f"{method} {path} → {error.code}: {error.read().decode()[:300]}")


def main() -> None:
    existing = {c["slug"]: c["id"] for c in call("GET", "/public/taxonomy/categories")}

    def ensure(name, slug, color, parent_id=None, homepage=False, order=0) -> int:
        if slug in existing:
            print(f"  স্কিপ (আছে): {name}")
            return existing[slug]
        created = call(
            "POST",
            "/admin/taxonomy/categories",
            {
                "name": name, "slug": slug, "parent_id": parent_id, "color_hex": color,
                "is_menu_item": True, "show_on_homepage": homepage, "sort_order": order,
            },
        )
        print(f"  তৈরি: {name}")
        return created["id"]

    for index, (name, slug, color, homepage, subs) in enumerate(TREE):
        parent_id = ensure(name, slug, color, None, homepage, (index + 1) * 10)
        for sub_index, (sub_name, sub_slug) in enumerate(subs):
            ensure(sub_name, sub_slug, color, parent_id, False, (sub_index + 1) * 10)

    print("\nশেষ। ক্যাটাগরি এডিট পেজ থেকে 'হোমপেজে দেখাও' ও ক্রম বদলাতে পারবে।")


if __name__ == "__main__":
    main()