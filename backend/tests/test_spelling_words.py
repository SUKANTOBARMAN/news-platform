from tests.conftest import make_user_with_roles, token_for

S = "/api/v1/editorial/spelling/words"


def test_add_list_delete(raw_client, db_session):
    ed = make_user_with_roles(db_session, "ed@x.com", ["section_editor"])
    rep = make_user_with_roles(db_session, "rep@x.com", ["reporter"])
    h, hr = token_for(ed), token_for(rep)
    r = raw_client.post(S, headers=hr, json={"word": "কামরাঙ্গীরচর"})
    assert r.status_code == 201
    assert raw_client.post(S, headers=hr, json={"word": "কামরাঙ্গীরচর"}).json()["id"] == r.json()["id"]  # ডুপ্লিকেট নয়
    assert raw_client.post(S, headers=hr, json={"word": "abc"}).status_code == 400
    assert raw_client.post(S, headers=hr, json={"word": "ক"}).status_code == 400
    assert [w["word"] for w in raw_client.get(S, headers=hr).json()] == ["কামরাঙ্গীরচর"]
    assert raw_client.delete(f"{S}/{r.json()['id']}", headers=hr).status_code == 403
    assert raw_client.delete(f"{S}/{r.json()['id']}", headers=h).status_code == 204
    assert raw_client.get(S, headers=hr).json() == []
