"""লাইভ A/B শিরোনাম: শুরু/গণনা/বিশ্লেষণ/শেষ + পাবলিক রেসপন্সে বিকল্প।"""
import pytest

from app.models.article import Article
from app.services import headline_test as ht
from tests.conftest import make_user_with_roles, token_for
from tests.test_editor_engine import E, _article, _cat

H = "/api/v1/editorial/articles"
EV = "/api/v1/public/headline-tests/events"


def _published(raw_client, db_session, h):
    a = _article(raw_client, h, _cat(db_session), "ab-test")
    art = db_session.get(Article, a)
    art.status = "published"
    db_session.commit()
    return art


def _setup(raw_client, db_session):
    h = token_for(make_user_with_roles(db_session, "ed@x.com", ["section_editor"]))
    return h, _published(raw_client, db_session, h)


def test_start_and_public_payload(raw_client, db_session):
    h, art = _setup(raw_client, db_session)
    r = raw_client.post(f"{H}/{art.id}/headline-test", headers=h, json={"variants": ["বিকল্প ১", "বিকল্প ২"], "min_impressions": 50})
    assert r.status_code == 201, r.text
    assert [v["key"] for v in r.json()["test"]["variants"]] == ["A", "B", "C"]
    assert raw_client.post(f"{H}/{art.id}/headline-test", headers=h, json={"variants": ["আরেকটি"]}).status_code == 409
    pub = raw_client.get(f"/api/v1/public/articles/{art.slug}").json()
    assert pub["headline_test"]["variants"][1]["text"] == "বিকল্প ১"
    lst = raw_client.get("/api/v1/public/articles/").json()
    assert any(x.get("headline_test") for x in lst)


def test_rules(raw_client, db_session):
    h, art = _setup(raw_client, db_session)
    rep = token_for(make_user_with_roles(db_session, "rp@x.com", ["reporter"]))
    assert raw_client.post(f"{H}/{art.id}/headline-test", headers=rep, json={"variants": ["x"]}).status_code == 403
    assert raw_client.post(f"{H}/{art.id}/headline-test", headers=h, json={"variants": [art.headline]}).status_code == 400  # একই শিরোনাম
    art.status = "draft"; db_session.commit()
    assert raw_client.post(f"{H}/{art.id}/headline-test", headers=h, json={"variants": ["নতুন"]}).status_code == 400  # অপ্রকাশিত


def test_counting_guards(raw_client, db_session):
    h, art = _setup(raw_client, db_session)
    exp_id = raw_client.post(f"{H}/{art.id}/headline-test", headers=h, json={"variants": ["বি"]}).json()["test"]["id"]
    # ক্লিক দেখার আগে গোনা হয় না
    assert raw_client.post(EV, json={"events": [{"experiment_id": exp_id, "variant": "A", "type": "click"}]}).json()["counted"] == 0
    evs = [{"experiment_id": exp_id, "variant": "A", "type": "view"}] * 3 + [{"experiment_id": exp_id, "variant": "A", "type": "click"}] * 5
    assert raw_client.post(EV, json={"events": evs}).json()["counted"] == 6  # ৩ দেখা + ৩ ক্লিক (বেশি ক্লিক বাদ)
    bad = [{"experiment_id": exp_id, "variant": "Z", "type": "view"}, {"experiment_id": 9999, "variant": "A", "type": "view"}]
    assert raw_client.post(EV, json={"events": bad}).json()["counted"] == 0
    assert raw_client.post(EV, json={"events": [{"experiment_id": exp_id, "variant": "A", "type": "hack"}]}).status_code == 422
    t = raw_client.get(f"{H}/{art.id}/headline-test", headers=h).json()["test"]
    a = t["variants"][0]
    assert (a["impressions"], a["clicks"]) == (3, 3)


def test_analysis_and_apply_winner(raw_client, db_session):
    h, art = _setup(raw_client, db_session)
    orig = art.headline
    r = raw_client.post(f"{H}/{art.id}/headline-test", headers=h, json={"variants": ["জয়ী শিরোনাম"], "min_impressions": 100}).json()["test"]
    from app.models.headline_test import HeadlineExperimentStat as S
    for key, imp, clk in (("A", 1000, 20), ("B", 1000, 80)):
        s = db_session.get(S, (r["id"], key)); s.impressions, s.clicks = imp, clk
    db_session.commit()
    t = raw_client.get(f"{H}/{art.id}/headline-test", headers=h).json()["test"]
    assert t["leader_key"] == "B" and t["enough_data"] and t["significant"] and t["confidence"] > 99
    # নমুনা কম হলে "তাৎপর্যপূর্ণ" নয়
    s = db_session.get(S, (r["id"], "B")); s.impressions, s.clicks = 10, 5; db_session.commit()
    assert raw_client.get(f"{H}/{art.id}/headline-test", headers=h).json()["test"]["significant"] is False
    # বিজয়ী প্রয়োগ
    assert raw_client.post(f"{H}/{art.id}/headline-test/stop", headers=h, json={"apply": True}).status_code == 400
    out = raw_client.post(f"{H}/{art.id}/headline-test/stop", headers=h, json={"winner_key": "B", "apply": True}).json()
    assert out["headline"] == "জয়ী শিরোনাম" and out["test"]["status"] == "finished"
    db_session.refresh(art)
    assert art.headline == "জয়ী শিরোনাম" and orig in art.headline_variants
    # শেষ হওয়া পরীক্ষায় আর গণনা নেই, পাবলিকে বিকল্প নেই
    assert raw_client.post(EV, json={"events": [{"experiment_id": r["id"], "variant": "A", "type": "view"}]}).json()["counted"] == 0
    assert raw_client.get(f"/api/v1/public/articles/{art.slug}").json()["headline_test"] is None


def test_p_value_sane():
    assert ht._p_value(20, 1000, 80, 1000) < 0.001
    assert ht._p_value(10, 1000, 11, 1000) > 0.5
    assert ht._p_value(0, 0, 1, 1) == 1.0
