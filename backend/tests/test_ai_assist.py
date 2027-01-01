"""এডিটরের AI সহায়তা — বাইরের সেবা নকল করে যাচাই"""
import httpx
import pytest

from app.core.config import settings
from app.services import ai_assist
from tests.conftest import make_user_with_roles, token_for

URL = "/api/v1/editorial/ai"
LONG = "রাজধানীর বিভিন্ন এলাকায় আজ সকাল থেকে ভারী বৃষ্টি শুরু হয়েছে এবং জনজীবন বিপর্যস্ত হয়ে পড়েছে।"


@pytest.fixture
def ai_on(monkeypatch):
    monkeypatch.setattr(settings, "AI_ASSIST_ENABLED", True)
    monkeypatch.setattr(settings, "ANTHROPIC_API_KEY", "test-key")


def _fake(monkeypatch, status=200, text="ফলাফল", capture=None):
    def post(url, headers=None, json=None, timeout=None):
        if capture is not None:
            capture.update({"url": url, "headers": headers, "json": json})
        return httpx.Response(status, json={"content": [{"type": "text", "text": text}]}, request=httpx.Request("POST", url))
    monkeypatch.setattr(ai_assist.httpx, "post", post)


def _h(db):
    return token_for(make_user_with_roles(db, "ai@x.com", ["reporter"]))


def test_disabled_returns_503(raw_client, db_session):
    h = _h(db_session)
    assert raw_client.get(URL + "/status", headers=h).json() == {"enabled": False}
    r = raw_client.post(URL + "/assist", headers=h, json={"action": "summarize", "text": LONG})
    assert r.status_code == 503


def test_summarize_and_prompt_shape(raw_client, db_session, ai_on, monkeypatch):
    cap = {}
    _fake(monkeypatch, text="সংক্ষেপ", capture=cap)
    r = raw_client.post(URL + "/assist", headers=_h(db_session), json={"action": "summarize", "text": LONG})
    assert r.status_code == 200 and r.json() == {"action": "summarize", "result": "সংক্ষেপ"}
    assert cap["headers"]["x-api-key"] == "test-key"
    assert "<article>" in cap["json"]["messages"][0]["content"] and "ডেটা" in cap["json"]["system"]


def test_headlines_list_parsing(raw_client, db_session, ai_on, monkeypatch):
    _fake(monkeypatch, text='এই নিন:\n["শিরোনাম ১", "শিরোনাম ২"]')
    r = raw_client.post(URL + "/assist", headers=_h(db_session), json={"action": "headlines", "text": LONG})
    assert r.json()["items"] == ["শিরোনাম ১", "শিরোনাম ২"]
    assert ai_assist.parse_list("- এক\n- দুই") == ["এক", "দুই"]


def test_short_text_and_provider_error(raw_client, db_session, ai_on, monkeypatch):
    h = _h(db_session)
    assert raw_client.post(URL + "/assist", headers=h, json={"action": "tags", "text": "ছোট"}).status_code == 400
    _fake(monkeypatch, status=500)
    assert raw_client.post(URL + "/assist", headers=h, json={"action": "tags", "text": LONG}).status_code == 502
    assert raw_client.post(URL + "/assist", headers=h, json={"action": "bogus", "text": LONG}).status_code == 422
