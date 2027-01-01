"""৮ বিভাগ ও ৬৪ জেলা বসায় (idempotent)। মাইগ্রেশন চালালে এমনিতেই বসে; পুরনো ডেটাবেসে আলাদা চালাতে:
    python -m scripts.seed_geo
"""
from app.db.session import SessionLocal
from app.services.geo_seed import seed_geo

if __name__ == "__main__":
    with SessionLocal() as db:
        nd, nz = seed_geo(db)
    print(f"নতুন বিভাগ: {nd}, নতুন জেলা: {nz}")
