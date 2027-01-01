"""পেজ রিভিশন, কমেন্ট রিপোর্ট, পোল এক্সপোর্ট।"""
from datetime import datetime

from app.models.article import Article
from app.models.engagement import Comment
from tests.conftest import make_user_with_roles, token_for

A = "/api/v1/admin"
U = "/api/v1/user"


def test_page_revisions_and_restore(raw_client, db_session):
    h = token_for(make_user_with_roles(db_session, "a@x.com", ["super_admin"]))
    p = raw_client.post(f"{A}/settings/pages", headers=h, json={"title": "প্রথম", "slug": "pg", "content": {"v": 1}}).json()
    assert raw_client.get(f"{A}/settings/pages/{p['id']}/revisions", headers=h).json() == []
    raw_client.patch(f"{A}/settings/pages/{p['id']}", headers=h, json={"title": "দ্বিতীয়", "content": {"v": 2}})
    raw_client.patch(f"{A}/settings/pages/{p['id']}", headers=h, json={"is_active": False})  # বিষয়বস্তু বদলায়নি — রিভিশন নয়
    revs = raw_client.get(f"{A}/settings/pages/{p['id']}/revisions", headers=h).json()
    assert len(revs) == 1 and revs[0]["title"] == "প্রথম" and revs[0]["content"] == {"v": 1}
    r = raw_client.post(f"{A}/settings/pages/{p['id']}/revisions/{revs[0]['id']}/restore", headers=h)
    assert r.status_code == 200 and r.json()["title"] == "প্রথম" and r.json()["content"] == {"v": 1}
    assert len(raw_client.get(f"{A}/settings/pages/{p['id']}/revisions", headers=h).json()) == 2  # ফেরানোর আগের অবস্থাও
    assert raw_client.post(f"{A}/settings/pages/{p['id']}/revisions/9999/restore", headers=h).status_code == 404


def _comment(db, author_id):
    from app.models.taxonomy import Category
    c = Category(name="c", slug="c"); db.add(c); db.commit()
    art = Article(headline="h", slug="s", primary_category_id=c.id, status="published", created_by=author_id)
    db.add(art); db.commit()
    cm = Comment(article_id=art.id, user_id=author_id, body="বাজে কথা", status="approved")
    db.add(cm); db.commit()
    return cm.id


def test_comment_report_flow_and_auto_hide(raw_client, db_session):
    author = make_user_with_roles(db_session, "au@x.com", [])
    cid = _comment(db_session, author.id)
    reporters = [make_user_with_roles(db_session, f"r{i}@x.com", []) for i in range(3)]
    admin = make_user_with_roles(db_session, "ad@x.com", ["super_admin"])
    ha = token_for(admin)
    url = f"{U}/engagement/comments/{cid}/report"
    assert raw_client.post(url, headers=token_for(author), json={"reason": "spam"}).status_code == 400  # নিজের
    assert raw_client.post(url, headers=token_for(reporters[0]), json={"reason": "bogus"}).status_code == 400
    assert raw_client.post(url, headers=token_for(reporters[0]), json={"reason": "spam"}).status_code == 201
    assert raw_client.post(url, headers=token_for(reporters[0]), json={"reason": "spam"}).status_code == 409
    assert db_session.get(Comment, cid).status == "approved"
    raw_client.post(url, headers=token_for(reporters[1]), json={"reason": "abuse"})
    raw_client.post(url, headers=token_for(reporters[2]), json={"reason": "abuse"})
    db_session.expire_all()
    assert db_session.get(Comment, cid).status == "pending"  # ৩ জনে স্বয়ংক্রিয় আড়াল
    rows = raw_client.get(f"{A}/engagement/comment-reports", headers=ha).json()
    assert rows[0]["report_count"] == 3 and rows[0]["reasons"] == {"spam": 1, "abuse": 2}
    r = raw_client.post(f"{A}/engagement/comments/{cid}/reports/resolve", headers=ha, params={"action": "hide"})
    assert r.json()["status"] == "hidden"
    assert raw_client.get(f"{A}/engagement/comment-reports", headers=ha).json() == []
    assert raw_client.post(f"{A}/engagement/comments/{cid}/reports/resolve", headers=ha, params={"action": "x"}).status_code == 400


def test_poll_export_csv(raw_client, db_session):
    h = token_for(make_user_with_roles(db_session, "p@x.com", ["super_admin"]))
    poll = raw_client.post(f"{A}/marketing/polls", headers=h, json={"question": "প্রশ্ন?", "options": [{"option_text": "হ্যাঁ"}, {"option_text": "=SUM(1)"}]}).json()
    r = raw_client.get(f"{A}/marketing/polls/{poll['id']}/export.csv", headers=h)
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    text = r.content.decode("utf-8-sig")
    assert "প্রশ্ন?" in text and "হ্যাঁ" in text and "'=SUM(1)" in text and "মোট" in text
    assert raw_client.get(f"{A}/marketing/polls/9999/export.csv", headers=h).status_code == 404


def test_institution_seats_used(raw_client, db_session):
    from tests.conftest import make_user_with_roles, token_for
    h = token_for(make_user_with_roles(db_session, "sa@x.com", ["super_admin"]))
    plan = raw_client.post(f"{A}/billing/plans", headers=h, json={
        "name": "ইনস্টি", "slug": "inst", "price": 0}).json()
    inst = raw_client.post(f"{A}/billing/institutions", headers=h,
                           json={"organization_name": "ঢাবি", "plan_id": plan["id"], "seats_allowed": 2}).json()
    raw_client.post(f"{A}/billing/institutions/{inst['id']}/domains", headers=h, json={"domain_name": "du.ac.bd"})
    make_user_with_roles(db_session, "a@du.ac.bd", [])
    make_user_with_roles(db_session, "b@DU.ac.bd", [])
    make_user_with_roles(db_session, "c@other.com", [])
    rows = raw_client.get(f"{A}/billing/institutions", headers=h).json()
    assert rows[0]["seats_used"] == 2 and rows[0]["seats_allowed"] == 2
