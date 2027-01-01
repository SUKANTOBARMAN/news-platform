"""নতুন হোমপেজ: লোকেশন+ফিল্টার, গ্যালারি, হোম-স্লট, কলামিস্ট, ট্যাবসহ র‍্যাঙ্কিং, এক-কলের /home।"""
from datetime import datetime, timedelta

from app.models.article import Article
from app.models.media import MediaAsset
from app.services.geo_seed import seed_geo
from tests.conftest import make_user_with_roles, token_for
from tests.test_editor_engine import E, _article, _cat

P = "/api/v1/public"
ED = "/api/v1/editorial"


def _ed(db):
    return token_for(make_user_with_roles(db, "ed@x.com", ["section_editor"]))


def _pub(raw_client, db, h, cat, slug, **fields):
    aid = _article(raw_client, h, cat, slug)
    a = db.get(Article, aid)
    a.status = "published"
    a.published_at = fields.pop("published_at", datetime.utcnow())
    for k, v in fields.items():
        setattr(a, k, v)
    db.commit()
    return a


def _media(db, uid, name="p.jpg"):
    m = MediaAsset(uploader_id=uid, original_filename=name, file_path=f"uploads/{name}", mime_type="image/jpeg", file_size=10)
    db.add(m); db.commit()
    return m.id


# ── লোকেশন ──
def test_seed_geo_counts_and_idempotent(db_session):
    assert seed_geo(db_session) == (8, 64)
    assert seed_geo(db_session) == (0, 0)


def test_geo_public_and_article_filter(raw_client, db_session):
    seed_geo(db_session)
    h = _ed(db_session)
    divs = raw_client.get(f"{P}/geo/divisions").json()
    assert len(divs) == 8
    dhaka = next(d for d in divs if d["slug"] == "dhaka")
    dists = raw_client.get(f"{P}/geo/districts", params={"division_id": dhaka["id"]}).json()
    assert len(dists) == 13
    gaz = next(d for d in dists if d["slug"] == "gazipur")
    other = next(d for d in dists if d["id"] != gaz["id"])
    up = raw_client.post(f"{ED}/geo/districts/{gaz['id']}/upazilas", headers=h, json={"names": ["কালিয়াকৈর", "কাপাসিয়া", "কালিয়াকৈর"]})
    assert up.status_code == 201 and len(up.json()) == 2
    assert raw_client.post(f"{ED}/geo/districts/{gaz['id']}/upazilas", headers=h, json={"names": ["কাপাসিয়া"]}).json() == []
    ups = raw_client.get(f"{P}/geo/upazilas", params={"district_id": gaz["id"]}).json()
    assert len(ups) == 2

    cat = _cat(db_session)
    a1 = _article(raw_client, h, cat, "loc1")
    r = raw_client.patch(f"{E}/{a1}", headers=h, json={"upazila_id": ups[0]["id"]})
    assert r.status_code == 200, r.text
    art = db_session.get(Article, a1)
    db_session.refresh(art)
    assert (art.upazila_id, art.district_id, art.division_id) == (ups[0]["id"], gaz["id"], dhaka["id"])  # ওপরের স্তর নিজে বসেছে
    art.status, art.published_at = "published", datetime.utcnow()
    db_session.commit()
    b = _pub(raw_client, db_session, h, cat, "loc2")
    raw_client.patch(f"{E}/{b.id}", headers=h, json={"district_id": other["id"]})

    def slugs(**q):
        return {x["slug"] for x in raw_client.get(f"{P}/articles/", params=q).json()}
    assert slugs(upazila_id=ups[0]["id"]) == {"loc1"}
    assert slugs(district_id=gaz["id"]) == {"loc1"}
    assert slugs(division_id=dhaka["id"]) == {"loc1", "loc2"}
    # জেলা বদলালে পুরনো উপজেলা মুছে যায়
    raw_client.patch(f"{E}/{a1}", headers=h, json={"district_id": other["id"]})
    db_session.refresh(art)
    assert art.upazila_id is None and art.district_id == other["id"]
    assert raw_client.patch(f"{E}/{a1}", headers=h, json={"upazila_id": 99999}).status_code == 404


# ── গ্যালারি ──
def test_gallery_rules_and_public(raw_client, db_session):
    u = make_user_with_roles(db_session, "mm@x.com", ["multimedia_editor"])
    h = token_for(u)
    m1, m2 = _media(db_session, u.id, "a.jpg"), _media(db_session, u.id, "b.jpg")
    body = {"kind": "photo", "title": "ছবি", "slug": "pics", "items": [{"media_id": m1, "caption": "ক"}, {"media_id": m2}]}
    g = raw_client.post(f"{ED}/galleries/", headers=h, json=body)
    assert g.status_code == 201 and g.json()["item_count"] == 2
    gid = g.json()["id"]
    assert raw_client.get(f"{P}/galleries/pics").status_code == 404  # খসড়া দেখা যায় না
    assert raw_client.post(f"{ED}/galleries/", headers=h, json={**body, "slug": "x"}).status_code == 201
    assert raw_client.post(f"{ED}/galleries/", headers=h, json=body).status_code == 400  # ডুপ্লিকেট slug
    assert raw_client.post(f"{ED}/galleries/", headers=h, json={"kind": "photo", "title": "t", "slug": "bad", "items": [{"video_url": "https://y"}]}).status_code == 422
    assert raw_client.post(f"{ED}/galleries/", headers=h, json={"kind": "video", "title": "v", "slug": "vbad", "items": [{"video_url": "javascript:alert(1)"}]}).status_code == 422
    r = raw_client.patch(f"{ED}/galleries/{gid}", headers=h, json={"status": "published"})
    assert r.status_code == 200 and r.json()["published_at"]
    d = raw_client.get(f"{P}/galleries/pics").json()
    assert [i["url"] for i in d["items"]] == ["/uploads/a.jpg", "/uploads/b.jpg"] and d["cover_url"] == "/uploads/a.jpg"
    # খালি গ্যালারি প্রকাশ নয়
    e = raw_client.post(f"{ED}/galleries/", headers=h, json={"kind": "video", "title": "খালি", "slug": "empty"}).json()
    assert raw_client.patch(f"{ED}/galleries/{e['id']}", headers=h, json={"status": "published"}).status_code == 400
    # আইটেম প্রতিস্থাপন
    r = raw_client.patch(f"{ED}/galleries/{gid}", headers=h, json={"items": [{"media_id": m2}]})
    assert r.json()["item_count"] == 1
    assert len(raw_client.get(f"{P}/galleries/", params={"kind": "video"}).json()) == 0
    assert len(raw_client.get(f"{P}/galleries/", params={"kind": "photo"}).json()) == 1


# ── স্লট + /home ──
def test_slots_and_home_blocks(raw_client, db_session):
    h = _ed(db_session)
    cat = _cat(db_session)
    now = datetime.utcnow()
    arts = [_pub(raw_client, db_session, h, cat, f"s{i}", published_at=now - timedelta(minutes=i)) for i in range(20)]
    home = raw_client.get(f"{P}/home/").json()
    assert home["lead"]["slug"] == "s0"  # স্লট না থাকলে সর্বশেষটাই লিড
    assert len(home["left"]) == 6 and len(home["mid"]) == 8 and len(home["right"]) == 4
    ids = [home["lead"]["id"]] + [a["id"] for z in ("left", "mid", "right") for a in home[z]]
    assert len(ids) == len(set(ids)) == 19  # কোনো খবর দুই জোনে নেই

    oldest = arts[-1]
    r = raw_client.put(f"{ED}/home-slots/lead", headers=h, json={"items": [{"article_id": oldest.id}]})
    assert r.status_code == 200
    home = raw_client.get(f"{P}/home/").json()
    assert home["lead"]["id"] == oldest.id  # সম্পাদকের বসানো খবর লিডে
    assert oldest.id not in [a["id"] for z in ("left", "mid", "right") for a in home[z]]
    # ক্যাশ-ইনভ্যালিডেশন: স্লট বদলালে আবার বদলায়
    raw_client.put(f"{ED}/home-slots/lead", headers=h, json={"items": []})
    assert raw_client.get(f"{P}/home/").json()["lead"]["slug"] == "s0"

    # নিয়ম
    assert raw_client.put(f"{ED}/home-slots/lead", headers=h, json={"items": [{"article_id": arts[0].id}, {"article_id": arts[1].id}]}).status_code == 400  # সীমা ১
    assert raw_client.put(f"{ED}/home-slots/left", headers=h, json={"items": [{"article_id": arts[0].id}, {"article_id": arts[0].id}]}).status_code == 400
    assert raw_client.put(f"{ED}/home-slots/nope", headers=h, json={"items": []}).status_code == 404
    draft = _article(raw_client, h, cat, "dr")
    assert raw_client.put(f"{ED}/home-slots/left", headers=h, json={"items": [{"article_id": draft}]}).status_code == 400  # অপ্রকাশিত
    # মেয়াদোত্তীর্ণ পিন বাদ
    raw_client.put(f"{ED}/home-slots/lead", headers=h, json={"items": [{"article_id": oldest.id, "pinned_until": (now - timedelta(hours=1)).isoformat()}]})
    assert raw_client.get(f"{P}/home/").json()["lead"]["slug"] == "s0"
    rep = token_for(make_user_with_roles(db_session, "rep@x.com", ["reporter"]))
    assert raw_client.put(f"{ED}/home-slots/lead", headers=rep, json={"items": []}).status_code == 403
    assert raw_client.get(f"{ED}/home-slots/", headers=rep).status_code == 403


def test_ranking_tabs_opinion_sections_and_galleries(raw_client, db_session):
    h = _ed(db_session)
    cat = _cat(db_session)
    a = _pub(raw_client, db_session, h, cat, "most-read", view_count=500)
    b = _pub(raw_client, db_session, h, cat, "most-talked", comment_count=9)
    c = _pub(raw_client, db_session, h, cat, "happy", is_good_news=True)
    _pub(raw_client, db_session, h, cat, "old", view_count=9999, published_at=datetime.utcnow() - timedelta(days=30))  # সময়সীমার বাইরে
    rk = lambda t: [x["slug"] for x in raw_client.get(f"{P}/home/ranking", params={"tab": t}).json()]  # noqa: E731
    assert rk("read")[0] == "most-read" and "old" not in rk("read")
    assert rk("discussed") == ["most-talked"]
    assert rk("good_news") == ["happy"]
    assert raw_client.get(f"{P}/home/ranking", params={"tab": "x"}).status_code == 422

    col = raw_client.post(f"{ED}/columnists/", headers=h, json={"name": "লেখক", "slug": "lekhok", "bio": "পরিচিতি"})
    assert col.status_code == 201
    cid = col.json()["id"]
    assert raw_client.post(f"{ED}/columnists/", headers=h, json={"name": "আবার", "slug": "lekhok"}).status_code == 400
    assert raw_client.patch(f"{E}/{a.id}", headers=h, json={"columnist_id": 9999}).status_code == 404
    assert raw_client.patch(f"{E}/{a.id}", headers=h, json={"columnist_id": cid}).status_code == 200
    home = raw_client.get(f"{P}/home/").json()
    assert home["opinion"][0]["columnist"]["name"] == "লেখক" and home["opinion"][0]["article"]["slug"] == "most-read"
    det = raw_client.get(f"{P}/home/columnists/lekhok").json()
    assert det["columnist"]["bio"] == "পরিচিতি" and [x["slug"] for x in det["articles"]] == ["most-read"]
    assert raw_client.get(f"{P}/home/columnists/none").status_code == 404

    # ক্যাটাগরি সেকশন (show_on_homepage)
    from app.models.taxonomy import Category
    cat_row = db_session.get(Category, cat)
    cat_row.show_on_homepage = True
    db_session.commit()
    raw_client.put(f"{ED}/home-slots/lead", headers=h, json={"items": []})  # ক্যাশ বাম্প
    assert raw_client.get(f"{P}/home/").json()["sections"] == []  # সব খবর ফ্রন্ট জোনে ব্যবহৃত — ফাঁকা সেকশন দেখানো হয় না

    # ফ্রন্ট জোনের বাইরে খবর হলে সেকশনে আসে
    now = datetime.utcnow()
    for i in range(25):
        _pub(raw_client, db_session, h, cat, f"bulk{i}", published_at=now - timedelta(minutes=i + 1))
    raw_client.put(f"{ED}/home-slots/lead", headers=h, json={"items": []})
    sec = raw_client.get(f"{P}/home/").json()["sections"]
    assert sec and sec[0]["category"]["slug"] == "c" and 1 <= len(sec[0]["items"]) <= 5

    # গ্যালারি ব্লক
    u = make_user_with_roles(db_session, "mm@x.com", ["multimedia_editor"])
    hm = token_for(u)
    m = _media(db_session, u.id)
    g = raw_client.post(f"{ED}/galleries/", headers=hm, json={"kind": "photo", "title": "ছবি", "slug": "pg", "items": [{"media_id": m}]}).json()
    v = raw_client.post(f"{ED}/galleries/", headers=hm, json={"kind": "video", "title": "ভিডিও", "slug": "vg", "items": [{"video_url": "https://youtu.be/x"}]}).json()
    for x in (g, v):
        raw_client.patch(f"{ED}/galleries/{x['id']}", headers=hm, json={"status": "published"})
    home = raw_client.get(f"{P}/home/").json()
    assert home["photo_galleries"][0]["items"][0]["url"] == "/uploads/p.jpg"
    assert home["video_galleries"][0]["items"][0]["video_url"] == "https://youtu.be/x"
