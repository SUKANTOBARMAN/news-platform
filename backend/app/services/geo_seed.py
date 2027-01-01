"""বাংলাদেশের ৮ বিভাগ ও ৬৪ জেলা (slug, নাম)। উপজেলা আলাদা (scripts/import_upazilas.py / অ্যাডমিন বাল্ক ইমপোর্ট)।"""
from sqlalchemy import select
from sqlalchemy.orm import Session

DIVISIONS: list[tuple[str, str, list[tuple[str, str]]]] = [
    ("dhaka", "ঢাকা", [("dhaka", "ঢাকা"), ("gazipur", "গাজীপুর"), ("kishoreganj", "কিশোরগঞ্জ"), ("manikganj", "মানিকগঞ্জ"),
                        ("munshiganj", "মুন্সীগঞ্জ"), ("narayanganj", "নারায়ণগঞ্জ"), ("narsingdi", "নরসিংদী"), ("tangail", "টাঙ্গাইল"),
                        ("faridpur", "ফরিদপুর"), ("gopalganj", "গোপালগঞ্জ"), ("madaripur", "মাদারীপুর"), ("rajbari", "রাজবাড়ী"),
                        ("shariatpur", "শরীয়তপুর")]),
    ("chattogram", "চট্টগ্রাম", [("chattogram", "চট্টগ্রাম"), ("coxsbazar", "কক্সবাজার"), ("cumilla", "কুমিল্লা"),
                                ("brahmanbaria", "ব্রাহ্মণবাড়িয়া"), ("chandpur", "চাঁদপুর"), ("feni", "ফেনী"), ("lakshmipur", "লক্ষ্মীপুর"),
                                ("noakhali", "নোয়াখালী"), ("khagrachhari", "খাগড়াছড়ি"), ("rangamati", "রাঙ্গামাটি"), ("bandarban", "বান্দরবান")]),
    ("rajshahi", "রাজশাহী", [("rajshahi", "রাজশাহী"), ("bogura", "বগুড়া"), ("joypurhat", "জয়পুরহাট"), ("naogaon", "নওগাঁ"),
                             ("natore", "নাটোর"), ("chapainawabganj", "চাঁপাইনবাবগঞ্জ"), ("pabna", "পাবনা"), ("sirajganj", "সিরাজগঞ্জ")]),
    ("khulna", "খুলনা", [("khulna", "খুলনা"), ("bagerhat", "বাগেরহাট"), ("chuadanga", "চুয়াডাঙ্গা"), ("jashore", "যশোর"),
                         ("jhenaidah", "ঝিনাইদহ"), ("kushtia", "কুষ্টিয়া"), ("magura", "মাগুরা"), ("meherpur", "মেহেরপুর"),
                         ("narail", "নড়াইল"), ("satkhira", "সাতক্ষীরা")]),
    ("barishal", "বরিশাল", [("barishal", "বরিশাল"), ("barguna", "বরগুনা"), ("bhola", "ভোলা"), ("jhalokati", "ঝালকাঠি"),
                            ("patuakhali", "পটুয়াখালী"), ("pirojpur", "পিরোজপুর")]),
    ("sylhet", "সিলেট", [("sylhet", "সিলেট"), ("habiganj", "হবিগঞ্জ"), ("moulvibazar", "মৌলভীবাজার"), ("sunamganj", "সুনামগঞ্জ")]),
    ("rangpur", "রংপুর", [("rangpur", "রংপুর"), ("dinajpur", "দিনাজপুর"), ("gaibandha", "গাইবান্ধা"), ("kurigram", "কুড়িগ্রাম"),
                          ("lalmonirhat", "লালমনিরহাট"), ("nilphamari", "নীলফামারী"), ("panchagarh", "পঞ্চগড়"), ("thakurgaon", "ঠাকুরগাঁও")]),
    ("mymensingh", "ময়মনসিংহ", [("mymensingh", "ময়মনসিংহ"), ("jamalpur", "জামালপুর"), ("netrokona", "নেত্রকোণা"), ("sherpur", "শেরপুর")]),
]


def seed_geo(db: Session) -> tuple[int, int]:
    """idempotent: যা নেই শুধু তা যোগ করে। (নতুন বিভাগ, নতুন জেলা) ফেরত দেয়।"""
    from app.models.homepage import GeoDistrict, GeoDivision

    nd = nz = 0
    for dslug, dname, districts in DIVISIONS:
        div = db.scalar(select(GeoDivision).where(GeoDivision.slug == dslug))
        if not div:
            div = GeoDivision(name=dname, slug=dslug)
            db.add(div)
            db.flush()
            nd += 1
        for zslug, zname in districts:
            if not db.scalar(select(GeoDistrict.id).where(GeoDistrict.slug == zslug)):
                db.add(GeoDistrict(division_id=div.id, name=zname, slug=zslug))
                nz += 1
    db.commit()
    return nd, nz
