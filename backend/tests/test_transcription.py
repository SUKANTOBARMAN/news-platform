"""অডিও-থেকে-লেখা: আপলোড-যাচাই, কাজ চালানো (মক ইঞ্জিন), অনুমতি, মুছে ফেলা, মেয়াদ।"""
import io
import shutil
import subprocess
from datetime import datetime, timedelta

import pytest
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.models.transcription import TranscriptionJob
from app.services import transcribe as tr
from tests.conftest import make_user_with_roles, token_for

T = "/api/v1/editorial/transcriptions"
pytestmark = pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg নেই")


@pytest.fixture(autouse=True)
def _setup(monkeypatch, tmp_path, db_session):
    monkeypatch.setattr(settings, "TRANSCRIBE_PROVIDER", "mock")
    monkeypatch.setattr(settings, "TRANSCRIBE_AUDIO_DIR", str(tmp_path / "priv"))
    submitted = []
    monkeypatch.setattr(tr, "submit", lambda jid: submitted.append(jid))
    monkeypatch.setattr(tr, "SessionLocal", sessionmaker(bind=db_session.get_bind()))
    return submitted


@pytest.fixture
def wav(tmp_path):
    p = tmp_path / "a.wav"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", str(p)], check=True)
    return p.read_bytes()


def _up(client, h, data, name="a.wav", **form):
    return client.post(T, headers=h, files={"file": (name, io.BytesIO(data), "audio/wav")}, data=form)


def test_flow_upload_process_result_delete(client, db_session, wav, _setup):
    u = make_user_with_roles(db_session, "rp@x.com", ["reporter"])
    h = token_for(u)
    r = _up(client, h, wav)
    assert r.status_code == 202, r.text
    jid = r.json()["id"]
    assert _setup == [jid] and r.json()["status"] == "queued"
    tr.process_job(jid)
    d = client.get(f"{T}/{jid}", headers=h).json()
    assert d["status"] == "done" and d["progress"] == 100 and len(d["segments"]) == 2
    assert client.get(f"{T}/{jid}/audio", headers=h).status_code == 200
    # সম্পাদনা সংরক্ষণ
    segs = d["segments"]; segs[0]["text"] = "সম্পাদিত"; segs[0]["speaker"] = "বক্তা ১"
    p = client.patch(f"{T}/{jid}", headers=h, json={"segments": segs}).json()
    assert p["segments"][0]["speaker"] == "বক্তা ১" and p["text"].startswith("সম্পাদিত")
    assert len(client.get(T, headers=h).json()) == 1
    assert client.delete(f"{T}/{jid}", headers=h).status_code == 204
    assert client.get(f"{T}/{jid}", headers=h).status_code == 404


def test_rejects_non_audio_and_oversize(client, db_session, wav, monkeypatch):
    h = token_for(make_user_with_roles(db_session, "rp@x.com", ["reporter"]))
    assert _up(client, h, b"<html>not audio</html>" * 5, "a.mp3").status_code == 400
    monkeypatch.setattr(settings, "TRANSCRIBE_MAX_MB", 0)
    assert _up(client, h, wav).status_code == 413
    monkeypatch.setattr(settings, "TRANSCRIBE_MAX_MB", 200)
    monkeypatch.setattr(settings, "TRANSCRIBE_MAX_MINUTES", 0)
    assert _up(client, h, wav).status_code == 413
    # ব্যর্থ আপলোডে ফাইল পড়ে থাকে না
    import os
    assert not os.path.isdir(settings.TRANSCRIBE_AUDIO_DIR) or not os.listdir(settings.TRANSCRIBE_AUDIO_DIR)


def test_daily_limit(client, db_session, wav, monkeypatch):
    monkeypatch.setattr(settings, "TRANSCRIBE_DAILY_LIMIT", 2)
    h = token_for(make_user_with_roles(db_session, "rp@x.com", ["reporter"]))
    assert _up(client, h, wav).status_code == 202
    assert _up(client, h, wav).status_code == 202
    assert _up(client, h, wav).status_code == 429


def test_permissions_and_isolation(client, raw_client, db_session, wav):
    a = token_for(make_user_with_roles(db_session, "a@x.com", ["reporter"]))
    b = token_for(make_user_with_roles(db_session, "b@x.com", ["reporter"]))
    ed = token_for(make_user_with_roles(db_session, "e@x.com", ["section_editor"]))
    moderator = token_for(make_user_with_roles(db_session, "m@x.com", ["moderator"]))
    jid = _up(client, a, wav).json()["id"]
    assert client.get(f"{T}/{jid}", headers=b).status_code == 404       # অন্য রিপোর্টার দেখে না
    assert client.get(f"{T}/{jid}", headers=ed).status_code == 200      # এডিটর দেখে
    assert _up(client, moderator, wav).status_code == 403               # editorial.access নেই
    assert raw_client.get(T).status_code == 401


def test_failure_marks_failed(client, db_session, wav, monkeypatch):
    h = token_for(make_user_with_roles(db_session, "rp@x.com", ["reporter"]))
    jid = _up(client, h, wav).json()["id"]

    class Boom:
        def transcribe(self, *a, **k):
            raise ValueError("secret internals")

    monkeypatch.setattr(tr, "get_engine", lambda: Boom())
    tr.process_job(jid)
    d = client.get(f"{T}/{jid}", headers=h).json()
    assert d["status"] == "failed" and "secret" not in d["error"]


def test_cleanup_expiry(client, db_session, wav):
    import os
    h = token_for(make_user_with_roles(db_session, "rp@x.com", ["reporter"]))
    jid = _up(client, h, wav).json()["id"]
    tr.process_job(jid)
    j = db_session.get(TranscriptionJob, jid)
    path = j.audio_path
    assert os.path.exists(path)
    j.audio_delete_after = datetime.utcnow() - timedelta(minutes=1)
    db_session.commit()
    assert tr.cleanup_expired(db_session)["audio"] == 1
    db_session.refresh(j)
    assert j.audio_path is None and not os.path.exists(path) and j.text
    assert client.get(f"{T}/{jid}/audio", headers=h).status_code == 404
    j.delete_after = datetime.utcnow() - timedelta(minutes=1)
    db_session.commit()
    assert tr.cleanup_expired(db_session)["text"] == 1
    assert db_session.get(TranscriptionJob, jid) is None


def test_sniff():
    assert tr.sniff_audio(b"ID3\x03") == "mp3"
    assert tr.sniff_audio(b"\x00\x00\x00\x18ftypM4A ") == "m4a"
    assert tr.sniff_audio(b"MZ\x90\x00") is None
