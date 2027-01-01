"""উপজেলা ইমপোর্ট (idempotent)। CSV: প্রতি লাইনে `জেলার_slug,উপজেলার নাম` (যেমন `dhaka,সাভার`)।
    python -m scripts.import_upazilas upazilas.csv
"""
import csv
import sys

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.homepage import GeoDistrict, GeoUpazila

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("ব্যবহার: python -m scripts.import_upazilas upazilas.csv")
    added = skipped = 0
    with SessionLocal() as db, open(sys.argv[1], encoding="utf-8-sig", newline="") as f:
        districts = {d.slug: d.id for d in db.scalars(select(GeoDistrict))}
        for row in csv.reader(f):
            if len(row) < 2 or not row[0].strip():
                continue
            dslug, name = row[0].strip(), row[1].strip()
            if dslug not in districts:
                print("জেলা পাওয়া যায়নি:", dslug)
                skipped += 1
                continue
            slug = name.replace(" ", "-")
            if db.scalar(select(GeoUpazila.id).where(GeoUpazila.district_id == districts[dslug], GeoUpazila.slug == slug)):
                continue
            db.add(GeoUpazila(district_id=districts[dslug], name=name, slug=slug))
            added += 1
        db.commit()
    print(f"যোগ হয়েছে: {added}, বাদ: {skipped}")
