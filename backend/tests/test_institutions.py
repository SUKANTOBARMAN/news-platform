def test_chained_filter_returns_only_matching_type(client):
    t1 = client.post("/api/v1/admin/institutions/types", json={"name": "প্রকৌশল", "slug": "eng-t"}).json()
    t2 = client.post("/api/v1/admin/institutions/types", json={"name": "কৃষি", "slug": "agri-t"}).json()
    client.post("/api/v1/admin/institutions/", json={"name": "বুয়েট", "slug": "buet-t", "institution_type_id": t1["id"]})
    client.post("/api/v1/admin/institutions/", json={"name": "বাকৃবি", "slug": "bau-t", "institution_type_id": t2["id"]})

    listed = client.get("/api/v1/public/institutions/", params={"type_id": t1["id"]}).json()
    assert [i["slug"] for i in listed] == ["buet-t"]


def test_cannot_create_institution_with_unknown_type(client):
    res = client.post("/api/v1/admin/institutions/", json={"name": "X", "slug": "x-t", "institution_type_id": 99999})
    assert res.status_code == 404