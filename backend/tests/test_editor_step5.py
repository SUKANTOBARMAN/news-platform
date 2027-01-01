"""এডিটর ধাপ ৫: বিকল্প শিরোনাম, Word এক্সপোর্ট, আগে-পরে ব্লক।"""
import io

import pytest
from docx import Document

from app.models.article import Article
from app.services import richtext
from tests.conftest import make_user_with_roles, token_for
from tests.test_editor_engine import E, _article, _cat


def _doc():
    return {"type": "doc", "content": [
        {"type": "heading", "attrs": {"level": 2}, "content": [{"type": "text", "text": "উপশিরোনাম"}]},
        {"type": "paragraph", "content": [
            {"type": "text", "text": "গুরুত্বপূর্ণ", "marks": [{"type": "bold"}]},
            {"type": "text", "text": " লেখা "},
            {"type": "text", "text": "বাদ", "marks": [{"type": "suggestionDelete", "attrs": {"authorId": 1}}]}]},
        {"type": "bulletList", "content": [{"type": "listItem", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "তালিকা-১"}]}]}]},
        {"type": "beforeAfter", "attrs": {"before": "/uploads/none1.jpg", "after": "/uploads/none2.jpg", "beforeLabel": "আগে", "afterLabel": "পরে", "alt": "বন্যা", "caption": "ক্যাপশন"}},
    ]}


def test_variants_crud_and_promote(raw_client, db_session):
    admin = make_user_with_roles(db_session, "boss@x.com", ["super_admin"])
    h = token_for(admin)
    aid = _article(raw_client, h, _cat(db_session), "hv1")
    r = raw_client.put(f"{E}/{aid}/headline-variants", headers=h, json={"items": ["  বিকল্প ক  ", "বিকল্প ক", "বিকল্প খ", "শিরোনাম", ""]})
    assert r.status_code == 200 and r.json()["items"] == ["বিকল্প ক", "বিকল্প খ"]  # ডুপ্লিকেট, ফাঁকা ও মূল শিরোনাম বাদ
    assert raw_client.put(f"{E}/{aid}/headline-variants", headers=h, json={"items": [str(i) for i in range(9)]}).status_code == 422
    r = raw_client.post(f"{E}/{aid}/headline-variants/promote", headers=h, json={"text": "বিকল্প খ"})
    assert r.json()["headline"] == "বিকল্প খ" and "শিরোনাম" in r.json()["items"] and "বিকল্প খ" not in r.json()["items"]
    assert db_session.get(Article, aid).headline == "বিকল্প খ"


def test_variants_permissions(raw_client, db_session):
    owner = make_user_with_roles(db_session, "own@x.com", ["reporter"])
    other = make_user_with_roles(db_session, "oth@x.com", ["reporter"])
    h = token_for(owner)
    aid = _article(raw_client, h, _cat(db_session), "hv2")
    assert raw_client.put(f"{E}/{aid}/headline-variants", headers=token_for(other), json={"items": ["x"]}).status_code == 403
    assert raw_client.get(f"{E}/{aid}/export.docx", headers=token_for(other)).status_code == 403


def test_export_docx(raw_client, db_session):
    admin = make_user_with_roles(db_session, "boss@x.com", ["super_admin"])
    h = token_for(admin)
    aid = _article(raw_client, h, _cat(db_session), "ex1")
    a = db_session.get(Article, aid)
    a.rich_content = richtext.sanitize(_doc()); db_session.commit()
    r = raw_client.get(f"{E}/{aid}/export.docx", headers=h)
    assert r.status_code == 200 and r.headers["content-type"].startswith("application/vnd.openxmlformats")
    text = "\n".join(p.text for p in Document(io.BytesIO(r.content)).paragraphs)
    assert "শিরোনাম" in text and "উপশিরোনাম" in text and "গুরুত্বপূর্ণ" in text and "তালিকা-১" in text
    assert "বাদ" not in text.replace("উপশিরোনাম", "")  # সাজেশন-মোছা অংশ যায় না
    assert "ক্যাপশন" in text


def test_before_after_sanitize():
    ok = richtext.sanitize({"type": "doc", "content": [{"type": "beforeAfter", "attrs": {"before": "/u/a.jpg", "after": "/u/b.jpg", "x": 1}}]})
    assert ok["content"][0]["attrs"]["beforeLabel"] == "" and "x" not in ok["content"][0]["attrs"]
    with pytest.raises(richtext.ContentError):
        richtext.sanitize({"type": "doc", "content": [{"type": "beforeAfter", "attrs": {"before": "javascript:1", "after": "/u/b.jpg"}}]})


def test_gallery_keeps_url():
    d = richtext.sanitize({"type": "doc", "content": [{"type": "imageGallery", "attrs": {"images": [
        {"url": "/uploads/a.jpg", "alt": "এ", "caption": "ক", "credit": "খ"}, {"src": "/uploads/b.jpg"}]}}]})
    imgs = d["content"][0]["attrs"]["images"]
    assert [i["url"] for i in imgs] == ["/uploads/a.jpg", "/uploads/b.jpg"]
