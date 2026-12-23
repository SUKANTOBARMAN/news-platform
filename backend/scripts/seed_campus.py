"""
১৪টা ইনস্টিটিউট টাইপ ও তার অধীনে প্রতিষ্ঠান সিড করে। চালাও:
  docker compose exec backend python scripts/seed_campus.py
"""
import json
import os
import urllib.error
import urllib.request

BASE = os.environ.get("API_BASE", "http://localhost:8000/api/v1")
TOKEN = os.environ.get("ACCESS_TOKEN")

# (টাইপের নাম, slug, [(প্রতিষ্ঠানের নাম, slug, জেলা), ...])
TYPES = [
    ("পাবলিক বিশ্ববিদ্যালয়", "public-university", [
        ("ঢাকা বিশ্ববিদ্যালয়", "du", "ঢাকা"),
        ("রাজশাহী বিশ্ববিদ্যালয়", "ru", "রাজশাহী"),
        ("চট্টগ্রাম বিশ্ববিদ্যালয়", "cu", "চট্টগ্রাম"),
        ("জাহাঙ্গীরনগর বিশ্ববিদ্যালয়", "ju", "গাজীপুর"),
        ("জগন্নাথ বিশ্ববিদ্যালয়", "jnu", "ঢাকা"),
        ("ইসলামী বিশ্ববিদ্যালয়", "iu-kushtia", "কুষ্টিয়া"),
    ]),
    ("বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়", "science-technology-university", [
        ("শাহজালাল বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়", "sust", "সিলেট"),
        ("মাওলানা ভাসানী বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়", "mbstu", "টাঙ্গাইল"),
        ("নোয়াখালী বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়", "nstu", "নোয়াখালী"),
        ("পটুয়াখালী বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়", "pstu", "পটুয়াখালী"),
    ]),
    ("প্রকৌশল বিশ্ববিদ্যালয়", "engineering-university", [
        ("বাংলাদেশ প্রকৌশল বিশ্ববিদ্যালয় (বুয়েট)", "buet", "ঢাকা"),
        ("কুমিল্লা প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয় (কুয়েট)", "kuet", "খুলনা"),
        ("চট্টগ্রাম প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয় (চুয়েট)", "cuet", "চট্টগ্রাম"),
        ("রাজশাহী প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয় (রুয়েট)", "ruet", "রাজশাহী"),
    ]),
    ("কৃষি বিশ্ববিদ্যালয়", "agricultural-university", [
        ("বাংলাদেশ কৃষি বিশ্ববিদ্যালয়", "bau", "ময়মনসিংহ"),
        ("শেরেবাংলা কৃষি বিশ্ববিদ্যালয়", "sau", "ঢাকা"),
        ("বঙ্গবন্ধু শেখ মুজিবুর রহমান কৃষি বিশ্ববিদ্যালয়", "bsmrau", "গাজীপুর"),
    ]),
    ("মেডিকেল বিশ্ববিদ্যালয়", "medical-university", [
        ("বঙ্গবন্ধু শেখ মুজিব মেডিকেল বিশ্ববিদ্যালয় (বিএসএমএমইউ)", "bsmmu", "ঢাকা"),
    ]),
    ("বেসরকারি বিশ্ববিদ্যালয়", "private-university", [
        ("নর্থ সাউথ বিশ্ববিদ্যালয়", "nsu", "ঢাকা"),
        ("ব্র্যাক বিশ্ববিদ্যালয়", "brac", "ঢাকা"),
        ("ইস্ট ওয়েস্ট বিশ্ববিদ্যালয়", "ewu", "ঢাকা"),
        ("ইন্ডিপেন্ডেন্ট ইউনিভার্সিটি, বাংলাদেশ", "iub", "ঢাকা"),
        ("এআইইউবি", "aiub", "ঢাকা"),
        ("ড্যাফোডিল ইন্টারন্যাশনাল বিশ্ববিদ্যালয়", "diu", "ঢাকা"),
    ]),
    ("আন্তর্জাতিক বিশ্ববিদ্যালয়", "international-university", [
        ("ইসলামিক ইউনিভার্সিটি অব টেকনোলজি (আইইউটি)", "iut", "গাজীপুর"),
        ("এশিয়ান ইউনিভার্সিটি ফর উইমেন", "aug", "চট্টগ্রাম"),
    ]),
    ("পাবলিক মেডিকেল কলেজ", "public-medical-college", [
        ("ঢাকা মেডিকেল কলেজ", "dmc", "ঢাকা"),
        ("চট্টগ্রাম মেডিকেল কলেজ", "cmc", "চট্টগ্রাম"),
        ("রাজশাহী মেডিকেল কলেজ", "rmc", "রাজশাহী"),
        ("ময়মনসিংহ মেডিকেল কলেজ", "mmc", "ময়মনসিংহ"),
        ("সিলেট এমএজি ওসমানী মেডিকেল কলেজ", "somc", "সিলেট"),
    ]),
    ("বেসরকারি মেডিকেল কলেজ", "private-medical-college", [
        ("ইব্রাহিম মেডিকেল কলেজ", "ibrahim-mc", "ঢাকা"),
        ("এনাম মেডিকেল কলেজ", "enam-mc", "সাভার"),
    ]),
    ("সামরিক মেডিকেল কলেজ", "armed-forces-medical-college", [
        ("আর্মড ফোর্সেস মেডিকেল কলেজ (এএফএমসি)", "afmc", "ঢাকা"),
    ]),
    ("ইঞ্জিনিয়ারিং কলেজ", "engineering-college", [
        ("ঢাকা ইঞ্জিনিয়ারিং কলেজ", "dhaka-eng-college", "গাজীপুর"),
    ]),
    ("৭ কলেজ", "seven-college", [
        ("ঢাকা কলেজ", "dhaka-college", "ঢাকা"),
        ("ইডেন মহিলা কলেজ", "eden-college", "ঢাকা"),
        ("বদরুন্নেসা সরকারি মহিলা কলেজ", "brdc-college", "ঢাকা"),
        ("সরকারি তিতুমীর কলেজ", "titumir-college", "ঢাকা"),
        ("মিরপুর বাঙলা কলেজ", "mirpur-bangla-college", "ঢাকা"),
        ("কবি নজরুল সরকারি কলেজ", "kabi-nazrul-college", "ঢাকা"),
        ("সরকারি বাঙলা কলেজ", "govt-bangla-college", "ঢাকা"),
    ]),
    ("ক্যাম্পাসবিহীন বিশ্ববিদ্যালয়", "campus-less-university", [
        ("বাংলাদেশ উন্মুক্ত বিশ্ববিদ্যালয় (বাউবি)", "bou", "গাজীপুর"),
        ("জাতীয় বিশ্ববিদ্যালয়", "nu", "গাজীপুর"),
    ]),
    ("অন্যান্য বিশেষায়িত বিশ্ববিদ্যালয়", "other-specialized-university", [
        ("বাংলাদেশ ইউনিভার্সিটি অব প্রফেশনালস (বিইউপি)", "bup", "ঢাকা"),
        ("বঙ্গবন্ধু শেখ মুজিবুর রহমান ডিজিটাল বিশ্ববিদ্যালয়", "bsmrdu", "গাজীপুর"),
    ]),
]


def call(method, path, payload=None):
    headers = {"Content-Type": "application/json"}
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(f"{BASE}{path}", method=method, data=data, headers=headers)
    try:
        with urllib.request.urlopen(req) as res:
            return json.loads(res.read())
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{method} {path} → {e.code}: {e.read().decode()[:300]}")


def main():
    existing_types = {t["slug"]: t["id"] for t in call("GET", "/admin/institutions/types")}
    existing_inst = {i["slug"] for i in call("GET", "/admin/institutions/")}

    for index, (type_name, type_slug, institutions) in enumerate(TYPES):
        if type_slug in existing_types:
            type_id = existing_types[type_slug]
            print(f"টাইপ আগে থেকে আছে: {type_name}")
        else:
            created = call("POST", "/admin/institutions/types", {
                "name": type_name, "slug": type_slug, "sort_order": index * 10,
            })
            type_id = created["id"]
            print(f"টাইপ তৈরি: {type_name}")

        for inst_name, inst_slug, district in institutions:
            if inst_slug in existing_inst:
                continue
            call("POST", "/admin/institutions/", {
                "name": inst_name, "slug": inst_slug,
                "institution_type_id": type_id, "district": district,
            })
            print(f"  প্রতিষ্ঠান: {inst_name}")

    print("\nশেষ। ১৪টা টাইপ ও তাদের অধীনে প্রতিষ্ঠান তৈরি হয়েছে।")


if __name__ == "__main__":
    main()